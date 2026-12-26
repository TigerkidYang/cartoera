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
  const regions = [..."EASTMCFWO"];
  const grid = (field, keys) =>
    Object.fromEntries(
      keys.map((k) => [
        k,
        regions.map(
          (region) =>
            rows.filter((r) => r.region === region && r[field] === k).length,
        ),
      ]),
    );
  const rows = [],
    unique = new Set();
  assert.equal(targets.length, 120);
  assert.equal(prompts.length, 120);
  for (const [i, t] of targets.entries()) {
    const { id, language, prompt } = prompts[i];
    assert.equal(id, "B" + String(i + 1).padStart(3, "0"));
    assert.equal(t.id, id);
    assert.equal(language, /\p{Script=Han}/u.test(prompt) ? "zh" : "en");
    unique.add(
      prompt
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, ""),
    );
    assert(
      t.years.length && t.years.every((y) => Number.isInteger(y) && y !== 0),
    );
    assert(
      t.regionBbox.length === 4 &&
        t.regionBbox.every(
          (x, i) => Number.isFinite(x) && Math.abs(x) <= (i % 2 ? 90 : 180),
        ),
    );
    assert(
      t.regionBbox[0] < t.regionBbox[2] && t.regionBbox[1] < t.regionBbox[3],
    );
    for (const a of [t.places, t.polities, t.needs])
      assert(
        Array.isArray(a) && a.every((v) => typeof v === "string" && v.trim()),
      );
    assert(t.needs.length && t.rubric);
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
    const borders =
      t.needs.includes("borders") ||
      t.polities.length > 0 ||
      t.needs.includes("blank borders");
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
      south < -60 ||
      north > 75 ||
      t.scope === "out_of_scope" ||
      !useful ||
      slices.some((s) => s.status === "outOfRange");
    rows.push({
      id: t.id,
      region: t.region,
      era: t.era,
      scenario: t.scenario,
      outsidePack: south < -60 || north > 75,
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
  assert.equal(unique.size, 120);
  const tabs = {
    regions,
    language: grid("language", ["en", "zh"]),
    scope: grid("scope", ["core", "stretch", "out_of_scope"]),
    era: grid("era", [..."hbamentX"]),
    scenario: grid("scenario", [..."PRWDGQV"]),
  };
  const expected = [
    [8, 8, 6, 5, 7, 5, 7, 8, 6],
    [8, 8, 6, 5, 7, 5, 7, 8, 6],
    ...[
      "784456452",
      "777483998",
      "211211122",
      "000100011",
      "222022211",
      "222121221",
      "452232222",
      "322221232",
      "222122241",
      "322231223",
      "010101211",
      "442233232",
      "124211333",
      "342232231",
      "212121223",
      "321222222",
      "110000110",
      "221131221",
    ].map((s) => [...s].map(Number)),
  ];
  assert.deepEqual(
    [tabs.language, tabs.scope, tabs.era, tabs.scenario].flatMap(Object.values),
    expected,
  );
  assert.deepEqual(
    ["core", "stretch", "out_of_scope"].map((scope) =>
      ["en", "zh"].map(
        (language) =>
          rows.filter((r) => r.scope === scope && r.language === language)
            .length,
      ),
    ),
    [
      [23, 22],
      [30, 32],
      [7, 6],
    ],
  );
  const cramerV = Math.sqrt(
    tabs.language.en.reduce(
      (sum, a, i) =>
        sum + (a - tabs.language.zh[i]) ** 2 / (a + tabs.language.zh[i]),
      0,
    ) / 120,
  );
  return {
    tabs,
    cramerV,
    all: summarize(rows),
    core: summarize(rows.filter((r) => r.scope === "core")),
    stretch: summarize(rows.filter((r) => r.scope === "stretch")),
    out_of_scope: summarize(rows.filter((r) => r.scope === "out_of_scope")),
    en: summarize(rows.filter((r) => r.language === "en")),
    zh: summarize(rows.filter((r) => r.language === "zh")),
    rows,
  };
}
