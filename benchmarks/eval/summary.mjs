const rate = (hits, total) => ({
  hits,
  total,
  percent: total ? Number(((100 * hits) / total).toFixed(2)) : null,
});
const score = (rows) => rate(rows.filter((r) => r.pass).length, rows.length);
function distribution(counts) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(counts).map(([k, n]) => [k, rate(n, total)]),
  );
}
export function summarize({ coverage, quality, layout }) {
  const groups = {};
  for (const key of ["all", "core", "en", "zh"]) {
    const g = coverage[key];
    groups[key] = {
      years: distribution(g.years),
      places: distribution(g.places),
      readiness: distribution(g.readiness),
      polities: rate(g.polities.hits, g.polities.total),
    };
  }
  function recallReport(entities) {
    const rows = entities.flatMap((t) => t.rows);
    const eligible = (r) => r.eligible && !r.invalid;
    const mean = (values) =>
      values.length
        ? Number(
            ((100 * values.reduce((a, b) => a + b, 0)) / values.length).toFixed(
              2,
            ),
          )
        : null;
    function macro(group) {
      const ratios = Object.values(Object.groupBy(group, (r) => r.target)).map(
        (g) => g.filter((r) => r.pass).length / g.length,
      );
      return mean(ratios);
    }
    const tagged = entities.flatMap((t) =>
      t.rows
        .filter(eligible)
        .map((r) => ({ ...r, target: t.target, region: t.region })),
    );
    const by = (k) =>
      Object.fromEntries(
        Object.entries(Object.groupBy(tagged, (r) => r[k])).map(
          ([key, group]) => [key, macro(group)],
        ),
      );
    const scripts = by("script"),
      regions = by("region");
    return {
      targetCoverage: rate(
        entities.filter((t) => t.available).length,
        entities.length,
      ),
      retrieval: score(rows.filter(eligible)),
      unique: score(rows.filter((r) => eligible(r) && !r.expected)),
      homonyms: score(rows.filter((r) => eligible(r) && r.expected)),
      entityMacro: macro(tagged),
      scripts,
      regions,
      scriptMacro: mean(Object.values(scripts).map((x) => x / 100)),
      regionMacro: mean(Object.values(regions).map((x) => x / 100)),
      aliases: score(
        rows.filter((r) => r.alias).map((r) => ({ pass: r.present })),
      ),
      absentAliasSuccess: score(rows.filter((r) => r.alias && !r.present)),
      invalid: rows.filter((r) => r.invalid).length,
      ambiguous: rows.filter((r) => r.candidates?.length).length,
      endToEnd: score(rows.filter((r) => !r.invalid)),
    };
  }
  const total = (f) => layout.reduce((a, m) => a + f(m), 0);
  const text = total((m) => (m.boxes.length * (m.boxes.length - 1)) / 2),
    symbol = total((m) => m.boxes.length * m.symbols.length);
  const tt = total((m) => m.pairs.length),
    ts = total((m) => m.symbolPairs.length);
  const breakdown = layout
    .map((m, index) => ({
      index,
      title: m.spec.title,
      retention: rate(m.visible, m.requested),
      textPairs: m.pairs.length,
      symbolPairs: m.symbolPairs.length,
      clipped: m.boxes.filter((b) => b.clipped).length,
      missingGlyphs: m.boxes.filter((b) => b.glyphs.length).length,
      lineOverlap: m.boxes.filter((b) => b.lineOverlap).length,
      omissions: Object.fromEntries(
        Object.entries(Object.groupBy(m.omissions, (x) => x.reason)).map(
          ([k, a]) => [k, a.length],
        ),
      ),
    }))
    .sort((a, b) => a.retention.percent - b.retention.percent);
  return {
    groups,
    curated: score(quality.naming.filter((t) => t.origin === "curated")),
    independent: score(
      quality.naming.filter((t) => t.origin === "independent"),
    ),
    byName: score(
      quality.naming
        .filter((t) => t.origin === "independent")
        .map((t) => ({ pass: t.identity && t.accepted.includes(t.actual) })),
    ),
    byId: score(
      quality.naming
        .filter((t) => t.origin === "independent")
        .map((t) => t.control),
    ),
    classicalAttestation: score(
      quality.naming
        .filter((t) => t.kind === "classical")
        .map((t) => ({
          pass:
            t.identity &&
            t.control.identity &&
            t.attested &&
            t.control.attested,
        })),
    ),
    independentIdentity: score(
      quality.naming
        .filter((t) => t.origin === "independent")
        .map((t) => ({ pass: t.identity && t.control.identity })),
    ),
    fallback: score(
      quality.naming
        .filter((t) => t.origin === "independent" && t.fallback)
        .map((t) => ({ pass: t.fallbackMatches })),
    ),
    locale: score(quality.naming.filter((t) => t.locale !== "en")),
    identity: score(
      quality.naming.map((t) => ({ pass: t.identity && t.control.identity })),
    ),
    ambiguity: score(quality.ambiguity),
    provenance: quality.provenance.stats,
    fiction: score(quality.fiction),
    invalid: score(quality.invalid),
    strict: score(quality.strict),
    places: recallReport(quality.recall.places),
    polities: recallReport(quality.recall.polities),
    deterministic: rate(
      total((m) => +m.identical),
      layout.length,
    ),
    raster: rate(
      total((m) => +m.rasterIdentical),
      layout.length,
    ),
    textOverlap: rate(tt, text),
    symbolOverlap: rate(ts, symbol),
    overlap: rate(tt + ts, text + symbol),
    retention: rate(
      total((m) => m.visible),
      total((m) => m.requested),
    ),
    breakdown,
  };
}
