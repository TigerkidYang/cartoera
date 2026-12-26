# CartoEra v0.3 independent overfitting audit

26 December 2026 · `75789d8..06b9be9` · [Published baseline](BASELINE_v0.3.md)

## Executive Overfitting Verdict Table

| Claimed Jump | Benchmark Score | Held-Out / Forensic Result | Verdict (GENUINE / PARTIAL OVERFIT / SEVERE OVERFIT) | Root Cause |
|---|---|---|---|---|
| Place recall | 76/85 → 85/85 | 15/15 unseen modern cities resolved uniquely in 200 CE vs 7/15 with old data and new code | GENUINE | General normalization and linked-site ranking. Limited evidence for other regions and homonyms |
| Polity retrieval | 16/32 → 48/48 | 48/48 canonical variants even without alias data. Only 16 distinct targets | GENUINE | Case folding plus schema trimming. Previously invalid padding now enters denominator |
| Polity aliases | 0/32 → 32/32 | **5/20 (25%), down 75 percentage points** | SEVERE OVERFIT | Every scored pair is in a small literal dictionary. No recovery beyond stored variants on this probe |
| Independent naming | 0/15 → 10/15 | **6/15 exact (40%), down 26.7 points**. 13/15 have dated source support for the output | PARTIAL OVERFIT | Links transfer well. Ranking often chooses a different form. Different acceptance sets limit comparison |
| Priority retention | 154/517 → 497/517 | 662 Chinese and 518 bilingual crossing pairs at 100 pins. Smallest line 10.4 px | PARTIAL OVERFIT | Box metric rewards remote callouts with no crossing cost |
| Pacific separation | 86.60% → 2.63% | New Pacific pair 25.8 px apart, simultaneous Greenwich pair 1,133.3 px apart | PARTIAL OVERFIT | Fixed seam relocation on any world-spanning view with a crossing arrow |
| Polar fit | Projection change | Two new high-latitude extents render finite SVG | GENUINE | Latitude-aware projection. Geography still clipped |
| Shared legend | 0/2 → 2/2 | One two-entry legend across three new panels | GENUINE | Union by name and color, with placement restrictions |
| Missing glyphs | 1 → 0 | Three additional Arabic names covered by Windows font stack | GENUINE | Broader fallback, platform dependent |
| Attribution integrity | 1,113 flagged | All 1,113 retain identity and add linked Pleiades credit | GENUINE | Stale exact-source oracle. Link accuracy remains unproven |

**Reject the 100% alias result as a coverage estimate.** Keep the rendering and data improvements, with explicit limits on readability and historical precision. The diff changes no evaluator or fixture. I found no runtime benchmark-file lookup or branch keyed to a fixture title. The evidence establishes selection bias and metric blind spots, not intent. These are small, purposive holdouts supplied with the audit request, not a random sample or proof of training isolation.

## Reproduction and controls

I inspected the production diff and added tests, then transpiled the checked-out core TypeScript in memory with Node 22.22.2. I used the parent source for layout controls. No generated artifacts were substituted for source.

