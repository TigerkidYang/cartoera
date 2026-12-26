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
