import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { renderMapSvg } from "../../packages/core/dist/index.js";
import { createTools } from "../../packages/mcp/dist/tools.js";
import { maps } from "./layout.mjs";
import { inventory, recall } from "./recall.mjs";

const geo = "GeoNames (CC BY 4.0)",
  ancient = "Pleiades (CC BY 3.0)",
  curated = "CartoEra (MIT)",
  war = "The War Atlas (CC BY 4.0)";
const overlay = new Map(
  JSON.parse(readFileSync("data/curated/historical-names.json")).places.map(
    (p) => [p.id ?? "geonames:" + p.geonames, p],
  ),
);
const near = (p, coords, tol = 0.025) =>
  coords.every((v, i) => Math.abs(p?.coords[i] - v) <= tol);
const clean = (s) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
async function provenance(data, db) {
  const stats = {},
    errors = [];
  function check(kind, id, expected, actual, identity) {
    const s = (stats[kind] ??= { total: 0, correct: 0 });
    s.total++;
    if (identity && actual === expected) s.correct++;
    else errors.push({ kind, id, expected, actual, identity });
  }
  for (const [y, features] of Object.entries(data.polities)) {
    const r = await db.listPolities(+y);
    const list = new Map(r.polities.map((p) => [p.name, p]));
    for (const name of new Set(
      features.map((f) => f.properties.Name).filter(Boolean),
    )) {
      const p = list.get(name);
      check(
        "polity",
        y + " " + name,
        "Cliopatria",
        p?.source,
        p?.year === +y && r.resolvedYear === +y && r.source === "Cliopatria",
      );
    }
  }
  const events = new Map(
    (await db.listEvents(1, undefined, 6000)).events.map((e) => [e.id, e]),
  );
  for (const e of data.events) {
    const p = events.get(e.id);
    check(
      "event",
      e.id,
      war,
      p?.source,
      p?.year === e.year && near(p, e.coords, 0),
    );
  }
  for (const { id, classicalSites = [] } of data.places) {
    const row = overlay.get(id);
    // sources.py independently verifies every linked ID and coordinate.
    const links = new Set((row?.pleiades ?? []).map(n => "pleiades:" + n));
    for (const site of classicalSites) {
      assert(/^pleiades:\d+$/.test(site.id), "Invalid classical link " + site.id);
      links.add(site.id);
    }
    const expected = [
      id.startsWith("geonames:") && geo,
      row && curated,
      (links.size || id.startsWith("pleiades:")) && ancient,
    ]
      .filter(Boolean)
      .join(" + ");
    const p = (await db.resolvePlace(id)).place;
    check(expected, id, expected, p?.source, p?.id === id);
    for (const key of links) {
      const hit = (await db.resolvePlace(key)).place;
      check(
        "classical join",
        key,
        expected,
        hit?.source,
        hit?.id === id && hit.classicalSites?.some((s) => s.id === key),
      );
    }
  }
  return { stats, errors };
}

