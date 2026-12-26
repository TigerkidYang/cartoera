// Emit only blind rows. Keep translations and all related items in evaluation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomInt } from "node:crypto";
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const prompts = read("../prompts.json");
const pairs = read("translations.json").flatMap((t) => {
  const original = prompts.find((p) => p.id === t.id);
  assert(original && original.language !== t.language);
  return [original, t];
});
const rows = process.argv.includes("--matched") ? pairs : prompts;
for (let i = rows.length - 1; i > 0; i--) {
  const j = randomInt(i + 1);
  [rows[i], rows[j]] = [rows[j], rows[i]];
}
console.log(JSON.stringify(rows));
