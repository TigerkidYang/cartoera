import { renderPng, font } from "../../packages/cli/dist/runtime.js";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { renderMapSvg } from "../../packages/core/dist/index.js";

const { Resvg } = createRequire(
  new URL("../../packages/cli/package.json", import.meta.url),
)("@resvg/resvg-js");
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const png = (svg) =>
  renderPng(svg).then((image) => image.bytes);

export const maps = [
  [
    117,
    [-10, 25, 46, 55],
    "Roman Empire",
    [3169070, 264371, 745044, 361058, 2468245],
  ],
  [
    750,
    [75, 20, 125, 48],
    "Tang Dynasty",
    [1790630, 1801792, 1529531, 1529363, 1799962],
  ],
  [
    1450,
    [16, 32, 41, 48],
    "Byzantine Empire",
    [745044, 734077, 264371, 792680, 785842],
  ],
  [
    1683,
    [10, 30, 45, 51],
    "Ottoman Empire",
    [2761369, 792680, 3191281, 745044, 734077],
  ],
  [
    1812,
    [13, 44, 45, 62],
    "Russian Empire",
    [524901, 491687, 756135, 498817, 2950159],
  ],
  [
    1913,
    [16, 40, 25, 47],
    "Kingdom of Serbia",
    [792680, 787157, 789228, 785842, "stari-ras", 3191281],
  ],
].map(([year, bbox, polity, ids], i) => ({
  specVersion: "0.2",
  year,
  title: polity + " · " + year,
  region: { bbox },
  theme: ["editorial-atlas", "editorial-brief", "dark-presentation"][i % 3],
  locale: ["en", "zh-Hans", "bilingual", "zh-Hant", "en", "bilingual"][i],
  layers: {
    highlight: [{ polity }],
    pins: ids.map((id) => ({
      place: typeof id === "number" ? "geonames:" + id : id,
      kind: "city",
    })),
  },
}));

// Retain nested group transforms and tspans. Measure each text element
// independently with the same font resolver used for PNG export.
function overlaps(svg) {
  const skeleton = svg
    .replace(/<defs>[\s\S]*?<\/defs>/g, "")
    .replace(
      /<(?:path|rect|image|circle|line|polygon|polyline|ellipse)\b[^>]*\/>/g,
      "",
    );
  const pattern = /<text\b[^>]*>[\s\S]*?<\/text>/g;
  const boxes = [],
    pairs = [];
  for (const [element] of skeleton.matchAll(pattern)) {
    let i = 0;
    const single = skeleton.replace(pattern, (m) =>
      i++ === boxes.length ? m : "",
    );
    const b = new Resvg(single, { font }).getBBox();
    assert(b && b.width > 0 && b.height > 0, element);
    const label = element.replace(/<[^>]*>/g, "");
    for (const a of boxes) {
      if (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.height &&
        b.y < a.y + a.height
      )
        pairs.push([a.label, label]);
    }
    boxes.push({ label, x: b.x, y: b.y, width: b.width, height: b.height });
  }
  assert(boxes.length > 2);
  return { boxes, pairs };
}

export function inspect(spec, data) {
  const { svg, diagnostics } = renderMapSvg(spec, data);
  const sha256 = hash(svg);
  return {
    spec,
    sha256,
    identical: sha256 === hash(renderMapSvg(spec, data).svg),
    invalid: svg.match(/NaN|Infinity|undefined/g) ?? [],
    warnings: diagnostics.warningDetails,
    ...overlaps(svg),
  };
}
