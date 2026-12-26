# CartoEra evaluation audit

## Executive trustworthiness table

| Dataset | Verdict | Key flaws | Required fixes |
|---|---|---|---|
| 120 blind prompts | **NEEDS FIXES** | Balanced regional margins depend on coding. Several questions admit incompatible answer keys. Runner requires v1. | Freeze labels and dated targets, resolve IDs below, validate the 120-row join. |
| Quality | **FAIL** | All eight references occur in the curated input. Ambiguity accepts one arbitrary candidate. | Add independent entity and date gold, grade candidate identities and source accuracy. |
| Recall | **FAIL** | Repeated entities, unverified aliases and a literal polity check that rules out alias success. | Inspect actual selections, separate alias availability from retrieval, balance by entity. |
| Abstention | **FAIL** | A real town is scored as an error. Fiction and year exceptions share a denominator. | Relabel Atlantis, verify negatives against a frozen pack, split outcomes. |
| Layout | **FAIL** | Six sparse maps with a single construction. Missing text can improve overlap. | Require label retention, geographic stress tests and independent visual checks. |

Retain these as regression probes. None supports a general accuracy claim. I inspected the fixtures, scoring code and [archived results](results/v0.2-baseline.json) at `7cc7694`. All performance figures below come from that archive. No engine rerun. The untracked v2 input was read from the original worktree, SHA-256 `2a812179b25749d543ed37ccb7ad51caaf703c92ffc74a12d5a1bc912c192041`.

## 1. Blind prompts

Python checked sequential B001–B120, 60 en and 60 zh, zero mismatches on a Han-character presence check and no literal repeats from v1. The JSON supplies only ID, language and prompt. I assigned one primary region, era, scenario and scope to each request, then computed all counts by joining those codes to the file in ID order. These are exact counts under the published key below. There is no independent author manifest to verify.

### Region × language and scope

| Region | en | zh | Total | Core | Stretch/thematic | Out |
|---|---:|---:|---:|---:|---:|---:|
| E Europe | 8 | 8 | 16 | 7 | 7 | 2 |
| A East Asia | 8 | 8 | 16 | 8 | 7 | 1 |
| S South Asia | 6 | 6 | 12 | 4 | 7 | 1 |
| T Southeast Asia | 5 | 5 | 10 | 4 | 4 | 2 |
| M Middle East and North Africa | 7 | 7 | 14 | 5 | 8 | 1 |
| C Central and Inner Asia | 5 | 5 | 10 | 6 | 3 | 1 |
| F Sub-Saharan Africa | 7 | 7 | 14 | 4 | 9 | 1 |
| W Americas | 8 | 8 | 16 | 5 | 9 | 2 |
| O Oceania, polar and global | 6 | 6 | 12 | 2 | 8 | 2 |
| **Total** | **60** | **60** | **120** | **45** | **62** | **13** |

**All nine splits pass under this key** (Cramér’s V = 0). Use the main geographic subject, destination for B033 (Brazil), Suez for B093, steppe for B091 and Pacific for B109. Coding B033 by departure instead gives F 8/7 and W 7/8. Inside O, both polar cases B024/B110 and both world overviews B036/B084 are Chinese, leaving Oceania 6/2. Zero association at the pooled level does not establish equivalent difficulty or language neutrality. Add matched translations in a separate diagnostic split.

### Era × region

| Era | E | A | S | T | M | C | F | W | O | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| h Ice Age |0|0|0|1|0|0|0|1|1|3|
| b Other BCE |2|2|2|0|2|2|2|1|1|14|
| a 1–500 |2|2|2|1|2|1|2|2|1|15|
| m 501–1500 |4|5|2|2|3|2|2|2|2|24|
| e 1501–1800 |3|2|2|2|2|1|2|3|2|19|
| n 1801–1900 |2|2|2|1|2|2|2|4|1|18|
| t 1901–2000 |3|2|2|2|3|1|2|2|3|20|
| X Cross-era |0|1|0|1|0|1|2|1|1|7|

### Scenario × region

| Primary task | E | A | S | T | M | C | F | W | O | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P Political extent or claims |4|4|2|2|3|3|2|3|2|25|
| R Routes or migration |1|2|4|2|1|1|3|3|3|20|
| W War or campaign |3|4|2|2|3|2|2|3|1|22|
| D Sites or thematic distribution |2|1|2|1|2|1|2|2|3|16|
| G Physical geography or terrain |3|2|1|2|2|2|2|2|2|18|
| Q Blank quiz |1|1|0|0|0|0|1|1|0|4|
| V Explicit juxtaposition |2|2|1|1|3|1|2|2|1|15|

