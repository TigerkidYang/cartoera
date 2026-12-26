import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { polityFeatures } from "../../packages/core/dist/data.js";

const read = path => readFileSync(path, "utf8");
const pack = JSON.parse(read("data/cache/eval-v02/pack.json"));
const audit = read("benchmarks/OVERFITTING_AUDIT_v0.3.md");
const recall = read("benchmarks/eval/recall_cases.json");
const prior = [...audit.split("## Historical naming")[0].matchAll(/^\| (.+?) \| (-?\d+) \| (.+?) \| (?:Yes|No) \|$/gm)]
  .map(([,q,y,name]) => [q, +y, name]);
const fresh = [
  ["秦朝", -218, "Qin Dynasty"],
  ["元朝", 1300, "Yuan Dynasty"],
  ["波兰立陶宛", 1650, "Polish-Lithuanian Commonwealth"],
  ["神圣罗马帝国", 1050, "Holy Roman Empire"],
  ["德意志帝国", 1913, "German Empire"],
  ["大英帝国", 1900, "British Empire"],
  ["高棉帝国", 1200, "Khmer Empire"],
  ["笈多王朝", 400, "Gupta Empire"],
  ["孔雀王朝", -250, "Maurya Empire"],
  ["匈牙利王国", 1400, "Kingdom of Hungary"],
  ["Carthage", -218, "Carthage"],
  ["Parthia", 100, "Parthian Empire"],
  ["Sasanian", 400, "Sasanian Empire"],
  ["Umayyad", 700, "Umayyad Caliphate"],
  ["Timurid", 1400, "Timurid Empire"],
  ["Chola", 1050, "Chola Empire"],
  ["Vijayanagara", 1450, "Vijayanagara Empire"],
  ["Mali", 1325, "Mali Empire"],
  ["Songhai", 1500, "Songhai Empire"],
  ["Ayutthaya", 1600, "Ayutthaya Kingdom"],
];
for (const [q] of fresh) assert(!audit.includes(q) && !recall.includes(q), q);
for (const probes of [prior, fresh]) {
  assert.equal(probes.length, 20);
  let hits = 0;
  for (const [q, year, target] of probes) {
    assert(pack.polities[year].some(f => f.properties.Name === target), target);
    const { features, ambiguous } = polityFeatures(pack, year, q);
    const actual = features[0]?.properties.Name;
    const pass = actual === target && features.every(f => f.properties.Name === target);
    if (pass) hits++;
    console.log("|", q, "|", year, "|", target, "|", pass ? "Hit" :
      actual ?? (ambiguous.length ? "Ambiguous — " + ambiguous.join(", ") : "Missing"), "|");
  }
  console.log("\n" + hits + "/20 (" + 5*hits + "%)\n");
}


