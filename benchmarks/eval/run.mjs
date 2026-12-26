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
import { hash } from "./layout.mjs";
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
    ...cases.naming.map((r) => r[1]),
  ]),
]
  .filter((y) => y >= -3400 && y <= 2024)
  .sort((a, b) => a - b);
const pack = dir + "/pack.json";
if (!existsSync(pack) || process.argv.includes("--rebuild")) {
  execFileSync("python", ["benchmarks/eval/build.py", ...years.map(String)], {
    stdio: "inherit",
  });
}
const raw = read(pack);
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
console.log(result.coverage.all, result.quality.provenance);
Object.assign(result, await measure(raw));
result.summary = summarize(result);
mkdirSync("benchmarks/results", { recursive: true });
writeFileSync(
  "benchmarks/results/v0.2-baseline.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log("Wrote benchmarks/results/v0.2-baseline.json");
