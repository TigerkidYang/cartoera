# CartoEra v0.4 evaluation

26 December 2026 · [Scorecard](results/v0.4-deoverfit.json) · [Audit](OVERFITTING_AUDIT_v0.3.md) · [Frozen inputs](eval/freeze.json)

| Measure | v0.3 | v0.4 |
|---|---:|---:|
| Original audit, unique correct geometry | 5/20 (25%) | 17/20 (85%) |
| Additional English and Chinese queries | Unmeasured | 16/20 (80%) |
| Original recall aliases, correct paint | 32/32 | 25/32 |
| Chinese 100-pin crossing pairs | 662 | 0 |
| Bilingual 100-pin crossing pairs | 518 | 0 |
| Priority labels retained | 497/517 | 147/517 |
| Attribution mismatches | 1,113 | 0 |

## Polity resolution

The offline builder requested nine languages for 1,537 distinct Cliopatria QIDs. Wikidata (CC0) labels and aliases cover 1,382 canonical names across 143 slices, including year-specific entries. The curated table is empty. Exact canonical matches win. Multiple active matches with equal standing yield no paint. The legacy scorecard field `summary.polities.aliases` measures literal presence in polygon names and IDs only. The comparison above counts successful geometry checks in `quality.recall.polities[].rows` with `alias` set.

The [probe runner](eval/holdouts.mjs) checks target existence in the exact slice and calls the renderer's polityFeatures path. A miss, a tie or a different polygon name scores zero. The additional queries are absent as literal strings from both the audit and recall fixture. Carthage is a canonical control. The remaining 19 queries differ from the canonical name. These are purposive probes, including suggestions from the request. They do not establish random-sample performance or training isolation.

An initial pass scored 16/20 and 15/20. Inspection revealed that Cliopatria RELATION rows can carry one member's QID. The builder now restricts alias attachment to POLITY rows across the archive. This removed false alliance ties for Han and Gupta. Both sets were rerun with the same queries. The final figures therefore include a correction informed by inspection of the probes.

### Original audit

| Query | Year | Target | Result |
|---|---:|---|---|
| 汉朝 | 100 | Han Dynasty | Hit |
| 北宋 | 1050 | Northern Song | Missing |
| 清帝国 | 1850 | Qing Dynasty | Hit |
| 奥匈 | 1913 | Austria-Hungary | Hit |
| 沙俄 | 1913 | Russian Empire | Hit |
| 波斯 | 1650 | Safavid Dynasty | Missing |
| Prussia | 1750 | Kingdom of Prussia | Hit |
| Spain | 1650 | Kingdom of Spain | Hit |
| Venice | 1650 | Republic of Venice | Hit |
| Portugal | 1750 | Kingdom of Portugal | Hit |
| Inca | 1500 | Inca Empire | Hit |
| Aztec | 1500 | Aztec Triple Alliance | Hit |
| Safavid | 1650 | Safavid Dynasty | Hit |
| Mamluk | 1450 | Mamluk Sultanate | Hit |
| Sweden | 1750 | Kingdom of Sweden | Hit |
| Poland | 1400 | Kingdom of Poland | Ambiguous — (Kingdom of Poland), Kingdom of Poland |
| Austria | 1850 | Austrian Empire | Hit |
| Japan | 1913 | Empire of Japan | Hit |
| Abbasid | 800 | Abbasid Caliphate | Hit |
| Egypt | 1935 | Kingdom of Egypt | Hit |

### Additional queries

| Query | Year | Target | Result |
|---|---:|---|---|
| 秦朝 | -218 | Qin Dynasty | Hit |
| 元朝 | 1300 | Yuan Dynasty | Hit |
| 波兰立陶宛 | 1650 | Polish-Lithuanian Commonwealth | Missing |
| 神圣罗马帝国 | 1050 | Holy Roman Empire | Ambiguous — (Holy Roman Empire), Holy Roman Empire |
| 德意志帝国 | 1913 | German Empire | Hit |
| 大英帝国 | 1900 | British Empire | Ambiguous — (British Empire), British Colonial Empire, British Empire |
| 高棉帝国 | 1200 | Khmer Empire | Hit |
| 笈多王朝 | 400 | Gupta Empire | Hit |
| 孔雀王朝 | -250 | Maurya Empire | Hit |
| 匈牙利王国 | 1400 | Kingdom of Hungary | Hit |
| Carthage | -218 | Carthage | Hit |
| Parthia | 100 | Parthian Empire | Missing |
| Sasanian | 400 | Sasanian Empire | Hit |
| Umayyad | 700 | Umayyad Caliphate | Hit |
| Timurid | 1400 | Timurid Empire | Hit |
| Chola | 1050 | Chola Empire | Hit |
| Vijayanagara | 1450 | Vijayanagara Empire | Hit |
| Mali | 1325 | Mali Empire | Hit |
| Songhai | 1500 | Songhai Empire | Hit |
| Ayutthaya | 1600 | Ayutthaya Kingdom | Hit |

## Layout and projection

Across 23 maps, 74 visible leaders produced 0 intersecting pairs. The longest measured 48.39 px. The smallest visible pin line measured 10.4 px at native size. The evaluator counts closed-segment contacts within each panel, checks the 72 px ceiling and 10 px floor, and compares independent SVG and raster renders. All 23 matched. Pin symbols can still overlap one another. The placement search omits labels when no candidate passes, with no guarantee of maximal retention.

| Stress map | Labels shown | Leaders | Crossing pairs | Longest px | Smallest pin text px |
|---|---:|---:|---:|---:|---:|
| zh-Hans 20 | 6 | 6 | 0 | 10.04 | 15.0 |
| zh-Hans 50 | 10 | 10 | 0 | 19.81 | 15.0 |
| zh-Hans 100 | 13 | 13 | 0 | 37.20 | 13.0 |
| bilingual 20 | 5 | 5 | 0 | 18.76 | 12.0 |
| bilingual 50 | 7 | 7 | 0 | 48.04 | 12.0 |
| bilingual 100 | 8 | 8 | 0 | 48.39 | 10.4 |

The Pacific layout pair spans 2.62% of canvas width. In the mixed-route regression at 1200 × 800 with 16 px padding, horizontal separation was 26.54 px for the Pacific pair and 23.09 px for Greenwich, both with and without routes. The full-world projection places its cut inside the largest free longitude interval. D3 splits unavoidable crossings into separate great-circle subpaths. Regional views retain their requested extent.

## Credits and reproduction

The upstream check verifies IDs and coordinates. The oracle then requires the exact composite source and verifies linked IDs resolve to the expected parent. All 68,016 places and 1,148 classical links passed. This corrects the credit expectation. It does not independently establish that every historical join is accurate.

Run `pnpm build`, `pnpm typecheck`, `pnpm test`, `python -m unittest data/scripts/test_pack.py`, `pnpm eval --rebuild` and `node benchmarks/eval/holdouts.mjs` from the repository root. The evaluation uses the production builder with the compact evaluation geometry profile. The [scorecard](results/v0.4-deoverfit.json) records input hashes, timings, per-map results and omissions. Reproduction requires the frozen fonts and matching upstream snapshots, including the ignored local cache `data/raw/wikidata-polities.json`. A fresh download may drift.

Pack SHA-256 `9fd8e466875aea5dcd13d71bb6dd2adc4fdde305d5b9dfe1010157f21ee9bb91`
