import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { loadPack, renderPng } from "../../packages/cli/dist/runtime.js";
import { renderMapSvg } from "../../packages/core/dist/index.js";
import { hash, maps } from "./layout.mjs";
import { measure, sample } from "./performance.mjs";

const dir = "data/cache/eval-v02";
const raw = readFileSync(dir + "/pack.json", "utf8");
const baseline = JSON.parse(
  readFileSync("benchmarks/results/v0.2-baseline.json", "utf8"),
);
assert.equal(hash(raw), baseline.inputs.packSha256);
execFileSync("python", [
  "-c",
  `
import json, runpy
from pathlib import Path
d = Path("data/cache/eval-v02")
pack = json.loads((d / "pack.json").read_text(encoding="utf8"))
runpy.run_path("data/scripts/build-pack.py")["write_split"](pack, d / "split")
`,
]);
const split = dir + "/split/manifest.json";
const result = await measure(raw);
for (const mode of ["borders", "physical", "full"]) {
  result.timings[mode] = await sample(async ({ year }) => {
    const data = await loadPack(split).loadDataset();
    void data.polities[year];
    if (mode !== "borders")
      void [data.land, data.rivers, data.lakes, data.shade];
    if (mode === "full") void [data.places, data.events];
  });
}
const data = await loadPack(split).loadDataset();
for (const [i, spec] of maps.entries()) {
  const row = result.layout[i];
  assert(row.identical && !row.invalid.length && !row.pairs.length);
  assert.equal(row.sha256, baseline.layout[i].sha256);
  const svg = renderMapSvg(spec, data).svg;
  assert.equal(hash(svg), row.sha256);
  row.pngSha256 = hash((await renderPng(svg)).bytes);
}
writeFileSync(dir + "/mechanical.json", JSON.stringify(result, null, 2));
console.table(
  Object.fromEntries(
    Object.entries(result.timings).map(([key, { p50, p95 }]) => [
      key,
      { p50, p95 },
    ]),
  ),
);
