import { summarize } from "./summary.mjs";
import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { cpus } from "node:os";
import assert from "node:assert/strict";
import { InMemoryDataProvider } from "../../packages/core/dist/index.js";
import { hash, fonts, maps } from "./layout.mjs";
import { measure } from "./performance.mjs";
import { quality } from "./quality.mjs";
import { coverage } from "./coverage.mjs";

const dir = "data/cache/eval-v02";
const read = (path) => readFileSync(path, "utf8");
const fixture = (name) => JSON.parse(read("benchmarks/eval/" + name + ".json"));
const targets = fixture("prompt_targets");
const prompts = read("benchmarks/prompts.json");
const cases = fixture("quality_cases");
const years = [
  ...new Set([
    ...targets.flatMap((t) => t.years ?? []),
    ...cases.naming.map((r) => r.year),
    ...maps.map((m) => m.year),
    ...fixture("recall_cases").polities.map((t) => t.year),
    ...fixture("recall_cases").places.map((t) => t.year),
    // Adjacent historical context for the Mumbai and Petrograd transitions.
    1995,
    1912,
  ]),
]
  .filter((y) => y >= -3400 && y <= 2024)
  .sort((a, b) => a - b);
const pack = dir + "/pack.json";
if (
  !existsSync(pack) ||
  hash(read(pack)) !== fixture("freeze").packSha256 ||
  process.argv.includes("--rebuild")
) {
  execFileSync("python", ["benchmarks/eval/build.py", ...years.map(String)], {
    stdio: "inherit",
  });
}
const raw = read(pack);
assert.equal(
  hash(raw),
  fixture("freeze").packSha256,
  "Pack drift. Review upstream changes and re-adjudicate fixtures before updating freeze.json.",
);
assert.deepEqual(fonts, fixture("freeze").fonts, "Use the frozen font files");
execFileSync("python", ["benchmarks/eval/sources.py"], { stdio: "inherit" });
const data = JSON.parse(raw);
assert.deepEqual(
  Object.keys(data.polities)
    .map(Number)
    .sort((a, b) => a - b),
  years,
  "Run pnpm eval --rebuild",
);
for (const source of ["GeoNames", "CartoEra", "Pleiades"])
  assert(data.places.some((p) => p.source.includes(source)));
assert(
  data.events.some((e) => e.source.includes("War Atlas")) &&
    data.source === "Cliopatria",
);
const db = new InMemoryDataProvider(data);
const result = {
  environment: {
    node: process.version,
    platform: process.platform,
    cpu: cpus()[0].model,
  },
  inputs: {
    version: "B120",
    fonts,
    fixtures: Object.fromEntries(
      ["prompt_targets", "quality_cases", "recall_cases"].map((k) => [
        k,
        hash(JSON.stringify(fixture(k))),
      ]),
    ),
    promptSha256: hash(prompts),
    packSha256: hash(raw),
    years,
    places: data.places.length,
    events: data.events.length,
    rawSha256: Object.fromEntries(
      readdirSync("data/raw", { withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== "shade.zip")
        .map((f) => [f.name, hash(readFileSync("data/raw/" + f.name))]),
    ),
  },
  coverage: await coverage(db, targets, JSON.parse(prompts)),
  quality: await quality(data, db, cases, fixture("recall_cases"), dir),
};
console.log(result.coverage.all, result.quality.provenance.stats);
assert.deepEqual(result.quality.provenance.errors, [], "Invalid source credit or linked identity");
Object.assign(result, await measure(raw));
result.summary = summarize(result);
assert(
  result.layout.every(
    (m) => m.leaderCrossings === 0 && m.maxLeaderPx <= 72 && m.identical && m.rasterIdentical && !m.invalid.length,
  ),
);
assert(
  result.layout.every(
    (m) =>
      m.requested > 0 && m.omissions.every((x) => x.reason !== "unexplained"),
  ),
);
mkdirSync("benchmarks/results", { recursive: true });
writeFileSync(
  "benchmarks/results/v0.4-deoverfit.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log("Wrote benchmarks/results/v0.4-deoverfit.json");
