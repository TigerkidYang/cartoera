import test from "node:test";
import assert from "node:assert/strict";
import {
  createRegistry,
  listPresets,
  validateSpec,
  renderMapSvg,
  renderMap,
  InMemoryDataProvider,
} from "./dist/index.js";
import { projectionFor, fitMap, pole, Grid } from "./dist/geography.js";
import { geoNaturalEarth1, geoAzimuthalEqualArea } from "d3-geo";
function box(Name, x, y, size = 4) {
  return {
    type: "Feature",
    properties: { Name },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [x, y],
          [x, y + size],
          [x + size, y + size],
          [x + size, y],
          [x, y],
        ],
      ],
    },
  };
}
const a = box("A", 0, 0),
  b = box("B", 14, 2);
const pack = {
  land: [box("land", -2, -2, 22)],
  polities: { 100: [a], 200: [b] },
  places: [{ name: "X", coords: [0, 1], source: "test", fromYear: 150 }],
};
test("world, polar, conic and local auto projection", () => {
  assert.deepEqual(
    projectionFor([-180, -90, 180, 90])([12, 45]),
    geoNaturalEarth1()([12, 45]),
  );
  for (const lat of [60, -60, 12]) {
    const w = lat === 12 ? 3 : 50;
    assert.deepEqual(
      projectionFor([-w, lat - 10, w, lat + 10])([1, 2]),
      geoAzimuthalEqualArea().rotate([0, -lat])([1, 2]),
    );
  }
  const [lo, hi] = projectionFor([-50, 30, 50, 60]).parallels();
  assert.ok(Math.abs(lo - 35) < 1e-6 && Math.abs(hi - 55) < 1e-6);
});
test("snap ties to earlier slice, geographic and temporal filtering", async () => {
  const db = new InMemoryDataProvider(pack);
  assert.equal((await db.listPolities(150)).resolvedYear, 100);
  assert.equal((await db.listPolities(200, [0, 0, 5, 5])).polities.length, 0);
  assert.equal(
    (await db.listPolities(200, [15, 3, 16, 4])).polities[0].name,
    "B",
  );
  assert.equal((await db.resolvePlace("x", 149)).found, false);
  assert.equal((await db.resolvePlace("X", 151)).found, true);
  assert.equal((await db.resolvePlace("Y")).found, false);
});
test("fit equals explicit union with same padding, deterministic themes and warnings", () => {
  for (const theme of [
    "editorial-atlas",
    "editorial-brief",
    "dark-presentation",
  ]) {
    const spec = {
      theme,
      years: [120, 200],
      region: { fit: ["A", "B"], padding: "10%" },
      layers: {
        highlight: [
          { polity: "A", year: 120 },
          { polity: "B", year: 200 },
        ],
        pins: [{ name: "P", coords: [2, 2] }],
      },
    };
    const result = renderMapSvg(spec, pack);
    assert.deepEqual(result, renderMapSvg(spec, pack));
    assert.equal(
      result.svg,
      renderMapSvg(
        { ...spec, region: { bbox: [0, 0, 18, 6], padding: 0.1 } },
        pack,
      ).svg,
    );
    assert.match(result.svg, /120 → ~100/);
    assert.deepEqual(
      result.diagnostics.warningDetails.map((x) => x.code),
      ["time-snap", "low-coverage", "low-coverage"],
    );
    assert.doesNotMatch(result.svg, /NaN|Infinity/);
  }
});
test("pole respects holes, viewport and occupied grid", () => {
  const p = fitMap([0, 0, 4, 4], 400, 400, 0),
    g = new Grid();
  const island = structuredClone(a);
  island.geometry.coordinates.push(
    box("", 1, 1, 2).geometry.coordinates[0].reverse(),
  );
  g.push([0, 0, 200, 400]);
  const pt = pole(
    [island],
    p,
    ([x, y]) => !g.intersects([x - 10, y - 10, x + 10, y + 10]),
  );
  assert.ok(pt[0] >= 210 && pt[0] <= 400);
  const [x, y] = p.invert(pt);
  assert.ok(x >= 3 || y <= 1 || y >= 3);
});
test("clipped pins, missing records and hidden labels are reported", () => {
  const r = renderMapSvg(
    {
      year: 100,
      region: { bbox: [0, 0, 4, 4] },
      layers: {
        pins: [
          { name: "off", coords: [80, 40] },
          { name: "W".repeat(300), coords: [2, 2] },
        ],
        highlight: [{ polity: "unknown" }],
      },
    },
    pack,
  );
  for (const code of ["clipped-label", "missing-polity", "hidden-label"])
    assert.ok(r.diagnostics.warningDetails.some((w) => w.code === code));
});