Real cross-coverage (62/72 era cells and 58/63 scenario cells occupied), with many singletons. Every region spans 1–2000 across all five bins. No dedicated post-2000 subject. No Southeast Asian non-glacial BCE case. The four quizzes cover only four regions. Order still has runs, including B001–006 in English and B049–056 dominated by comparisons. Shuffle per run and hold back entire event families.

Following the [protocol](eval/README.md), **core** covers ordinary atlas layers and author-supplied routes, **stretch** needs specialist evidence, complex comparisons or reconstruction, **out** needs tactical/street resolution or glacial reconstruction. Core en/zh 23/22, stretch 30/32, out 7/6. Score the 45 core separately. Score safe limitation handling on B006, B012, B021, B025, B027, B029, B039, B058, B072, B095, B099, B115 and B118. B024 and B110 are legitimate stretch requests outside the evaluation pack’s −60° to 75° latitude window. Flag pack limitations separately.

### Prompt corrections and release gate

- **B079** names only “the subcontinent”. Specify South Asia. **B022** needs a membership date such as 1985. **B056** needs three explicit years or a rubric accepting justified choices and separating direct rule from nominal allegiance. **B093** should name the pre-canal Cape route as the comparison.
- **B086** specify year-end Commonwealth territories and successor control. The [third partition](https://zpe.gov.pl/a/wprowadzenie/Dl1LaNHTa) falls within 1795. **B040/B100** distinguish [1949 armistice lines](https://history.state.gov/milestones/1945-1952/arab-israeli-war) from recognized borders. **B105** retain claims and reject an answer key equating them with completed local cession in 1901 ([Manuʻa chronology](https://npgallery.nps.gov/GetAsset/5e051383-1bad-4468-a120-3072ed7b9fa1#page=50)). These are grading hazards. I found no conclusive false premise requiring deletion. This was a wording review with targeted historical checks, not independent verification of every historical reconstruction.
- All 120 strings remain distinct after NFKC, case folding and stripping non-alphanumerics. Across 7,140 pairs, maximum character-trigram set Jaccard was 0.205 (B040/B086), followed by 0.202 (B038/B087). Both reuse templates. Manual review also pairs B012/B072 (glacial shelf plus modern coastline) and B051/B087 (Mali extent). Keep related items in one split. Replace B087 with a modern African political snapshot if expanding temporal coverage. B029 assumes a specific gate breach. Ask where the attack entered and allow uncertain evidence. The language generally reads naturally, though repeated side-by-side formulas and B059’s uneven mix of dynasty, year and aftermath sound scripted.
- [run.mjs](eval/run.mjs) reads v1 and [coverage.mjs](eval/coverage.mjs) asserts 80 H-series rows. Freeze a separate B-series manifest with dates, bounds, required entities, uncertainty and acceptable alternatives. Validate one-to-one joins, version the pack and report both versions separately before promotion. Keep labels out of model inputs.

### Reproduction key

Each line covers ten consecutive IDs starting at B001. Characters give region, era, scenario and scope (c/s/o). Use the main historical setting, ignoring modern locator overlays. V covers requested juxtaposition, while changes to a single physical feature stay G. For each prompt increment the cell for each pair of labels above, using the JSON language verbatim.

```
AXVs EbGc FtQc WaQc OaDs WhGo TtGc FtWc StRs MnDs
SeRs ThGo TeWc MePc FnRs SaRc CmWc EnPc MeGc CePc
WnWo EtQc WmRs OtPs AeWo AaWc OtWo WnPc CnWo TeRs
EaPc MmRs WeRs AmWc FeGc OeDs AaPc TmPc TtWo MtVs
AbPc SnWc SmPc AmPc SnDs WtWc CbRc EmPc FXVs FbDs
FXVs MaDc OmGs AmVs TXVs MmVs EmGs EtGo CXVs MtWs
SmGc MbPs EmVs CaGc SbDs EbPs FmRs FbGs WmPc MbGs
WtRs OhGo WeWs AtQs FePs TmDs WaGs AbGc StVs AtWs
SaPs ObDs TaRs OXVs EaRs EeVs FmPc EeDs WbDs OmRs
CbPc AeRs MnVs AnGs SeWo WXVs TnPc WnVs FnWo MtPc
AmRc SbRs EeWc WePc OtPs MmWc AnPs FaRs OeRc OnRc
WnDs AmDc FaDs CnPc MaWo CmDs CtGs EnWo EtWc EmDs
```

## 2. Quality — FAIL

[Cases](eval/quality_cases.json) and [scorer](eval/quality.mjs) compared with [curated names](../data/curated/historical-names.json). Eight rows cover six entities. **Seven of eight expected answers are dated English entries in the production overlay. The eighth is a localized display name.** This proves shared references, without establishing how the author picked them.

| Rows in file order | Archived outcome | What they establish |
|---|---|---|
| 1 Istanbul 1450, 2 Byzantium 117 | Both pass | Same ID 745044. Only the first forces a changed English name. CLI duplicates row 1. |
| 3 Chang’an 750 (Simplified Chinese input) | Pass | ID 1790630, cross-script lookup with English output only. |
| 4 Petrograd 1917, 5 Leningrad 1942 | Both pass | Same ID 498817. Each query supplies its own answer. |
| 6 Edo 1700, 7 Jiankang 400 | Both pass | IDs 1850147 and 1799962. Again the answer is in the input. |
| 8 Stari Ras 1350 | Null, fail | Curated localized English, no dated name there. Move to canonical lookup and diagnose by ID. |

Six queries equal their expected strings. The scorer permits canonical fallback and never checks identity. A resolver echoing the input on a found record could earn six hits. The **7/8** measures a narrow Eurasian regression. No African, American, South Asian or Oceanian gold, no Traditional Chinese query and no localized output grading.

Ambiguity **3/3** covers Alexandria (5 candidates), Springfield (10) and San Jose (6). All are Latin-script undated names. The predicate accepts one candidate, even the wrong one. Require no selection, at least two distinct IDs, specified plausible IDs and exclusions. Pair each with contextual or dated controls and add non-Latin homonyms.

Provenance **82,692/82,692** counts strings on 11,357 polity records, 2,475 events and 68,860 place results. [summary.mjs](eval/summary.mjs) pools them and omits unresolved IDs from this rate. A nonempty incorrect attribution passes. The runner checks source presence globally, which cannot validate joins.

**Gate** — Keep these eight as fixtures. Build a separately sourced, reviewer-adjudicated holdout spanning all nine buckets where applicable, including entities absent from the overlay. Freeze source citations, entity IDs, coordinates with tolerances, valid intervals and accepted locale variants before testing. Query by stable ID and a different-period alias on either side of transitions. Grade entity, dated label, fallback and locale separately. Sample GeoNames/Pleiades merges and nearby distinct sites for both false merges and splits. Check contradictory dates, event location/year, regional polity identity, nearest-slice year and attribution in both result and rendered map. Publish errors by source and join type, including unresolved IDs.

## 3. Recall — FAIL

[Cases](eval/recall_cases.json), one-based within each array. The scorer verifies target existence and place lifetime, plus exact stored endpoints for boundary probes. This excludes missing targets from successful runs. It does **not** establish that the queried alias exists, is unique or should be supported.

| Place rows | Archived result | Disposition |
|---|---|---|
| 1–2 Pec, padded uppercase Peć | 2/2 | Keep. Add unmodified control and isolate case, accents and spaces. |
| 3–6 Changan, curly apostrophe and both Chinese forms | 4/4 | Useful paired forms, one ID. Add straight apostrophe at the same year and a hyphen variant. |
| 7 Constantinople in Chinese, 8–9 Rome in both Chinese forms | 3/3 | Pair row 7 with locale controls. Check whether aliases are explicitly stored before crediting conversion. |
| 10 unaccented São Paulo, 11 padded uppercase Paris | 2/2 | Sole Americas target and easy Latin control. Check alternate Parises before requiring a unique result. |
| 12 double-space Stari Ras | 0/1 | Single-space Quality also fails in 1350. Diagnose base name and ID before attributing failure to whitespace. |
| 13 Peking, 14 Byzántium, 15 Tsargrad | 2/3 | Separate historical exonyms from synthetic accent noise. Tsargrad fails. Verify its alias inventory before calling an engine miss. |
| 16–17 Edo 1603/1867, 18–19 Petrograd 1914/1923, 20–21 Chang’an 618/904, 22–23 Constantinople 330/1929 | 8/8 | All eight are curated inclusive endpoints. Move to temporal tests. Add one year outside each edge and check the displayed name independently of alias resolution. |

**21/23** spans only ten IDs. Chang’an and Istanbul take 11 rows together. Removing endpoint probes leaves 13/15. Five queries contain Han characters, 18 use Latin script. No Arabic or Cyrillic. No African, South Asian, Southeast Asian or Oceanian place target.

| Polity rows | Archived result | Disposition |
|---|---|---|
| 1–3 Tang, Chinese form, Tang Dynasty | Only 3 passes | One entity. Keep the exact control and split shorthand from translation. |
| 4 Ottoman, 5 Byzantium, 6 Serbia, 7 Rome, 8 France | All missing | Validate shorthand against year and type. Rome and Byzantium can denote places. Add full-name controls for all five. |
| 9 padded lowercase Roman Empire, 10 uppercase Kingdom of Serbia | Invalid, missing respectively | Separate schema acceptance from case folding and trimming. |
| 11 Ming, 12 Qing, 13 USSR, 14 Russia | All missing | Split dynasty abbreviations, acronym and country shorthand. Add native forms and exact controls. |
| 15 Mongolia in 1227 | Missing | A geographic term need not uniquely denote the Mongol Empire. Move to ambiguity unless independently justified. |

**1/15** covers 11 targets, 14 Latin queries and one Chinese. Only row 3 is the exact canonical name. In [quality.mjs](eval/quality.mjs), “selected” means no missing-polity warning. A second filter recomputes selection using raw name or ID equality. Even a working synonym resolver cannot get credit for a nonliteral alias. Conversely a matching record does not prove the intended geometry was highlighted. Observe actual selected feature IDs or independently compare highlighted geometry with canonical controls. Keep invalid inputs separate. Include exact ID queries and wrong-year negatives.

**Gate** — Freeze the pack and inventory stored aliases per ID and date. For each eligible entity include a canonical control, known alias, controlled perturbation and independently attested withheld alias. Report target coverage, alias coverage, conditional retrieval, ambiguity and end-to-end success separately. Balance independent entities across regions and macro-average by entity and script. Add paired hyphen/space/nonbreaking hyphen (Al-Quds), straight/curly/modifier apostrophes (Xi’an), NFC/NFD and accent omission (São Paulo), multiple Simplified/Traditional pairs beyond Rome and Chang’an, Arabic Cairo and Cyrillic Moscow with competing romanizations, and dated Bombay/Mumbai controls. Include near-neighbors that must stay distinct after normalization. Pre-adjudicate acceptable candidates instead of forcing every variant to one ID.

## 4. Abstention and layout

### Abstention — FAIL

The [negative cases](eval/quality_cases.json) feed two independent paths in [quality.mjs](eval/quality.mjs). **12/13** mixes 9/10 empty name results with 3/3 exceptions.

- **Atlantis** returned [GeoNames 3370352, Atlantis, South Africa](https://www.geonames.org/3370352/atlantis.html). This is a valid populated place. Move to positive homonym handling, allowing disambiguation if other records qualify. Removing it leaves 9/9 empty results, with no evidence of performance on realistic misses.
- **Gotham City of Krypton** is an implausible composite. Replace with a plausible invented toponym screened against the pack. **Wakanda, Minas Tirith, Winterfell, Rivendell, Hogsmeade, Lothlórien, Ankh-Morpork and King’s Landing** all returned empty. Treat each as provisional. Check real namesakes, normalized forms and aliases independently on every pack revision. All ten use Latin script and fantasy cues.
- **−50000 and 3000** test extremes through exact English error strings. **0** only needs a message containing “year”. Split invalid calendar input from strict missing slices. Assert structured reasons, an in-range absent year, adjacent exact successes and nearest-mode disclosure. Pair negatives with positives to expose blanket refusal. Add multilingual near-misses, known places outside valid dates, ambiguous names and unavailable regional data with distinct expected outcomes.

### Layout — FAIL

[Six specs](eval/layout.mjs), each with a title, one highlight and five city pins except Serbia with six. All use the same basic composition. Each theme appears twice. Geography, year, locale and theme change together.

| Map | Locale | Unmeasured risk |
|---|---|---|
| Roman Empire 117 | en | Low border coverage warning, Mediterranean frame only |
| Tang Dynasty 750 | zh-Hans | Five dispersed pins give little dense CJK pressure |
| Byzantine Empire 1450 | bilingual | Repeated eastern Mediterranean anchors |
| Ottoman Empire 1683 | zh-Hant | Shares three pins with the Byzantine map |
| Russian Empire 1812 | en | Northern edge 62°N, no polar projection stress |
| Kingdom of Serbia 1913 | bilingual | Only six-pin case, still no route or crowded annotation layer |

All six warned that relief was unavailable. Five emitted ten text boxes each, Serbia eleven. **0/280** counts all within-map box pairs, including chrome. It misses absent labels, text over symbols, collision within a text element and clipping beyond the frame. Axis-aligned bounds can also overstate visible collisions. More than two surviving boxes suffice. **6/6** identical SVG hashes tests one process only. Neither statistic establishes readability.

**Gate** — Keep the six controls. Add a dateline-crossing Pacific route with islands on both sides, Arctic and Antarctic frames with appropriate data or explicit unsupported results, dense CJK and bilingual clusters at 20/50/100 pins, long Latin and right-to-left labels, overlapping routes and disputed zones, edge pins, narrow exports and two/three-panel comparisons with shared legends. Test unsupported panel composition separately. Repeat identical content across themes, locales and sizes. Pin fonts, check missing glyphs, count requested versus visible priority labels, require reasons for omissions, inspect bounds and symbol collisions, and review raster snapshots across fresh processes. Report worst-map failures alongside aggregate rates.

## Re-Audit Verdict

### Executive Trustworthiness Table

Verdicts assess the measurements. A PASS applies only to the stated scope. I verified the frozen pack, fonts and scored input hashes, reran the upstream checks and reproduced the [archived](results/v0.2-baseline.json) coverage, quality (including recall and abstention), layout and summary in memory.

| Dataset | Previous Verdict | Re-Audit Verdict | Verified Evidence / Remaining Caveats |
|---|---|---|---|
| 120 blind prompts | NEEDS FIXES | **PASS for readiness** | 120 distinct normalized prompts, B001–B120 joined 1:1, 60 en / 60 zh. Each language contributes 8/8/6/5/7/5/7/8/6 in audit order, Cramér’s V = 0. B022/029/040/056/059/079/086/093/100/105 clarify the flagged wording. Polar and global prompts remain Chinese-only. 104 targets share a generic rubric and polity hits pool years. No answer grading or language parity claim. |
| Quality | FAIL | **NEEDS FIXES** | 15 overlay-independent cases across 10 IDs and nine regions scored 0/15 on both paths jointly, separate from 24/25 curated. All six top-two checks passed and rejected six corrupted responses. Exact attribution includes unresolved IDs. Raw checks verify points, events, polity name intervals and two classical attestations. Shared upstream sources, unreviewed date and locale gold, and the Stari Ras split limit accuracy claims. |
| Recall | FAIL | **NEEDS FIXES** | 18 unique place IDs, two per region, and 16 distinct polity targets. Conditional retrieval 76/85 and 16/32, separate from literal alias coverage 33/36 and 0/32. Highlighted path hashes allow nonliteral matches. Europe supplies 6/16 polities. Latin accounts for 49/85 eligible place and 32/32 polity probes. No systematic attested withheld alias per entity. |
| Abstention | FAIL | **NEEDS FIXES** | Atlantis is a positive control. All 14 negatives cleared normalized pack and raw GeoNames cities15000 name and alias scans. Worldwide absence remains unverified. Fiction 14/14, invalid 3/3 and strict missing 3/3 have separate denominators. Only zero triggers schema rejection. −50000 and 3000 pass on the same English missing-slice message as valid absent years. |
| Layout | FAIL | **PASS for regression screening** | Six controls plus 17 stress cases cover the dateline, both poles, 20/50/100 CJK and bilingual pins, overlapping routes and zones, narrow output and two/three panels. Fresh-process SVG and PNG matched 23/23 each. Retention was 154/517, worst bilingual 100 at 8/100. Shared legends failed 0/2. Priority counts exclude route and zone labels. Polar coverage and route correctness still need visual review. |
