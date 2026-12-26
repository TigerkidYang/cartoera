import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("YAML validation disables aliases and duplicate keys", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cartoera-cli-"));
  t.after(() => rm(dir, { recursive: true }));
  const file = join(dir, "example.yml");
  for (const [extra, status] of [
    ["", 0],
    ["year: 2", 1],
    ["title: &a Name\nsubtitle: *a", 1],
  ]) {
    await writeFile(file, "year: 1\nregion: {bbox: [0,0,1,1]}\n" + extra);
    assert.equal(
      spawnSync(process.execPath, [
        "packages/cli/dist/index.js",
        "validate",
        file,
      ]).status,
      status,
    );
  }
});

test("list-presets advertises map chrome and styles", () => {
  const result = spawnSync(process.execPath, [
    "packages/cli/dist/index.js",
    "list-presets",
  ]);
  assert.equal(result.status, 0);
  const caps = JSON.parse(result.stdout);
  assert.ok(caps.chromePresets.includes("academic-journal"));
  assert.ok(caps.titleStyles.includes("caption-below"));
  assert.ok(caps.legendStyles.includes("compact-inline"));
});

test("query commands emit structured historical places and filtered events", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cartoera-cli-"));
  t.after(() => rm(dir, { recursive: true }));
  const run = (...args) =>
    spawnSync(process.execPath, [
      "packages/cli/dist/index.js",
      ...args,
      "--data",
      dir,
    ]);
  const events = ["list-events", "--year", "1917"];
  assert.equal(run(...events).status, 1);
  await writeFile(
    join(dir, "pack.json"),
    JSON.stringify({
      places: [
        {
          name: "Istanbul",
          names: [
            {
              lang: "en",
              usage: "period",
              text: "Constantinople",
              valid: [330, 1929],
            },
          ],
        },
      ],
      events: [
        { name: "A", year: 1917, coords: [2, 3] },
        { name: "B", year: 1918, coords: [2, 3] },
      ],
    }),
  );
  assert.equal(
    JSON.parse(run("resolve-place", "Istanbul", "--year", "1450").stdout).place
      .historicalName,
    "Constantinople",
  );
  assert.equal(
    JSON.parse(run(...events, "--window", "0", "--bbox", "0,0,3,4").stdout)
      .events.length,
    1,
  );
  assert.equal(run(...events, "--bbox", "1,2").status, 1);
});

test("split packs read only requested slices and retry missing chunks", async (t) => {
  const { loadPack } = await import("./dist/runtime.js");
  const { mkdir } = await import("node:fs/promises");
  const dir = await mkdtemp(join(tmpdir(), "cartoera-split-"));
  t.after(() => rm(dir, { recursive: true }));
  await mkdir(join(dir, "polities"));
  const manifest = join(dir, "manifest.json");
  await writeFile(manifest, JSON.stringify({
    format: "cartoera-split-v1", years: [-1, 2], metadata: { source: "test" },
  }));
  await writeFile(join(dir, "polities", "-1.json"), "[]");
  const db = loadPack(dir);
  assert.equal((await db.listPolities(1)).resolvedYear, -1);
  await assert.rejects(db.listPolities(2), /ENOENT/);
  await writeFile(join(dir, "polities", "2.json"), "[]");
  assert.equal((await db.listPolities(2)).resolvedYear, 2);
  await writeFile(join(dir, "events.json"), "[]");
  assert.deepEqual((await loadPack(manifest.replaceAll("\\", "/")).listEvents(1)).events, []);
});
