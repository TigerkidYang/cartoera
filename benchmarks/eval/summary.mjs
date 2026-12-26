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
  const sources = Object.values(quality.provenance);
  const warnings = layout.flatMap((m) => m.warnings);
  return {
    groups,
    naming: score(quality.naming),
    ambiguity: score(quality.ambiguity),
    provenance: rate(
      sources.reduce((n, s) => n + s.total - s.missing, 0),
      sources.reduce((n, s) => n + s.total, 0),
    ),
    abstention: score(quality.abstention),
    placeRecall: score(quality.recall.places),
    polityRecall: score(quality.recall.polities),
    deterministic: rate(
      layout.filter((m) => m.identical).length,
      layout.length,
    ),
    invalidTokens: layout.flatMap((m) => m.invalid).length,
    hidden: warnings.filter((w) => w.code === "hidden-label").length,
    clipped: warnings.filter((w) => w.code === "clipped-label").length,
    overlap: rate(
      layout.flatMap((m) => m.pairs).length,
      layout.reduce(
        (n, { boxes: b }) => n + (b.length * (b.length - 1)) / 2,
        0,
      ),
    ),
  };
}
