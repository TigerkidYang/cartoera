import assert from "node:assert/strict";

function counts(rows, keys) {
  return Object.fromEntries(
    keys.map((key) => [key, rows.filter((v) => v === key).length]),
  );
}
function summarize(rows) {
  const places = rows.flatMap((r) => r.places.map((p) => p.status));
  const names = rows.flatMap((r) => r.polities);
  return {
    prompts: rows.length,
    years: counts(
      rows.flatMap((r) => r.slices.map((s) => s.status)),
      ["exact", "snapped", "missing", "outOfRange"],
    ),
    polities: { hits: names.filter((n) => n.hit).length, total: names.length },
    places: counts(places, ["exact", "ambiguous", "missing"]),
    readiness: counts(
      rows.map((r) => r.readiness),
      ["full", "partial", "gap"],
    ),
  };
}

export async function coverage(db, targets, prompts) {
  assert.equal(targets.length, 80);
  assert.equal(prompts.length, 80);
  const rows = [];
  for (const [i, t] of targets.entries()) {
    assert.equal(t.id, "H" + String(i + 1).padStart(3, "0"));
    const { language } = prompts.find((p) => p.id === t.id);
    assert(["en", "zh"].includes(language));
    const slices = [],
      places = [],
      polities = [],
      events = [];
    const bbox = t.regionBbox;
    const [west, south, east, north] = bbox;
    const names = new Set();
    for (const year of t.years ?? [undefined]) {
      if (year !== undefined) {
        const r = await db.listPolities(year, bbox);
        const outside = year < -3400 || year > 2024;
        const status = outside
          ? "outOfRange"
          : !r.polities.length
            ? "missing"
            : r.snapped
              ? "snapped"
              : "exact";
        slices.push({
          year,
          status,
          resolved: r.resolvedYear,
          count: r.polities.length,
        });
        if (!outside) for (const p of r.polities) names.add(p.name);
        if (t.needs.includes("battles")) {
          const result = await db.listEvents(year, bbox, 0);
          events.push({ year, names: result.events.map((e) => e.name) });
        }
      }
      for (const name of t.places) {
        const { found, place, candidates } = await db.resolvePlace(name, year);
        const [x, y] = place?.coords ?? [];
        places.push({
          year,
          name,
          status: found
            ? "exact"
            : candidates?.length
              ? "ambiguous"
              : "missing",
          id: place?.id,
          candidates: candidates?.length,
          outside: found && (x < west || x > east || y < south || y > north),
        });
      }
    }
    for (const name of t.polities)
      polities.push({ name, hit: names.has(name) });
    const inject = t.needs.filter(
      (n) => !["borders", "places", "rivers"].includes(n),
    );
    const borders = t.needs.includes("borders");
    const hits = places.filter((p) => p.status === "exact" && !p.outside);
    const useful =
      hits.length ||
      places.some((p) => p.status === "ambiguous") ||
      (borders && names.size) ||
      events.some((e) => e.names.length);
    const full =
      !inject.length &&
      hits.length === places.length &&
      polities.every((p) => p.hit) &&
      (!borders || slices.every((s) => s.status === "exact"));
    const gap =
      t.scope === "out_of_scope" ||
      !useful ||
      slices.some((s) => s.status === "outOfRange");
    rows.push({
      id: t.id,
      language,
      scope: t.scope,
      slices,
      places,
      polities,
      events,
      inject,
      readiness: gap ? "gap" : full ? "full" : "partial",
    });
  }
  return {
    all: summarize(rows),
    core: summarize(rows.filter((r) => r.scope === "core")),
    en: summarize(rows.filter((r) => r.language === "en")),
    zh: summarize(rows.filter((r) => r.language === "zh")),
    rows,
  };
}
