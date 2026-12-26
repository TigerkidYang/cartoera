import test from "node:test";
import assert from "node:assert/strict";
import {
  listCapabilities,
  InMemoryDataProvider,
  renderMap,
  prepareMap,
  renderMapSvg,
  displayName,
  createRegistry,
  validateSpec,
  nearestYear,
} from "./dist/index.js";
const spec = {
  specVersion: "0.2",
  year: 750,
  region: { bbox: [70, 20, 120, 52] },
};
const data = {
  land: [],
  polities: { 750: [] },
  places: [
    {
      name: "Origin",
      id: "x",
      source: "fixture",
      coords: [80, 35],
      names: [
        { lang: "zh-Hans", usage: "period", valid: [700, 800], text: "古城" },
      ],
    },
  ],
};
const provider = new InMemoryDataProvider(data);
const caps = listCapabilities();
test("twelve combinations share facts and deterministic output", async () => {
  assert.deepEqual(
    Object.values(caps).map((a) => a.length),
    [3, 4, 10, 8, 4, 4, 4, 4],
  );
  for (const theme of caps.themes)
    for (const preset of caps.basemaps) {
      const s = { ...spec, theme, basemap: { preset } };
      const r = await renderMap(s, provider);
      assert.deepEqual(r.diagnostics.resolvedYears, [750]);
      assert.equal(r.svg, renderMapSvg(s, data).svg);
      assert.doesNotMatch(r.svg, /NaN|undefined/);
    }
});
test("strict rejection, snap, calendar and validation", async () => {
  await assert.rejects(
    prepareMap({ ...spec, timePolicy: "strict", year: 749 }, provider),
    /exact/,
  );
  const r = await renderMap({ ...spec, year: 749 }, provider);
  assert.equal(r.diagnostics.warningDetails[0].code, "time-snap");
  assert.equal(typeof r.diagnostics.warnings[0], "string");
  assert.equal(nearestYear({ polities: { "-1": [], 2: [] } }, 1), -1);
  for (const change of [
    { year: 0 },
    { basemap: { relief: { intensity: 2 } } },
    { layers: { pins: [{ kind: "evil", coords: [1, 2] }] } },
    { years: [1, 1] },
    { sources: ["a", "b"] },
  ]) {
    assert.equal(validateSpec({ ...spec, ...change }).valid, false);
  }
});
test("registered assets are isolated, immutable and used in SVG", async () => {
  const r = createRegistry();
  for (const [type, key, patch] of [
    ["theme", "editorial-atlas", {}],
    ["pin", "city", { path: "M1 2L3 4" }],
    ["arrow", "rail", { width: 8 }],
    ["pattern", "sphere", { pitch: 17 }],
    ["basemap", "clean-minimal", {}],
  ]) {
    const old = r.get(type, key);
    const entry = {
      ...old,
      id: "demo/custom",
      value: { ...old.value, ...patch },
    };
    r.register(entry);
    assert.throws(() => r.register(entry));
    assert.throws(() => r.freeze().register(entry));
  }
  const key = "demo/custom";
  const s = {
    ...spec,
    theme: key,
    basemap: { preset: key },
    layers: {
      pins: [{ place: "x", style: { symbol: key } }],
      arrows: [{ from: "Origin", to: [110, 39], style: { preset: key } }],
      zones: [
        {
          polygon: [
            [80, 31],
            [90, 32],
            [82, 40],
          ],
          style: { pattern: key },
        },
      ],
    },
  };
  assert.equal(validateSpec(s).valid, false);
  const { svg } = await renderMap(s, provider, r);
  for (const value of ["M1 2L3 4", 'stroke-width="8"', 'width="17"'])
    assert.ok(svg.includes(value));
});
test("per-language overrides, date validity, modern qualifier and original", async () => {
  const s = {
    ...spec,
    locale: "bilingual",
    layers: { pins: [{ place: "x", label: { en: "Town" } }] },
  };
  const r = await renderMap(s, provider);
  assert.match(r.svg, /古城<tspan[^>]+>Town/);
  assert.equal(
    displayName(
      { locale: "zh-Hans" },
      900,
      undefined,
      "X",
      data.places[0].names,
      { "zh-Hans": "今名" },
    ),
    "今称 今名",
  );
  assert.equal(displayName({ locale: "zh-Hant" }, 750, undefined, "X"), "X");
  assert.equal(displayName(s, 750, "override", "X"), "override");
});
test("symbol paths, route recipes, pin IDs, waypoints and missing nodes", async () => {
  for (const kind of caps.pins) {
    const { svg } = await renderMap(
      { ...spec, layers: { pins: [{ kind, coords: [85, 35] }] } },
      provider,
    );
    assert.ok(svg.includes('data-symbol="' + kind + '"'));
  }
  for (const kind of caps.arrows) {
    const { svg } = await renderMap(
      {
        ...spec,
        layers: {
          pins: [{ id: "p", place: "x" }],
          arrows: [
            {
              from: { pin: "p" },
              waypoints: [[94, 33]],
              to: [110, 35],
              kind,
              label: "A&B",
            },
          ],
        },
      },
      provider,
    );
    assert.ok(svg.includes('data-route="' + kind + '"'));
    assert.match(svg, /A&amp;B/);
  }
  const r = await renderMap(
    {
      ...spec,
      layers: {
        arrows: [{ from: "x", waypoints: ["missing"], to: [110, 35] }],
      },
    },
    provider,
  );
  assert.doesNotMatch(r.svg, /data-route/);
  assert.ok(
    r.diagnostics.warningDetails.some((w) => w.code === "missing-place"),
  );
});