- The requested `data/cache/eval-v02/pack.json` matches [the old freeze](eval/freeze.json), SHA-256 `2d53e3602e2b20aaf534e14024bbdee22ba6db6d02b80a4ce39958e1b4170732`. It has 69,147 places, 143 slices and **no polityAliases**. With v0.3 code it scores 0/32 and 0/20 aliases, and 0/15 requested historical names. Eight city queries tie. All intended records exist.
- To isolate the released configuration I ran the production gazetteer on those bounds and years with the local raw dumps and [GeoNames alternateNamesV2](https://download.geonames.org/export/dump/alternateNamesV2.zip) matching the [scorecard](results/v0.3-optimized.json) SHA-256. I retained frozen geometry and events, inserted the committed aliases before events and serialized compact UTF-8 JSON in memory. The 68,016-place result **exactly matches** [the v0.3 freeze](results/v0.3-freeze.json), SHA-256 `8bf6c7ef0f812c419a5b587f2e021abd87855d84dd4949d5c879d638cad8cef9`. Results below use this version for retrieval and attribution. Layout comparisons hold the requested old pack constant.
- The scorecard provides the published denominators. I ran targeted probes, not a new complete evaluation. In particular, the 85 eligible place variants exclude three of 88 probes, with 86/88 passing overall. Retrieval can include ambiguous candidates. The city test below requires unique identity.

## Polity coverage

I compared all 43 [dictionary](../data/curated/polity-aliases.json) keys and all 141 alias occurrences against all 16 [polity cases](eval/recall_cases.json), case-sensitive, without normalization.

- **16/43 keys (37.21%)** literally equal a canonical test query (`target`). **0/43 (0%)** equal a short or local query. The JSON keys are canonical names. The tested aliases live in the arrays.
- **32/123 distinct values (26.02%)** equal tested aliases, or **39/141 occurrences (27.66%)** counting repeats across regimes. 21/43 rows contain at least one such value. Conversely **16/16 target rows contain both expected aliases**, exactly 32/32. This directional asymmetry matters more than the key percentage.
- Six keys never occur as canonical names in any slice — Song Dynasty, Northern Song Dynasty, Southern Song Dynasty, United Kingdom of Great Britain and Ireland, Austro-Hungarian Empire and Safavid Empire. For example, this pack uses Austria-Hungary and Safavid Dynasty. Adding translations to an unreachable key buys zero coverage.

I called `polityFeatures`, the renderer's matching path, checking the returned geometry's canonical name. Every target below has at least one polygon in the exact year. No probe string occurs as a literal query in the recall file. Portugal replaces Mughal, which is explicitly scored. Adding only the JSON table to the original pack reproduces both 32/32 and 5/20. The bare pack also passes all 48 target, uppercase and padded lowercase variants at the matching layer.

| Query | Year | Verified slice name | Hit |
|---|---:|---|---|
| 汉朝 | 100 | Han Dynasty | Yes |
| 北宋 | 1050 | Northern Song | Yes |
| 清帝国 | 1850 | Qing Dynasty | No |
| 奥匈 | 1913 | Austria-Hungary | No |
| 沙俄 | 1913 | Russian Empire | Yes |
| 波斯 | 1650 | Safavid Dynasty | No |
| Prussia | 1750 | Kingdom of Prussia | Yes |
| Spain | 1650 | Kingdom of Spain | No |
| Venice | 1650 | Republic of Venice | No |
| Portugal | 1750 | Kingdom of Portugal | No |
| Inca | 1500 | Inca Empire | No |
| Aztec | 1500 | Aztec Triple Alliance | No |
| Safavid | 1650 | Safavid Dynasty | No |
| Mamluk | 1450 | Mamluk Sultanate | No |
| Sweden | 1750 | Kingdom of Sweden | No |
| Poland | 1400 | Kingdom of Poland | No |
| Austria | 1850 | Austrian Empire | No |
| Japan | 1913 | Empire of Japan | Yes |
| Abbasid | 800 | Abbasid Caliphate | No |
| Egypt | 1935 | Kingdom of Egypt | No |

Chinese 3/6, English 2/14. Two queries reuse scored entities with new wording. Removing Qing and Russia leaves 4/18. Persia and Safavid refer to the same slice entity, so these are query counts. The resolver prefers exact names over aliases and refuses ambiguous paint. Those safeguards are valuable.

## Historical naming

[Builder](../data/scripts/build-pack.py) and [resolver](../packages/core/src/data.ts) implement general rules. GeoNames keeps historic or date-bearing aliases across languages plus selected Chinese, English, Arabic and Russian variants, excluding codes and links. Parseable bounds yield period entries. Undated historical variants do not establish a precise date. A separate 5 km normalized English-name match can merge a curated point into a unique city.

Explicit Pleiades links win. Otherwise the site must intersect the selected time range and bounds, be a settlement and lack the archaeological-site tag. A normalized title must match a city name or alternate within 5 km, or parsed geographic context within 8 km. The union must identify exactly one city. Attested and transliterated forms inherit source intervals. No city-specific exception was evident. A dated link can break a modern homonym tie. Preferred and period entries, Latin preference, primary-name handling, later starts and shorter strings influence display. These are imperfect proxies for the conventional name in a specific language and year.

I excluded [quality cases](eval/quality_cases.json) and [curated entities](../data/curated/historical-names.json). For each modern query I checked the intended GeoNames city and `resolvePlace(query, 200).place.historicalName`, then repeated by ID. Both paths agreed throughout on v0.3. The exact test accepts only the supplied target. A dash means no historical name.

| Query | GeoNames ID | Requested | Returned | Exact |
|---|---:|---|---|---|
| Izmir | 311046 | Smyrna | Zmyrna | No |
| York | 2633352 | Eboracum | Eboracum | Yes |
| Trier | 2821164 | Augusta Treverorum | Col. Augusta Treverorum | No |
| Milan | 3173435 | Mediolanum | Mediolanum | Yes |
| Beirut | 276781 | Berytus | Berytus | Yes |
| Plovdiv | 728193 | Philippopolis | Trimontium | No |
| Marseille | 2995469 | Massalia | — | No |
| Lyon | 2996944 | Lugdunum | Lugdunum | Yes |
| Cologne | 2886242 | Colonia Agrippinensis | Ara Ubiorum | No |
| Naples | 3172394 | Neapolis | Parthenope | No |
| Cadiz | 2520600 | Gades | Urbs Iulia Gaditana | No |
| Bursa | 750269 | Prusa | Prusa | Yes |
| Antalya | 323777 | Attaleia | Attalea | No |
| Ljubljana | 3196359 | Emona | Emona | Yes |
| Regensburg | 2849483 | Castra Regina | — | No |

**6/15 exact vs 10/15 published.** Seven more outputs have a matching Pleiades name entry spanning 200 CE, giving 13/15 (86.7%) source-backed forms. This includes spelling differences, an expanded title and competing names. The source-backed rate is not a correctness score. For example, Parthenope spans 750 BCE to 640 CE in the record. Neither that interval nor proximity proves preferred usage in 200 CE. The benchmark permits accepted lists and mixes tasks including locales. Its 26.7-point advantage cannot be attributed solely to overfitting.

## Dense layout and sparse controls

I rendered the six original [cluster generators](eval/layout.mjs) at 1200 × 800. Font statistics use one sample per visible pin line, including secondary tspans and excluding chrome. Each retained pin here has one leader. I parsed the emitted 0.8-width, 0.55-opacity straight paths, tested every unordered pair for strict opposite orientations on both segments, excluding endpoint contacts and collinear overlap, and measured Euclidean endpoint distance. Counts are crossing pairs, not distinct intersection coordinates.

| Locale | Pins | Retained | Min / median px | Primary / secondary px | Crossing pairs | Longest px |
|---|---:|---:|---|---|---:|---:|
| Chinese | 20 | 20 | 15 / 15 | 15 / — | 19 | 103.2 |
| Chinese | 50 | 50 | 15 / 15 | 15 / — | 148 | 192.3 |
| Chinese | 100 | 100 | 13 / 13 | 13 / — | 662 | 306.9 |
| Bilingual | 20 | 20 | 12 / 13.5 | 15 / 12 | 32 | 192.3 |
| Bilingual | 50 | 50 | 12 / 13.5 | 15 / 12 | 158 | 332.3 |
| Bilingual | 100 | 84 | 10.4 / 11.7 | 13 / 10.4 | 518 | 434.2 |

The parent retained 8/10/13 Chinese and 6/7/8 bilingual labels across increasing sizes, at 18 px primary and 14.4 px secondary. [Atlas](../packages/core/src/atlas.ts) switches at 20 pins regardless of spatial density and shrinks again above 50. It adds 24 directions, sorts outward and tries [34 gaps](../packages/core/src/labels.ts) from 10 to 307 px. Diagonals can exceed that distance. Box exclusion and 1.4× leading help text separation. Leaders themselves have no crossing penalty. At half width the smallest line is 5.2 px. At native size the strongest demonstrated failure is tracing associations, not universal illegibility. The six clusters are a subset of the 517-label aggregate.

I rendered and inspected all four [English showcase](../examples/showcase-en/) previews. Zero dense leaders on either revision. Parent → current SVG text counts were Napoleon 18 → 18, primitives 24 → 24, Serbia 13 → 15 (shared legend), Tang 12 → 12. Warning counts stayed 0/0/3/1. No obvious new clutter. Serbia still snaps two years and lacks the requested Yugoslav highlight in one panel. Tang lacks relief. Sparse rendering is not pixel-identical by contract.

## Projection, legend, fonts and provenance

- **Dateline.** Wrapped extents unwrap east by 360°, and provider queries split across the seam. A new [162, −23, −158, 12] extent rendered finite SVG. For a 360° bbox, any arrow step over 180° switches the entire view to [0, 360]. With [−180, −30, 180, 50], pins at 177° and −175° (10° N) were 1,136.8 px apart without arrows and 25.8 px with both routes drawn. Pins at −3° and 4° (15° N) went from 22.5 to 1,133.3 px. The heuristic moves the discontinuity. It ignores pins alone.
- **Polar.** [Geography](../packages/core/src/geography.ts) uses rotated Natural Earth for wide views centered below 60° absolute latitude and azimuthal equal area at high latitudes. [−175, 68, 175, 89] and [−170, −89, 170, −66] rendered without NaN or Infinity. The pack ends at 60° S and 75° N. Finite output cannot certify polar content.
- **Legend.** [Chrome](../packages/core/src/chrome.ts) emitted one outside-bottom legend with Spain and Venice for 1600/1650/1750. It deduplicates name/color pairs across panels, renders through panel zero and overrides placement. Same name in different colors can repeat.
- **Arabic.** [CLI](../packages/cli/src/runtime.ts) adds Segoe UI, Arial and Nirmala UI candidates and the SVG stack expands. FontTools cmap checks on Windows for بغداد, دمشق and الإسكندرية failed with the three old files and passed after Segoe UI. No literal label substitution. This does not verify shaping, bidi ordering or non-Windows installations.
- **Attribution.** I replayed the [place oracle](eval/quality.mjs) by ID across 68,016 records. All 1,113 discrepancies preserved identity, had classical sites and added precisely Pleiades (CC BY 3.0) to expected credit. The split was 1,110 GeoNames, two GeoNames plus CartoEra and one CartoEra-only base (Stari Ras). The oracle anticipates combined credit only for curated links. **This is an obsolete provenance expectation, not missing credit or mere punctuation.** The pack contains 1,148 links on 1,128 parents. The extra credit is warranted by imported data even if a particular geographic join later proves wrong.

## Prioritized actions

1. **P0 — Freeze blind entity and language splits before tuning.** Hold out entire polity families and cities. Report canonical, alias, unique, ambiguous and incorrect-geometry rates separately. Keep these published probes out of future blind scores.
2. **P0 — Validate keys against every slice.** Build provenance-backed aliases across the inventory, with date and ambiguity checks. Reject unreachable keys in data QA. Avoid patching only the 15 misses.
3. **P0 — Gate retention on readability.** Track crossing pairs per leader, length percentiles, minimum line size at delivery scale and human pin tracing. Test 19/20 and 50/51 transitions with dispersed and clustered points. Optimize crossings and permit omission.
4. **P1 — Separate identity, attestation and preferred display.** Pre-register multilingual acceptable sets, inspect automatic joins against independent evidence and test dates outside source windows. Validate structured credits against actual linked IDs while keeping missing-credit failures strict.
5. **P1 — Test mixed routes, polar data availability, legend overflow and cross-platform Arabic rendering.** Choose seams from all visible geometry and measure the worst route, including pin-only cases.