test("full-bleed overlays are independent and optional", () => {
  const spec = {
    title: "Sample",
    subtitle: "Context",
    year: 100,
    region: { bbox: [-1, -1, 5, 5] },
    layers: { highlight: [{ polity: "A" }] },
  };
  const draw = (layout) => renderMapSvg({ ...spec, layout }, pack).svg;
  const svg = draw({});
  assert.match(svg, /id="frame"><rect x="0" y="0" width="1200" height="800"/);
  assert.match(svg, />Sample</);
  assert.match(svg, />Context</);
  assert.match(svg, /Borders: 100/);
  assert.match(svg, / km</);
  assert.equal(svg.match(/>A</g).length, 2);
  assert.equal(draw({ legend: false }).match(/>A</g).length, 1);
  assert.equal(draw({ legend: false }), draw({ legend: "off" }));
  assert.doesNotMatch(draw({ title: false }), /Sample|Context/);
  assert.doesNotMatch(draw({ attribution: false }), /Borders:/);
  assert.doesNotMatch(draw({ scaleBar: false }), / km</);
  const layout = {
    title: false,
    legend: false,
    attribution: false,
    scaleBar: false,
  };
  for (const data of [pack, undefined]) {
    const bare = renderMapSvg({ ...spec, layers: {}, layout }, data).svg;
    assert.doesNotMatch(bare, /<text|rx="/);
  }
});

test("comparison cells touch the edges and only show year badges by default", () => {
  const spec = {
    title: "Comparison",
    years: [100, 200, 300, 400],
    region: { bbox: [-1, -1, 5, 5] },
    layout: { columns: 2 },
  };
  const data = { ...pack, polities: { ...pack.polities, 300: [a], 400: [b] } };
  const { svg } = renderMapSvg(spec, data);
  assert.match(svg, /id="frame"><rect x="0" y="0" width="599" height="399"/);
  assert.match(svg, /translate\(601 401\)/);
  assert.equal(svg.match(/<text /g).length, 4);
  assert.doesNotMatch(svg, /Comparison|Borders:| km</);
  const bare = renderMapSvg({ ...spec, layout: { yearBadge: false } }, data);
  assert.doesNotMatch(bare.svg, /<text/);
});

const figure = {
  year: 100,
  title: "Atlas",
  subtitle: "Reference",
  region: { bbox: [-2, -2, 20, 20] },
  layers: { highlight: [{ polity: "A" }] },
};
const drawChrome = (layout, registry) =>
  renderMapSvg({ ...figure, layout }, pack, registry).svg;
const bounds = (svg) =>
  Object.fromEntries(
    [
      ...svg.matchAll(
        /data-overlay="(\w+)" data-placement="[^"]+" data-bounds="([^"]+)"/g,
      ),
    ].map(([, key, numbers]) => [key, numbers.split(" ").map(Number)]),
  );
const frame = (svg) =>
  svg
    .match(/id="frame"><rect x="0" y="0" width="([^"]+)" height="([^"]+)"/)
    .slice(1)
    .map(Number);

test("chrome presets select reusable style pairs and reserve measured bands", () => {
  assert.equal(drawChrome({}), drawChrome({ chrome: "full-bleed" }));
  for (const [chrome, title, legend] of [
    ["full-bleed", "floating-pill", "floating-card"],
    ["bare"],
    ["academic-journal", "academic-cartouche", "academic-box"],
    ["editorial-plate", "caption-below", "compact-inline"],
  ]) {
    const svg = drawChrome({ chrome });
    assert.ok(svg.includes('data-chrome="' + chrome + '"'));
    assert.doesNotMatch(svg, /NaN|undefined/);
    if (!title) {
      assert.doesNotMatch(
        svg,
        /data-overlay|data-title-style|data-legend-style|Borders:/,
      );
      assert.deepEqual(frame(svg), [1200, 800]);
      continue;
    }
    assert.ok(svg.includes('data-title-style="' + title + '"'));
    assert.ok(svg.includes('data-legend-style="' + legend + '"'));
    const b = bounds(svg);
    if (chrome === "academic-journal") {
      assert.match(svg, /data-map-border/);
      assert.ok(b.legend[1] + b.legend[3] < b.title[1]);
      assert.equal(b.title[0] + b.title[2], 1186);
      assert.equal(frame(svg)[1], 776);
    } else if (chrome === "editorial-plate") {
      assert.ok(frame(svg)[1] < b.title[1]);
      assert.ok(b.title[1] + b.title[3] < b.legend[1]);
      assert.equal(b.legend[1] + b.legend[3], 768);
    } else assert.deepEqual(frame(svg), [1200, 800]);
  }
});

test("corner stacks, external overrides and visibility", () => {
  for (const placement of [
    "bottom-right",
    "bottom-left",
    "top-left",
    "top-right",
  ]) {
    const option = { placement };
    const svg = drawChrome({
      title: option,
      legend: option,
      scaleBar: option,
      attribution: option,
    });
    const boxes = Object.values(bounds(svg)).sort((a, b) => a[1] - b[1]);
    assert.equal(boxes.length, 3);
    boxes.forEach(([x, y, w, h], i) => {
      assert.ok(x >= 0 && x + w <= 1200 && y >= 0 && y + h <= 800);
      if (i) assert.ok(boxes[i - 1][1] + boxes[i - 1][3] < y);
    });
  }
  const svg = drawChrome({
    title: { placement: "outside-top" },
    legend: { placement: "outside-bottom" },
    scaleBar: { visible: false },
    attribution: { visible: false },
  });
  const b = bounds(svg);
  assert.deepEqual(frame(svg), [1200, 800 - 75 - 49]);
  assert.ok(b.title[1] + b.title[3] < 0 && b.legend[1] > frame(svg)[1]);
  assert.match(svg, /translate\(0 75\)/);
  assert.doesNotMatch(svg, /Borders:| km</);
  const side = drawChrome({ legend: { placement: "outside-right" } });
  assert.ok(bounds(side).legend[0] > frame(side)[0]);
  assert.equal(frame(side)[1], 800);
  assert.match(drawChrome({ chrome: "bare", title: true }), /data-title-style/);
  for (const layout of [
    { chrome: "bad" },
    { title: { style: "bad" } },
    { legend: { style: "bad" } },
    { title: { placement: "outside-right" } },
    { legend: { placement: "outside-top" } },
  ])
    assert.equal(validateSpec({ ...figure, layout }).valid, false);
});

test("custom chrome and styles render from a frozen registry", () => {
  const r = createRegistry();
  function extend(type, id, patch) {
    const entry = r.get(type, id);
    r.register({
      ...entry,
      id: "lab/custom",
      value: { ...entry.value, ...patch },
    });
  }
  extend("titleStyle", "minimal-text", { weight: 800 });
  extend("legendStyle", "borderless", { fontSize: 11 });
  const base = r.require("chrome", "full-bleed");
  extend("chrome", "full-bleed", {
    title: { ...base.title, style: "lab/custom", placement: "outside-top" },
    legend: { ...base.legend, style: "lab/custom", placement: "outside-right" },
  });
  const snapshot = r.freeze();
  for (const key of ["chromePresets", "titleStyles", "legendStyles"])
    assert.ok(listPresets(snapshot)[key].includes("lab/custom"));
  const svg = drawChrome({ chrome: "lab/custom" }, snapshot);
  assert.match(svg, /data-title-style="lab\/custom".*font-weight="800"/);
  assert.match(svg, /data-legend-style="lab\/custom".*font-size="11"/);
  assert.throws(() => drawChrome({ chrome: "lab/custom" }), /Unknown chrome/);
});

test("horizontal legends share a row and empty bands collapse", () => {
  const layout = {
    chrome: "editorial-plate",
    title: false,
    attribution: false,
  };
  const spec = {
    ...figure,
    layout,
    layers: { highlight: [{ polity: "A" }, { polity: "B" }] },
  };
  const data = { ...pack, polities: { 100: [a, b] } };
  const horizontal = renderMapSvg(spec, data).svg;
  const vertical = renderMapSvg(
    { ...spec, layout: { ...layout, legend: { orientation: "vertical" } } },
    data,
  ).svg;
  assert.equal(bounds(horizontal).legend[3], 33);
  assert.equal(bounds(vertical).legend[3], 54);
  assert.equal(frame(horizontal)[1] - frame(vertical)[1], 21);
  assert.deepEqual(
    frame(renderMapSvg({ ...spec, layers: {} }, data).svg),
    [1200, 800],
  );
  assert.deepEqual(createRegistry().list(), listPresets());
});

test("curated names resolve by period without mutating the modern name", async () => {
  const { readFile } = await import("node:fs/promises");
  const table = JSON.parse(
    await readFile(
      new URL("../../data/curated/historical-names.json", import.meta.url),
    ),
  );
  const places = table.places.map((row) => ({
    name: row.localizedNames.en,
    localizedNames: row.localizedNames,
    names: (row.names ?? []).flatMap(({ fromYear, toYear, ...names }) =>
      Object.entries(names).map(([lang, text]) => ({
        lang,
        text,
        fromYear,
        toYear,
        usage: "period",
      })),
    ),
  }));
  const db = new InMemoryDataProvider({ ...pack, places });
  for (const [query, year, expected, zh] of [
    [" Istanbul ", 1450, "Constantinople", "君士坦丁堡"],
    ["Byzantium", 117, "Byzantium", "拜占庭"],
    ["长安", 750, "Chang'an", "长安"],
    ["Changan", 750, "Chang'an", "长安"],
    ["Petrograd", 1917, "Petrograd", "彼得格勒"],
    ["Leningrad", 1942, "Leningrad", "列宁格勒"],
  ]) {
    const { place } = await db.resolvePlace(query, year);
    assert.equal(place.historicalName, expected);
    assert.equal(place.localizedNames["zh-Hans"], zh);
  }
  assert.equal((await db.resolvePlace("Pec")).place.name, "Peć");
  assert.equal(
    (await db.resolvePlace("Istanbul")).place.localizedNames.en,
    "Istanbul",
  );
});

test("equal evidence preserves candidates and population only orders them", async () => {
  const places = [1, 3].map((population) => ({
    name: "Town",
    population,
    coords: [population, 0],
  }));
  const hit = await new InMemoryDataProvider({ ...pack, places }).resolvePlace(
    "town",
  );
  assert.equal(hit.found, false);
  assert.equal(hit.missingReason, "Ambiguous place name");
  assert.deepEqual(
    hit.candidates.map((p) => p.population),
    [3, 1],
  );
});

test("events skip year zero, filter bounds and sort by distance then name", async () => {
  const events = [
    ["B", -1],
    ["A", 2],
    ["C", 1],
    ["D", 7],
  ].map(([name, year]) => ({ name, year, coords: [1, 2] }));
  const db = new InMemoryDataProvider({ ...pack, events });
  assert.deepEqual(
    (await db.listEvents(1)).events.map((e) => e.name),
    ["C", "A", "B"],
  );
  assert.equal((await db.listEvents(1, [2, 2, 4, 4])).events.length, 0);
  assert.equal((await db.listEvents(1, undefined, 0)).events.length, 1);
  await assert.rejects(db.listEvents(1, undefined, -1));
});

test("regional polity cache preserves exact clipping and isolates results", async () => {
  const island = box("Island", 1, 1, 1);
  const mainland = box("Mainland", 0, 0);
  mainland.geometry.coordinates.push([...island.geometry.coordinates[0]].reverse());
  const db = new InMemoryDataProvider({
    ...pack,
    polities: { 100: [mainland, island], 200: [b] },
  });
  const region = [1.2, 1.2, 1.8, 1.8];
  const first = await db.listPolities(100, region);
  assert.deepEqual(first.polities.map(p => p.name), ["Island"]);
  first.polities[0].name = "changed";
  assert.equal((await db.listPolities(101, region)).polities[0].name, "Island");
  region[0] = 0;
  assert.equal((await db.listPolities(100, region)).polities.length, 2);
  assert.deepEqual((await db.listPolities(200, region)).polities, []);
  assert.equal((await db.listPolities(100)).polities.length, 2);
});

test("viewport caching matches D3 clipping across projections and hemispheres", async () => {
  const { projectedPaths } = await import("./dist/geography.js");
  const { geoPath } = await import("d3-geo");
  const features = [
    box("central", -4, 38, 8),
    box("south", -6, -42, 8),
    box("edge", 24, 35),
    box("remote", 82, 0),
    box("seam", 178, 42),
    { type: "Feature", geometry: {
      type: "LineString", coordinates: [[-60, 20], [60, 20]],
    } },
  ];
  for (const bounds of [
    [-25, 30, 25, 50], [-25, -50, 25, -30], [-20, 20, 20, 70],
    [-180, -80, 180, 80], [150, 35, 179, 50],
  ]) {
    const projection = fitMap(bounds, 800, 400, 12);
    const path = geoPath(projection);
    const projected = projectedPaths(bounds, 800, 400, 12, projection);
    for (const feature of features) {
      assert.equal(projected.draw(feature), path(feature) ?? "");
      assert.equal(projected.area(feature), path.area(feature));
    }
  }
});

test("aliases resolve only within each slice and ambiguous aliases never paint", async () => {
  const data = {
    ...pack,
    polityAliases: { A: ["État A", "Shared"], B: ["Shared"] },
    polities: { ...pack.polities, 300: [a, b] },
  };
  const db = new InMemoryDataProvider(data);
  assert.equal((await db.listPolities(100, undefined, "  ETAT  A ")).polities[0].id, "A");
  assert.equal((await db.listPolities(200, undefined, "État A")).missingReason, "missing");
  assert.equal((await db.listPolities(300, undefined, "Shared")).polities.length, 2);
  const spec = {
    years: [100, 200],
    region: { fit: ["Shared"] },
    layers: { highlight: [{ polity: " shared " }] },
  };
  const { svg } = await renderMap(spec, db);
  assert.equal(svg.match(/data-overlay="legend"/g)?.length, 1);
  const result = renderMapSvg({ ...spec, years: [300, 100] }, data);
  assert.ok(result.diagnostics.warningDetails.some(w => w.code === "ambiguous-polity"));
});

test("wrapped and polar extents fit finite coordinates", () => {
  const pacific = fitMap([150, -30, -150, 20], 800, 600, 10);
  assert.ok(Math.abs(pacific([179, 0])[0] - pacific([-179, 0])[0]) < 40);
  for (const bbox of [[150,-30,-150,20], [-180,60,180,90], [-180,-90,180,-60]]) {
    const { svg } = renderMapSvg({ year: 100, region: { bbox } }, pack);
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
});

test("place aliases normalize punctuation and retain dated source names", async () => {
  const db = new InMemoryDataProvider({ ...pack, places: [{
    name: "Test-Site", coords: [1, 2], source: "test", alternateNames: ["l’île"],
    names: [{ text: "Old Site", lang: "la", usage: "original", fromYear: 20, toYear: 120 }],
  }] });
  for (const query of ["Test  Site", "TEST‑SITE", "l'ile"])
    assert.equal((await db.resolvePlace(query, 100)).place.historicalName, "Old Site");
  assert.equal((await db.resolvePlace("Test Site", 121)).place.historicalName, undefined);
});

test("former period names preserve homonyms without leaking into current labels", async () => {
  const db = new InMemoryDataProvider({ ...pack, places: [
    { id: "one", name: "New Town", coords: [0, 0], source: "test",
      names: [{ text: "Old Town", lang: "en", usage: "period", toYear: 1800 }] },
    { id: "two", name: "Old Town", coords: [1, 1], source: "test" },
  ] });
  const hit = await db.resolvePlace("Old Town", 1900);
  assert.equal(hit.found, false);
  assert.equal(hit.candidates.length, 2);
  assert.equal((await db.resolvePlace("one", 1900)).place.historicalName, undefined);
});

test("structural matches respect slice aliases, ties and exact names", async () => {
  const name = "First Grand Duchy of Ravine";
  const db = new InMemoryDataProvider({
    ...pack,
    polities: {
      100: [box(name, 0, 0)],
      200: [box(name, 0, 0), box("Ravine Empire", 5, 0)],
      300: [box(name, 0, 0), box("Ravine", 5, 0)],
    },
    polityAliasesByYear: { 100: { [name]: ["Republic of Vale"] } },
  });
  const query = (year, value) => db.listPolities(year, undefined, value);
  assert.equal((await query(100, "Vale")).polities[0].name, name);
  assert.equal((await query(200, "Vale")).polities.length, 0);
  assert.equal((await query(200, "Ravine")).polities.length, 2);
  assert.deepEqual((await query(300, "Ravine")).polities.map(p => p.name), ["Ravine"]);
});

test("leaders reserve both directions of collisions and enforce the length cap", () => {
  const grid = new Grid();
  grid.push([20, 20, 25, 25]);
  assert.equal(grid.reserveLeader([0, 0], [40, 40]), false);
  assert.equal(grid.reserveLeader([0, 0], [73, 0]), false);
  assert.equal(grid.reserveLeader([0, 0], [72, 0]), true);
  assert.equal(grid.reserveLeader([30, -5], [30, 5]), false);
  assert.equal(grid.reserveLeader([10, 0], [20, 0]), false);
  assert.equal(grid.intersects([5, -1, 10, 1]), true);
  grid.pushSymbol([40, 40, 60, 60], 10);
  assert.equal(grid.reserveLeader([30, 50], [70, 50]), false);
});

test("Pacific and Greenwich neighbors share one continuous world view", async () => {
  const { worldBounds, worldRoute } = await import("./dist/geography.js");
  const routes = [[[177,10],[-175,10]], [[-3,15],[4,15]]];
  const bbox = [-180,-30,180,50];
  for (const lines of [[], routes]) {
    const p = fitMap(worldBounds(bbox, routes.flat(), lines, []), 1200, 800, 16);
    for (const [a,b] of routes) {
      assert.ok(Math.abs(p(a)[0]-p(b)[0]) < 35);
      assert.equal(worldRoute(p, [a,b]).length, 1);
    }
  }
  const cut = worldRoute(fitMap(bbox, 1200, 800, 16), routes[0]);
  assert.equal(cut.length, 2);
  for (const part of cut) assert.ok(Math.abs(part[0][0]-part.at(-1)[0]) < 30);
});
