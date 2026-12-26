import assert from "node:assert/strict";
import { renderMapSvg } from "../../packages/core/dist/index.js";
import { hash } from "./layout.mjs";
export const active = (v, y) =>
  (v.fromYear ?? -Infinity) <= y && y <= (v.toYear ?? Infinity);
export const inventory = (p, y) => [
  ...new Set(
    [
      p.id,
      p.name,
      p.historicalName,
      ...Object.values(p.localizedNames ?? {}),
      ...(p.alternateNames ?? []),
      ...(p.names ?? [])
        .filter((n) => y == null || active(n, y))
        .map((n) => n.text),
      ...(p.classicalSites ?? []).map((s) => s.id),
    ].filter(Boolean),
  ),
];
const fold = (s) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{M}\p{P}ʼ\s]/gu, "");
const script = (s) =>
  ["Han", "Arabic", "Cyrillic", "Devanagari", "Bengali", "Latin"].find((x) =>
    new RegExp("\\p{Script=" + x + "}", "u").test(s),
  ) ?? "other";
function probes(t, stored) {
  const values = [
    t.target,
    ...(t.variants ?? [
      t.target.toUpperCase(),
      " " + t.target.toLowerCase() + " ",
    ]),
    t.alias,
    t.local,
  ];
  return [...new Set(values)].map((query) => {
    const present = stored.includes(query);
    const base = stored.find((s) => fold(s) === fold(query));
    const alias = query === t.alias || query === t.local;
    return {
      query,
      script: script(query),
      alias,
      present,
      base,
      eligible: present || (!alias && !!base),
    };
  });
}
// Compare the actual projected path multiset. A legend swatch or a label cannot satisfy this.
function paint(data, year, polity) {
  const { svg } = renderMapSvg(
    {
      specVersion: "0.2",
      year,
      region: { bbox: data.bbox },
      layers: { highlight: [{ polity, style: { fill: "#12ab34" } }] },
    },
    data,
  );
  const paths = [...svg.matchAll(/<path d="([^"]+)" fill="#12ab34"/gi)]
    .map((m) => m[1])
    .sort();
  return paths.length ? hash(JSON.stringify(paths)) : null;
}
export async function recall(data, db, tests, byId) {
  const places = [],
    polities = [],
    diagnostics = [];
  for (const [rows, key] of [
    [tests.places, "id"],
    [tests.polities, "target"],
  ]) {
    assert.equal(new Set(rows.map((t) => t[key])).size, rows.length);
    assert.equal(new Set(rows.map((t) => t.region)).size, 9);
  }
  for (const t of tests.places) {
    const p = byId.get(t.id),
      available = !!p && active(p, t.year);
    const stored = available ? inventory(p, t.year) : [];
    const rows = probes(t, stored);
    for (const r of rows) {
      const hit = await db.resolvePlace(r.query, t.year);
      r.actual = hit.place?.id;
      r.candidates = hit.candidates?.map((p) => p.id);
      const others = Object.entries(tests.homonyms).find(
        ([name]) => fold(name) === fold(r.query),
      )?.[1];
      if (others) {
        r.expected = [t.id, ...others.map((n) => "geonames:" + n)];
        r.pass =
          !hit.found &&
          r.expected.every((id) => r.candidates?.slice(0, 5).includes(id));
      } else r.pass = hit.found && r.actual === t.id;
    }
    places.push({ ...t, available, stored, rows });
  }
  for (const [id, ...names] of tests.diagnostics)
    for (const query of [id, ...names]) {
      const year = id === "stari-ras" ? 1350 : 1450;
      const r = await db.resolvePlace(query, year);
      diagnostics.push({
        id,
        year,
        query,
        stored: inventory(byId.get(id), year).includes(query),
        actual: r.place?.id,
        candidates: r.candidates?.map((c) => c.id),
      });
    }
  for (const t of tests.polities) {
    const features = data.polities[t.year].filter(
      (f) => f.properties.Name === t.target,
    );
    const ids = [
      ...new Set(features.flatMap((f) => (f.id == null ? [] : [String(f.id)]))),
    ];
    const stored = features.length ? [t.target, ...ids] : [];
    // Isolate the gold polygons and use a synthetic key. The test path always sees the full pack.
    const key = "gold-reference";
    const reference = features.map((f) => ({
      ...f,
      properties: { ...f.properties, Name: key },
    }));
    const control = paint(
      { ...data, polities: { [t.year]: reference } },
      t.year,
      key,
    );
    const rows = probes(t, stored);
    for (const r of rows) {
      try {
        r.geometry = paint(data, t.year, r.query);
        r.pass = !!control && r.geometry === control;
      } catch (e) {
        if (!e.message.includes("/polity")) throw e;
        r.invalid = true;
        r.pass = false;
      }
    }
    const wrongYear = t.year === 117 ? 2020 : 117;
    assert(
      !data.polities[wrongYear].some((f) => f.properties.Name === t.target),
    );
    const listed = (await db.listPolities(t.year)).polities.find(
      (p) => p.name === t.target,
    );
    polities.push({
      ...t,
      stored,
      available: !!features.length,
      control,
      providerId: listed?.id,
      idPass:
        !!control && !!listed && paint(data, t.year, listed.id) === control,
      wrongYear,
      rejected: !paint(data, wrongYear, t.target),
      rows,
    });
  }
  return { places, polities, diagnostics };
}
