# CartoEra v0.3 optimized baseline

B120 · 26 December 2026 · [Scorecard](results/v0.3-optimized.json) · [Pack and font hashes](results/v0.3-freeze.json) · [v0.2 report](BASELINE_v0.2.md) · [Audit](AUDIT_V2.md)

## Measurement

The 120 prompts, scored fixtures, layout suite, scoring code, geometry profile and 143 years are unchanged. This compares two product configurations. The rebuilt pack contains 68,016 places and the Windows font set adds Segoe UI, Arial and Nirmala UI. All raw files used in v0.2 have identical hashes. The additional source is [GeoNames (CC BY 4.0)](https://download.geonames.org/export/dump/alternateNamesV2.zip). See [pack construction](../data/README.md) for filtering and linkage rules.

## Results

| Measure | v0.2 | v0.3 |
|---|---:|---:|
| Readiness · full / partial / gap | 5/86/29 | 5/87/28 |
| Place anchors · unique / ambiguous / missed | 159/33/41 | 165/27/41 |
| Independent names · both paths | 0/15 | 10/15 |
| Curated naming | 24/25 | 25/25 |
| Requested locale | 1/6 | 5/6 |
| Ambiguity | 6/6 | 6/6 |
| Place retrieval | 76/85 (89.41%) | 85/85 (100%) |
| All place probes | 76/88 | 86/88 |
| Polity retrieval | 16/32 (50%) | 48/48 (100%) |
| Polity aliases · geometry recovered | 0/32 | 32/32 |
| All valid polity probes | 16/64 | 80/80 |
| Fiction, invalid years, strict dates | 14/14, 3/3, 3/3 | 14/14, 3/3, 3/3 |
| Priority labels retained | 154/517 (29.79%) | 497/517 (96.13%) |
| Text pair intersections | 0/1246 | 0/14144 |
| Text and symbol intersections | 0/6007 | 0/28337 |
| Possible intersections within labels | 17 | 0 |
| Text elements with missing glyphs | 1 | 0 |
| Shared legends | 0/2 | 2/2 |
| Identical SVG, identical raster | 23/23, 23/23 | 23/23, 23/23 |
| Pacific separation as share of width | 86.60% | 2.63% |
| PNG 2× median, p95 in ms | 1069.5, 1312.6 | 1024.4, 1246.6 |

### Visual review

| Dense panel | 20 pins | 50 pins | 100 pins |
|---|---:|---:|---:|
| Chinese | 20 | 50 | 100 |
| Bilingual | 20 | 50 | 84 |

The clustered maps use smaller type and longer leaders. At 100 pins the lines can cross and individual pin associations are hard to trace. The layout metric measures bounding boxes and does not grade leader crossings. The corridor map still has little room for its longest label.

An initial run retained 506/517 labels but flagged 234 possible within-label intersections. Place retrieval was 81/85. The final run follows increased bilingual line spacing and preservation of historical homonyms outside their display windows. Both runs used identical inputs. The scorecard reports the final build.

## Interpreting the scores

- Prompt readiness checks literal polity names and unique anchors. It does not measure an agent’s answers.
- The polity inventory in the scorer counts canonical names and feature IDs only. It reports 0/32 stored aliases for both versions. The alias query score measures actual rendered geometry against the independent reference. The 16 padded queries now pass schema validation and enter the denominator.
- The attribution checker expects combined Pleiades attribution only for explicit links in the curated file. It flags 1,113 place records with additional Pleiades credit, including Stari Ras. These failures remain in the scorecard. The independent upstream coordinate checks passed. A separate check resolved all 1,148 unique linked IDs to their stored parents and verified parent keys for 48,340 Pleiades name entries. Neither check establishes historical continuity or validates every automatic match.
- Year ranges can be broad, especially in the Pleiades dumps. Undated name variants remain searchable without establishing dates. The pack stops at 60°S and 75°N and omits shaded relief. Projection fixes cannot supply missing polar geography.

## Reproduction

Use the [protocol](eval/README.md) with the raw hashes from the scorecard. Run the production builder via `python benchmarks/eval/build.py` with the ordered years in `inputs.years` as separate arguments. The original evaluator hardcodes v0.2 paths. In a clean worktree, back up `benchmarks/eval/freeze.json` and `benchmarks/results/v0.2-baseline.json`. Temporarily copy `results/v0.3-freeze.json` over the original freeze, run `pnpm eval`, save the emitted scorecard as `results/v0.3-optimized.json` and restore both backups. Keep both hash assertions enabled. Compare timing distributions on the same host.
