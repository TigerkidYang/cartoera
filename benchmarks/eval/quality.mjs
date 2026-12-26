import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { renderMapSvg } from "../../packages/core/dist/index.js";
import { createTools } from "../../packages/mcp/dist/tools.js";
import { maps } from "./layout.mjs";

export async function quality(data, db, cases, tests, dir) {
  const call = createTools(db, dir);
  const naming = [],
    ambiguity = [],
    abstention = [];
  for (const [name, year, expected] of cases.naming) {
    const r = await call("resolve_place", { name, year });
    const actual = r.place?.historicalName ?? r.place?.name ?? null;
    naming.push({
      name,
      year,
      expected,
      actual,
      pass: r.found && actual === expected,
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
  for (const name of cases.ambiguity) {
    const r = await call("resolve_place", { name });
    const count = r.candidates?.length ?? 0;
    ambiguity.push({
      name,
      count,
      selected: r.place?.id,
      pass: r.found === false && count > 0,
    });
  }
  for (const name of cases.missing) {
    const r = await call("resolve_place", { name });
    abstention.push({
      name,
      pass: r.found === false && !r.candidates?.length,
      selected: r.place?.id,
    });
  }
  for (const year of cases.strictYears) {
    let message = "";
    try {
      renderMapSvg({ ...maps[0], year, timePolicy: "strict" }, data);
    } catch (e) {
      message = e.message;
    }
    abstention.push({
      year,
      message,
      pass:
        year === 0
          ? message.includes("year")
          : message === "No exact borders for " + year,
    });
  }
  const provenance = {};
  function check(kind, records) {
    const stats = (provenance[kind] ??= { total: 0, missing: 0 });
    for (const record of records) {
      stats.total++;
      if (!record.source?.trim() || record.source === "unspecified")
        stats.missing++;
    }
  }
  for (const year of Object.keys(data.polities))
    check("polities", (await db.listPolities(+year)).polities);
  check("events", (await db.listEvents(1, undefined, 6000)).events);
  const byId = new Map(data.places.map((p) => [p.id, p]));
  let unresolvedIds = 0;
  for (const id of byId.keys()) {
    const r = await db.resolvePlace(id);
    if (r.place?.id !== id) unresolvedIds++;
    check("places", r.place ? [r.place] : (r.candidates ?? []));
  }
  for (const stats of Object.values(provenance)) assert(stats.total > 0);
  const places = [],
    polities = [];
  for (const t of tests.places) {
    const target = byId.get(t.id);
    assert(
      target &&
        (target.fromYear ?? -Infinity) <= t.year &&
        (target.toYear ?? Infinity) >= t.year,
      t.id,
    );
    if (t.boundary)
      assert(
        target.names.some(
          (n) => n[t.boundary] === t.year && n.text === t.query,
        ),
      );
    const r = await db.resolvePlace(t.query, t.year);
    places.push({
      ...t,
      target: target.name,
      actual: r.place?.id ?? null,
      candidates: r.candidates?.map((p) => p.id),
      pass:
        r.found &&
        r.place.id === t.id &&
        (!t.boundary || r.place.historicalName === t.query),
    });
  }
  for (const t of tests.polities) {
    assert(
      data.polities[t.year].some((f) => f.properties.Name === t.target),
      t.target,
    );
    const r = await db.listPolities(t.year);
    assert(r.polities.some((p) => p.name === t.target));
    const listed = r.polities.some((p) => p.name === t.query);
    let outcome;
    try {
      const { diagnostics } = renderMapSvg(
        {
          year: t.year,
          region: { bbox: data.bbox },
          layers: { highlight: [{ polity: t.query }] },
        },
        data,
      );
      outcome = diagnostics.warningDetails.some(
        (w) => w.code === "missing-polity",
      )
        ? "missing"
        : "selected";
    } catch (error) {
      if (!error.message.includes("polity")) throw error;
      outcome = "invalid";
    }
    // Only credit selection when the query identifies the intended feature.
    const selected = data.polities[t.year].filter(
      (f) => f.properties.Name === t.query || String(f.id) === t.query,
    );
    polities.push({
      ...t,
      listed,
      outcome,
      pass:
        outcome === "selected" &&
        selected.some((f) => f.properties.Name === t.target),
    });
  }
  return {
    cli: cli.place.historicalName,
    naming,
    ambiguity,
    provenance,
    unresolvedIds,
    abstention,
    recall: { places, polities },
  };
}