test("one political source per panel and explicit physical layers", () => {
  const f = {
    type: "Feature",
    properties: { Name: "A", precision: "exact" },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [80, 30],
          [80, 40],
          [90, 40],
          [90, 30],
          [80, 30],
        ],
      ],
    },
  };
  const pack = {
    ...data,
    land: [f],
    rivers: [f],
    lakes: [f],
    polities: { 750: [f] },
  };
  const layers = { highlight: [{ polity: "A", role: "ally" }] };
  const minimal = renderMapSvg(
    { ...spec, layers, basemap: { preset: "clean-minimal", coastline: false } },
    pack,
  );
  const full = renderMapSvg(
    {
      ...spec,
      layers,
      year: 751,
      basemap: {
        preset: "clean-minimal",
        rivers: true,
        lakes: true,
        graticule: { enabled: true, step: 10 },
      },
    },
    pack,
  );
  assert.match(full.svg, /stroke-dasharray="5 3"/);
  assert.doesNotMatch(minimal.svg, /stroke-dasharray="5 3"/);
  assert.ok(full.svg.length > minimal.svg.length);
  assert.throws(
    () =>
      renderMapSvg(spec, {
        ...pack,
        polities: {
          750: ["a", "b"].map((source) => ({ ...f, properties: { source } })),
        },
      }),
    /Mixed political/,
  );
});
test("zones and axis labels, comparison and legacy curvature", () => {
  const layers = {
    zones: caps.zones.map((kind, i) => ({
      kind,
      label: kind,
      polygon: [
        [75 + i * 9, 30],
        [81 + i * 9, 30],
        [80 + i * 9, 38],
      ],
    })),
  };
  const { svg } = renderMapSvg({ ...spec, layers }, data);
  assert.equal(svg.match(/<pattern /g).length, 3);
  assert.match(svg, /region-label/);
  const old = {
    region: spec.region,
    years: [748, 749, 750],
    layout: { columns: 3 },
    layers: { arrows: [{ from: [80, 30], to: [100, 30], curvature: 0.72 }] },
  };
  assert.equal(renderMapSvg(old, data).diagnostics.resolvedYears.length, 3);
  assert.equal(validateSpec({ ...old, specVersion: "0.2" }).valid, false);
});
