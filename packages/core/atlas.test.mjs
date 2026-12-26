import test from "node:test";
import assert from "node:assert/strict";
import { renderMapSvg, InMemoryDataProvider } from "./dist/index.js";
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
