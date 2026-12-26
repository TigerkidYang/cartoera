import { renderPng, font } from "../../packages/cli/dist/runtime.js";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { renderMapSvg } from "../../packages/core/dist/index.js";

const { Resvg } = createRequire(
  new URL("../../packages/cli/package.json", import.meta.url),
)("@resvg/resvg-js");
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const png = (svg) => renderPng(svg).then((image) => image.bytes);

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

import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const dir = "data/cache/eval-v02/";
const pins = (rows) =>
  rows.map(([label, x, y]) => ({ label, coords: [x, y], kind: "city" }));
function scenario(title, bbox, year, points, layers = {}) {
  return {
    specVersion: "0.2",
    title,
    region: { bbox },
    year,
    layers: { pins: pins(points), ...layers },
  };
}
const pacific = scenario(
  "Pacific crossing",
  [-180, -35, 180, 5],
  1901,
  [
    ["Suva", 178.43, -18.14],
    ["Apia", -171.75, -13.83],
  ],
  {
    arrows: [
      { from: [178.43, -18.14], to: [-171.75, -13.83], label: "Fiji to Samoa" },
    ],
  },
);
const cluster = (n, locale) => ({
  ...scenario(locale + " " + n, [115, 38, 118, 42], 750, []),
  locale,
  layers: {
    pins: Array.from({ length: n }, (_, i) => ({
      coords: [116.2 + (i % 10) * 0.035, 39.7 + Math.floor(i / 10) * 0.04],
      label: { "zh-Hans": "观测站" + (i + 1), en: "Station " + (i + 1) },
      tier: 1,
    })),
  },
});
const stress = [
  pacific,
  scenario(
    "Fram drift",
    [-180, 70, 180, 90],
    1895,
    [
      ["Ice camp", 100, 82],
      ["Fram", 60, 85],
    ],
    { arrows: [{ from: [130, 78], waypoints: [[70, 85]], to: [10, 80] }] },
  ),
  scenario("Antarctic claims", [-180, -90, 180, -60], 1959, [
    ["South Pole", 0, -90],
    ["Ross Island", 166, -77],
  ]),
  ...["zh-Hans", "bilingual"].flatMap((l) =>
    [20, 50, 100].map((n) => cluster(n, l)),
  ),
  {
    ...scenario(
      "Contested corridors",
      [29, 27, 37, 34],
      1973,
      [
        ["القاهرة", 31.24, 30.06],
        ["Northwestern coastal observation station", 29.01, 33.98],
        ["Eastern observation station", 36.99, 27.01],
        ["Suez", 32.55, 29.97],
      ],
      {
        arrows: [0, 0.1, -0.1].map((curvature, i) => ({
          from: [30, 29],
          to: [35, 32],
          curvature,
          label: "Route " + i,
        })),
        zones: ["disputed", "occupied"].map((kind, i) => ({
          kind,
          label: kind,
          polygon: [
            [30 + i, 28],
            [34 + i, 31],
            [32 + i, 33],
          ],
        })),
      },
    ),
    size: { width: 410, height: 620 },
  },
  ...[2, 3].map((n) => ({
    ...maps[0],
    year: undefined,
    title: n + " panels",
    years: [100, 117, 150].slice(0, n),
    layout: { mode: "comparison", columns: n, legend: true },
  })),
  ...["editorial-atlas", "editorial-brief", "dark-presentation"].map(
    (theme) => ({ ...cluster(20, "bilingual"), theme }),
  ),
  { ...cluster(20, "en"), size: { width: 360, height: 480 } },
  cluster(20, "en"),
];
export const suite = [...maps, ...stress];
const fontPaths = font.fontFiles;
export const fonts = Object.fromEntries(
  fontPaths.map((f) => [f.split(/[\\/]/).pop(), hash(readFileSync(f))]),
);
const missing = new Set(
  JSON.parse(
    execFileSync(
      "python",
      [
        "-c",
        String.raw`import sys,json
from fontTools.ttLib import TTFont
chars=set()
for path in sys.argv[1:]:
    chars.update(TTFont(path,fontNumber=0).getBestCmap())
print(json.dumps([c for c in set(sys.stdin.buffer.read().decode()) if ord(c) not in chars and not c.isspace()]))`,
        ...fontPaths,
      ],
      { input: JSON.stringify(suite) + JSON.stringify(controlsForFont()) },
    ),
  ),
);
const intersects = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;
const plain = (s) =>
  s
    .replace(/<[^>]*>/g, "")
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"');
function geometry(svg, width, height) {
  const [, fw, fh] = svg.match(
    /id="frame"><rect .*?width="([^"]+)" height="([^"]+)"/,
  );
  const boxes = [],
    symbols = [],
    pairs = [],
    symbolPairs = [],
    stack = [];
  let leaderCrossings = 0, maxLeaderPx = 0, leaderCount = 0;
  const leaders = [];
  const side = ([x,y,u,v], a,b) => (u-x)*(b-y) - (v-y)*(a-x);
  let panel = -1,
    frame,
    legends = 0;
  const head = svg.slice(0, svg.indexOf(">") + 1);
  for (const [element] of svg
    .replace(/<defs>[\s\S]*?<\/defs>/g, "")
    .matchAll(/<text\b[^>]*>[\s\S]*?<\/text>|<path data-leader="true"[^>]*>|<g\b[^>]*>|<\/g>/g)) {
    if (element.startsWith("<path")) {
      const line = element.match(/ d="M([^,]+),(\S+) L([^,]+),([^"]+)"/).slice(1).map(Number);
      const [x,y,u,v] = line;
      maxLeaderPx = Math.max(maxLeaderPx, Math.hypot(x-u, y-v));
      for (const other of leaders) {
        const [a,b,c,d] = other;
        if (Math.max(x,u) >= Math.min(a,c) && Math.max(a,c) >= Math.min(x,u)
          && Math.max(y,v) >= Math.min(b,d) && Math.max(b,d) >= Math.min(y,v)
          && side(line,a,b)*side(line,c,d) <= 0 && side(other,x,y)*side(other,u,v) <= 0)
          leaderCrossings++;
      }
      leaderCount++;
      leaders.push(line);
      continue;
    }
    if (element === "</g>") {
      stack.pop();
      continue;
    }
    if (element.startsWith("<g")) {
      if (element.includes('clip-path="url(#frame)"')) {
        panel++;
        leaders.length = 0;
        const [, x, y] = stack.at(-1).match(/translate\((\S+) ([^)]+)\)/);
        frame = { x: +x, y: +y, width: +fw, height: +fh };
      }
      if (element.includes('data-overlay="legend"')) legends++;
      if (element.includes("data-symbol")) {
        const [, x, y] = stack.at(-1).match(/translate\((\S+) ([^)]+)\)/);
        const r = 11 * Number(element.match(/scale\(([^)]+)/)[1]);
        symbols.push({
          x: +x + frame.x - r,
          y: +y + frame.y - r,
          width: 2 * r,
          height: 2 * r,
        });
      }
      stack.push(element);
      continue;
    }
    const content = stack
      .map((g) => g.replace(/clip-path="[^"]*"/, ""))
      .join("");
    const bounds = (e) =>
      new Resvg(head + content + e + "</g>".repeat(stack.length) + "</svg>", {
        font,
      }).getBBox();
    const b = bounds(element);
    const label = plain(element),
      overlay = stack.some((g) => g.includes("data-overlay"));
    const f = overlay ? { x: 0, y: 0, width, height } : frame;
    const clipped =
      !b ||
      !b.width ||
      !b.height ||
      b.x < f.x ||
      b.y < f.y ||
      b.x + b.width > f.x + f.width ||
      b.y + b.height > f.y + f.height;
    const glyphs = [...new Set([...label].filter((c) => missing.has(c)))];
    const box = {
      minFontPx: Math.min(...Array.from(element.matchAll(/font-size="([^"]+)"/g), m => +m[1])),
      label,
      panel,
      overlay,
      clipped,
      glyphs,
      x: b?.x,
      y: b?.y,
      width: b?.width,
      height: b?.height,
    };
    if (element.includes("<tspan")) {
      const top = bounds(element.replace(/<tspan.*?<\/tspan>/, ""));
      const lower = bounds(
        element.replace(/(<text[^>]+>).*?<tspan/, "$1<tspan"),
      );
      box.lineOverlap = !!(top && lower && intersects(top, lower));
    }
    for (const a of boxes) if (intersects(a, box)) pairs.push([a.label, label]);
    boxes.push(box);
  }
  for (const b of boxes)
    symbols.forEach((s, i) => {
      if (intersects(b, s)) symbolPairs.push([b.label, i]);
    });
  return { leaderCrossings, maxLeaderPx, leaderCount, boxes, pairs, symbolPairs, symbols, legends };
}
function controlsForFont() {
  return [
    [
      "modern: Rome",
      "modern: Athens",
      "Byzantium",
      "modern: Alexandria",
      "modern: Carthage",
    ],
    ["长安", "今称 洛阳", "今称 敦煌", "今称 龟兹", "今称 南京"],
    [
      "君士坦丁堡Constantinople",
      "今称 塞萨洛尼基modern: Thessaloniki",
      "今称 雅典modern: Athens",
      "今称 贝尔格莱德modern: Belgrade",
      "今称 斯科普里modern: Skopje",
    ],
    [
      "今稱 維也納",
      "今稱 貝爾格萊德",
      "今稱 薩拉熱窩",
      "君士坦丁堡",
      "今稱 塞薩洛尼基",
    ],
    [
      "modern: Moscow",
      "modern: Smolensk",
      "modern: Warsaw",
      "Saint Petersburg",
      "modern: Berlin",
    ],
    [
      "今称 贝尔格莱德modern: Belgrade",
      "今称 佩奇modern: Peć",
      "今称 科索沃原野modern: Kosovo Polje",
      "今称 斯科普里modern: Skopje",
      "今称 老拉斯modern: Stari Ras",
      "今称 萨拉热窝modern: Sarajevo",
    ],
  ];
}
const controls = controlsForFont();
export function inspect(spec, data, index, fresh) {
  const { svg, diagnostics, width, height } = renderMapSvg(spec, data);
  const sha256 = hash(svg);
  const bytes = new Resvg(svg, { font }).render().asPng();
  writeFileSync(dir + index + ".png", bytes);
  const g = geometry(svg, width, height);
  const warnings = diagnostics.warningDetails;
  const expected =
    controls[spec.years ? 0 : index] ??
    spec.layers.pins.map(({ label }) =>
      typeof label === "string"
        ? label
        : spec.locale === "bilingual"
          ? label["zh-Hans"] + label.en
          : label[spec.locale],
    );
  assert.equal(expected.length, spec.layers.pins.length);
  const pinBoxes = g.boxes.filter(b => !b.overlay && expected.includes(b.label));
  const minPinFontPx = pinBoxes.length ? Math.min(...pinBoxes.map(b => b.minFontPx)) : null;
  if (minPinFontPx !== null) assert(Number.isFinite(minPinFontPx) && minPinFontPx >= 10);
  const priority = [
    ...expected,
    ...(spec.layers.highlight ?? []).map((h) => h.polity),
  ];
  const omissions = [];
  const years = spec.years ?? [spec.year];
  years.forEach((year, panel) => {
    for (const label of priority) {
      const box = g.boxes.find(
        (b) => b.panel === panel && !b.overlay && b.label === label,
      );
      if (!box || box.clipped || box.glyphs.length)
        omissions.push({
          year,
          label,
          reason: box
            ? box.clipped
              ? "bounds"
              : "glyph"
            : (warnings.find(
                (w) =>
                  w.year === year && w.message.replaceAll("\n", "") === label,
              )?.code ?? "unexplained"),
        });
    }
  });
  const requested = years.length * priority.length;
  assert.equal(
    g.symbols.length,
    spec.layers.pins.length * years.length -
      warnings.filter(
        (w) =>
          w.code === "missing-place" ||
          (w.code === "clipped-label" &&
            spec.layers.pins.some((p) => p.place === w.message)),
      ).length,
  );
  assert.equal(
    (svg.match(/data-zone=/g) ?? []).length,
    spec.layers.zones?.length ?? 0,
  );
  assert.equal(
    (svg.match(/data-route=/g) ?? []).length,
    spec.layers.arrows?.length ?? 0,
  );
  const span =
    g.symbols.length === 2
      ? Math.abs(g.symbols[0].x - g.symbols[1].x) / width
      : null;
  return {
    spec,
    datelineSpan: spec === pacific ? span : undefined,
    sha256,
    identical: sha256 === fresh.svg,
    rasterIdentical: hash(bytes) === fresh.png,
    invalid: svg.match(/NaN|Infinity|undefined/g) ?? [],
    warnings,
    ...g,
    minPinFontPx,
    requested,
    visible: requested - omissions.length,
    omissions,
    sharedLegend: spec.years ? g.legends === 1 : undefined,
    outsidePack: spec.region.bbox[1] < -60 || spec.region.bbox[3] > 75,
  };
}
export function evaluateLayout(data) {
  const fresh = JSON.parse(
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), "--fresh"]),
  );
  return suite.map((m, i) => inspect(m, data, i, fresh[i]));
}
if (process.argv[2] === "--fresh") {
  const data = JSON.parse(readFileSync(dir + "pack.json"));
  console.log(
    JSON.stringify(
      suite.map((spec) => {
        const { svg } = renderMapSvg(spec, data);
        return {
          svg: hash(svg),
          png: hash(new Resvg(svg, { font }).render().asPng()),
        };
      }),
    ),
  );
}