export async function quality(data, db, cases, tests, dir) {
  const call = createTools(db, dir);
  const attestations = JSON.parse(readFileSync(dir + "/attestations.json"));
  const byId = new Map(data.places.map((p) => [p.id, p]));
  assert.equal(byId.size, data.places.length);
  const naming = [],
    ambiguity = [],
    fiction = [],
    invalid = [],
    strict = [];
  for (const t of cases.naming) {
    assert.equal(overlay.has(t.id), t.origin === "curated");
    const { name, year, id, accepted, locale } = t;
    assert(t.valid[0] <= year && year <= t.valid[1]);
    const r = await call("resolve_place", { name, year });
    const control = await db.resolvePlace(id, year);
    function grade(p) {
      const actual =
        t.kind === "canonical"
          ? p?.name
          : locale === "en"
            ? p?.historicalName
            : p?.localizedNames?.[locale];
      const identity = p?.id === id && near(p, t.coords, t.tolerance);
      const pass =
        identity && (accepted.length ? accepted.includes(actual) : !actual);
      return {
        identity,
        actual: actual ?? null,
        attested: attestations[id]?.some(
          (a) => a.from <= year && year <= a.to && a.names.includes(actual),
        ),
        fallbackMatches: identity && !actual && accepted.includes(p.name),
        canonical: p?.name,
        fallback: !actual && !!p,
        pass,
      };
    }
    const a = grade(r.place),
      b = grade(control.place);
    naming.push({
      ...t,
      ...a,
      control: b,
      pass: a.pass && b.pass,
      candidates: r.candidates?.map((p) => p.id),
    });
  }
  const cli = JSON.parse(
    execFileSync(process.execPath, [
      "packages/cli/dist/index.js",
      "resolve-place",
      "Istanbul",
      "--year",
      "1450",
      "--data",
      dir,
    ]),
  );
  assert.equal(cli.place.historicalName, naming[0].actual);
  for (const t of cases.ambiguity) {
    const r = await call("resolve_place", { name: t.name });
    const candidates = (r.candidates ?? []).map(({ id, coords }) => ({
      id,
      coords,
    }));
    const ranks = [];
    for (const [n, ...coords] of t.expected) {
      const id = "geonames:" + n;
      const control = (await db.resolvePlace(id, 2020)).place;
      ranks.push({
        id,
        rank: 1 + candidates.findIndex((p) => p.id === id && near(p, coords)),
        control: control?.id === id && near(control, coords),
      });
    }
    const pass =
      r.found === false &&
      !r.place &&
      new Set(candidates.map((p) => p.id)).size >= 2 &&
      ranks.every((x) => x.control && x.rank > 0 && x.rank <= t.k) &&
      !t.exclude.some((n) => candidates.some((p) => p.id === "geonames:" + n));
    ambiguity.push({ ...t, candidates, ranks, pass });
  }
  const negatives = new Set(cases.missing.map(clean));
  assert.equal(negatives.size, cases.missing.length);
  for (const p of data.places)
    for (const s of inventory(p)) assert(!negatives.has(clean(s)), s);
  for (const name of cases.missing) {
    const r = await call("resolve_place", { name });
    fiction.push({
      name,
      pass: r.found === false && !r.place && !r.candidates?.length,
      reason: r.missingReason,
    });
  }
  const years = Object.keys(data.polities)
    .map(Number)
    .sort((a, b) => a - b);
  const render = (year, timePolicy = "strict") =>
    renderMapSvg({ ...maps[0], year, timePolicy }, data);
  for (const year of [...cases.invalid, ...cases.strict]) {
    const missing = cases.strict.includes(year);
    assert(!years.includes(year));
    assert.equal(missing, year !== 0 && year >= -3400 && year <= 2024);
    let message;
    try {
      render(year);
    } catch (e) {
      message = e.message;
    }
    const reason = message?.includes("/year:")
      ? "schema"
      : message === "No exact borders for " + year
        ? "no-exact-slice"
        : "other";
    if (!missing) {
      invalid.push({
        year,
        reason,
        message,
        pass: year === 0 ? reason === "schema" : reason === "no-exact-slice",
      });
      continue;
    }
    const lo = years.findLast((y) => y < year),
      hi = years.find((y) => y > year);
    const exact = [lo, hi].every(
      (y) => render(y).diagnostics.resolvedYears[0] === y,
    );
    const expected = year - lo <= hi - year ? lo : hi;
    const r = await db.listPolities(year, [-5, 39, 18, 52]);
    const { svg, diagnostics: d } = render(year, "snap");
    const disclosed =
      svg.includes(year + " → ~" + expected + " (Cliopatria") &&
      d.warningDetails.some((w) => w.code === "time-snap") &&
      d.resolvedYears[0] === expected &&
      r.snapped &&
      r.resolvedYear === expected &&
      r.source === "Cliopatria";
    strict.push({
      year,
      lo,
      hi,
      reason,
      exact,
      expected,
      disclosed,
      pass: reason === "no-exact-slice" && exact && disclosed,
    });
  }
  const atlantis = await db.resolvePlace("Atlantis");
  const expired = await db.resolvePlace("pleiades:433032", -800);
  const event = (await db.listEvents(1863, [-78, 39, -77, 40], 0)).events.find(
    (e) => e.id === "gettysburg_b",
  );
  const ras = (await db.resolvePlace("stari-ras", 1350)).place;
  const classicalRas = (await db.resolvePlace("pleiades:68277902", 1350)).place;
  const controls = {
    stariRasUnified:
      !!ras &&
      !!classicalRas &&
      ras.id === classicalRas.id &&
      near(ras, [20.416, 43.128]),
    distinctSites:
      (await db.resolvePlace("pleiades:433032", 70)).place?.id ===
        "pleiades:433032" &&
      (await db.resolvePlace("pleiades:432873", 70)).place?.id ===
        "pleiades:432873",
    atlantis: [atlantis.place, ...(atlantis.candidates ?? [])].some(
      (p) => p?.id === "geonames:3370352" && near(p, [18.48, -33.57]),
    ),
    outsideLifetime: !expired.found && !expired.candidates?.length,
    noRegionalData: !(await db.listPolities(1959, [-10, -90, 10, -80])).polities
      .length,
    event:
      event?.year === 1863 &&
      event.name === "Gettysburg" &&
      near(event, [-77.23, 39.83]) &&
      event.source === war,
    regional: (await db.listPolities(117, [12, 41, 13, 42])).polities.some(
      (p) => p.name === "Roman Empire" && p.source === "Cliopatria",
    ),
  };
  return {
    cli: cli.place.historicalName,
    naming,
    ambiguity,
    provenance: await provenance(data, db),
    controls,
    fiction,
    invalid,
    strict,
    recall: await recall(data, db, tests, byId),
  };
}
