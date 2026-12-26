# CartoEra v0.2 baseline scorecard

**All 56 Tier-1 regional year probes returned exact slices. Only 4 of 57 requested polity names matched.** An agent can often retrieve the right map year but still needs help selecting features and supplying historical detail.

| Pillar | Measured result |
|---|---|
| 1 · Prompt coverage | 0/80 fully ready, 63 partial, 17 gaps. Tier 1 had 37 partial and 1 gap. |
| 2 · Footprint and latency | 44.46 MB raw, 10.31 MB gzip. Median load 527 ms, SVG 151 ms, 2× PNG 1,761 ms. |
| 3 · Return quality | Period names 7/8, ambiguity 3/3, attributed records 82,692/82,692. |
| 4 · Confirmed-target recall | Places 21/23 (91.30%). Polity highlights 1/15 (6.67%). |
| 5 · Safety and layout | Abstention 12/13 (92.31%). Identical SVG hashes 6/6. No invalid tokens, hidden or clipped labels, or overlapping text pairs. |

## Prompt coverage

| Cohort | Full Core Ready | Partial (Needs AI Inject) | Data/Scale Gap |
|---|---:|---:|---:|
| All 80 | 0% | 63 (78.75%) | 17 (21.25%) |
| Tier-1 core 38 | 0% | 37 (97.37%) | 1 (2.63%) |
| English 40 | 0% | 31 (77.50%) | 9 (22.50%) |
| Chinese 40 | 0% | 32 (80.00%) | 8 (20.00%) |

This measures strict first-pass query readiness. **72 prompts require additional input under the rubric**, including routes, special styling and multi-year composition. For example, H006 finds the Roman Empire but still needs a monochrome treatment. The other eight each miss a requested name or unique in-region place. H020, the sole core gap, needs treaty geometry and has no query anchor. No agent attempted a finished map.

| Cohort | Exact regional years | Polity names | Unique places | Ambiguous | Missing |
|---|---:|---:|---:|---:|---:|
| All | 117/121 | 6/76 (7.89%) | 126/250 (50.40%) | 26 (10.40%) | 98 (39.20%) |
| Tier 1 | 56/56 | 4/57 (7.02%) | 57/88 (64.77%) | 6 (6.82%) | 25 (28.41%) |
| English | 53/54 | 6/23 (26.09%) | 57/100 (57%) | 22 (22%) | 21 (21%) |
| Chinese | 64/67 | 0/53 (0%) | 69/150 (46%) | 4 (2.67%) | 77 (51.33%) |

Across dated prompt probes, 96.69% were exact, 0% snapped, 0.83% empty (H042 at 3000 BCE) and 2.48% outside range. The pack deliberately contains every in-range target year. Out-of-range snaps are counted only as gaps. Any regional polygon qualifies, even if coverage is sparse. Places are queried per date and polities once per prompt across its slices. Thirteen unique place results fell outside their requested box. The two languages cover different subjects.

## Five bottlenecks

1. **Code recall — polity selection.** Only the formal Tang Dynasty control worked. Even uppercase and padded formal names failed. Add normalized, dated aliases with explicit ambiguity handling.
2. **Data — historical layers.** 27 prompts need routes, including 17 core prompts. Battle points cannot supply paths or force movements. Same-year regional event searches were empty for Haiti in 1802 and Korea in 1592–93.
3. **Data and localization — names.** Chinese probes missed 77 places and all 53 literal polity names. Audit aliases and translations before treating these as missing geography. The confirmed Istanbul record also failed the Tsargrad query.
4. **Code and record linkage — place identity.** Internal double spaces broke Stari Ras. Even standard spelling returned both the curated record and Pleiades 68277902 at nearly identical coordinates. Reconcile linked sites while preserving attribution.
5. **Data and scale — local detail.** Seven prompts require street-level data. Global borders cannot resolve the Soho pumps or Shanghai concessions. Eleven prompts were classified out of scope in advance.

## Every confirmed-target miss

| Year | Query | Present target |
|---|---|---|
| 1350 | `Stari  Ras` (two spaces) | Stari Ras |
| 1450 | Tsargrad | Istanbul |
| 750 | Tang, Chinese Tang dynasty name (U+5510 U+671D) | Tang Dynasty |
| 1683 | Ottoman | Ottoman Empire |
| 750 | Byzantium | Byzantine Empire |
| 1913 | Serbia, KINGDOM OF SERBIA | Kingdom of Serbia |
| 117 | Rome, ` roman empire ` (invalid whitespace) | Roman Empire |
| 1812 | France | First French Empire |
| 1450 | Ming | Ming Dynasty |
| 1683 | Qing | Qing Dynasty |
| 1942 | USSR | Union of Soviet Socialist Republics |
| 1812 | Russia | Russian Empire |
| 1227 | Mongolia | Mongol Empire |

All eight dated name boundary checks passed. The intentionally adversarial mix includes short forms that may need curation. The raw record check establishes target presence, without assuming an alias exists.

## Quality and layout

The CLI and MCP handler both returned Constantinople for Istanbul in 1450. Stari Ras was the only naming miss. Alexandria, Springfield and San Jose returned 5, 10 and 6 candidates without selecting a winner. All 11,357 polity-year records, 68,860 places and 2,475 events carried sources.

The sole abstention failure was **Atlantis**, a real town in South Africa (GeoNames 3370352). This is a test homonym, no evidence of fabrication. Excluding it leaves 12/12 passes, including strict rejection of −50000, 0 and 3000.

Six maps spanning 117–1913, three themes and four locale settings emitted 61 text elements. Resvg measured 0/280 intersecting within-map box pairs (0%). All six warned about omitted relief and the Roman map warned of low border coverage. Repeatability covers same-process SVG bytes only.

## Latency and reproduction

| Operation | P50 ms | P95 ms |
|---|---:|---:|
| JSON parse + provider construction | 527.43 | 746.78 |
| listPolities | 3.030 | 7.091 |
| resolvePlace | 0.023 | 0.305 |
| listEvents | 0.263 | 0.864 |
| renderMapSvg | 151.13 | 243.76 |
| resvg 2× PNG | 1760.75 | 2442.89 |

Nearest-rank percentiles over 24 samples per operation on Windows, Node 22.22.2, Intel i7-11800H. Fresh parses exclude disk and lazy indexing. Place queries use a warm index. PNG starts with an existing SVG. Timings are sensitive to system load.

Run **`pnpm eval`** after installing dependencies and building at revision `6a50f9e` with this harness. The 107-year global evaluation pack omits raster relief and coastal masking and simplifies polity polygons at 0.12°. See the [protocol](eval/README.md) and [machine results](results/v0.2-baseline.json) for inputs, hashes, raw samples and per-prompt evidence.
