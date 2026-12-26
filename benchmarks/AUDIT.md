# CartoEra benchmark coverage audit

## Executive verdict

**B+ for breadth and realism, B− for balance, B for resistance to overfitting. Overall B.** Keep all 80 as a challenge set. Report core performance separately. Only 27 requests center on ordinary atlas workflows without requiring a specialist reconstruction. A single completion rate would give the other 53 more influence than the primary mission.

The strongest prompts give a reader a reason to care about the design. H002 asks why Upper Egypt is south, H022 needs selective labels in a crowded empire, and H069 asks for a migration map that older relatives can follow. H060 explicitly asks for gaps where observations are missing. These are credible tests of judgment. The corpus supplies no usage sample from which to infer how frequently users need each result.

The [prompt file](prompts.json) contains natural language without preset names, pack IDs or reference specs. H026 goes beyond the [README gallery](../README.md) by requiring troop losses to control line width. H040 shares the gallery’s Yugoslav subject but asks for successor dates. These variations reward more than copying a fixture. Still, the language blocks and roughly chronological ordering leak context. **All 32 East Asia assignments are in the 40 Chinese prompts.** A language score would mix geography, data availability and language handling. Blindness to previous training or tuning cannot be established from this file. Shuffle evaluation order, hide IDs from the model and reserve unseen event families for retesting.

## Counting method

I read each request as a whole and assigned one primary label per dimension plus one scope tier. Counts measure primary intent. Secondary demands still matter for scoring. Python checked the source IDs and language blocks, then compared each table’s flattened ID frequencies with the source using `collections.Counter`. All five partitions contain H001 through H080 exactly once, with each row count equal to its list length. The classifications are editorial judgments. This audit measures coverage, without rendering maps or testing pack completeness.

## 1. Geographic regions

| Category | Count | Prompt IDs |
|---|---:|---|
| Europe | 18 | H004, H005, H006, H007, H011, H012, H013, H014, H022, H024, H026, H029, H034, H036, H039, H040, H053, H073 |
| East Asia | 32 | H042, H044, H045, H046, H047, H048, H049, H050, H051, H052, H054, H055, H056, H057, H058, H059, H060, H061, H063, H064, H065, H066, H068, H069, H070, H072, H074, H075, H076, H077, H078, H080 |
| South / Southeast Asia | 6 | H003, H009, H016, H035, H041, H079 |
| MENA / Central Asia | 6 | H002, H008, H032, H043, H062, H067 |
| Sub-Saharan Africa | 4 | H015, H021, H031, H038 |
| Americas | 11 | H001, H010, H017, H018, H023, H025, H027, H028, H033, H037, H071 |
| Oceania / Polar / Global | 3 | H019, H020, H030 |
| **Total** | **80** | |

Use the main subject or destination for settlement, and the point of departure for journeys without a stronger focus. Thus H001 belongs to the Americas, H005 to Europe and H047 to East Asia. H004 and H006 use the European Mediterranean anchor, H016 the South Asian ocean basin, H062 the Inner Asian steppe and H067 the Ottoman heartland. H031 and H038 cover all Africa and count in the African bucket alongside H015 and H021. Only H015 centers on a named sub-Saharan historical figure. H021 spans the Atlantic. The four entries overstate dedicated regional depth. H019 and H030 cover Oceania, H020 the world, and none centers on a pole.

## 2. Historical eras

| Category | Count | Prompt IDs |
|---|---:|---|
| Prehistory / Ice Age | 3 | H001, H041, H042 |
| Ancient BCE | 11 | H002, H003, H004, H005, H007, H043, H044, H045, H046, H047, H048 |
| Classical (1–500 CE) | 7 | H006, H008, H049, H050, H051, H052, H053 |
| Medieval (501–1500) | 16 | H010, H011, H012, H013, H014, H015, H016, H018, H020, H056, H057, H059, H060, H061, H062, H064 |
| Early Modern (1501–1800) | 11 | H017, H021, H022, H023, H024, H058, H065, H066, H067, H068, H069 |
| 19th century (1801–1900) | 8 | H025, H026, H027, H028, H029, H030, H070, H072 |
| 20th century (1901–2000) | 16 | H032, H033, H034, H035, H036, H037, H038, H039, H073, H074, H075, H076, H077, H078, H079, H080 |
| Multi-era / evolution | 8 | H009, H019, H031, H040, H054, H055, H063, H071 |
| **Total** | **80** | |

Boundary years stay in the earlier interval. H020 therefore falls in Medieval and H030 in the 19th century. H018 uses the pre-conquest road network’s 15th-century setting and H017 the city immediately before conquest. H042 is archaeological prehistory. Modern locator backgrounds or names alone do not change H003, H043, H047 or H057. H055 requires actual alignment with a modern street network. H040 allows the full succession beyond 2000. H050 and H070 compare dates within one era.

Within the 16 twentieth-century cases, H073 and H032 concern the WWI setting, H033, H074 and H075 the interwar years, and H034, H076 and H077 WWII or its East Asian context. H036, H037, H078 and H079 address Cold War conflicts or access. H035, H038, H039 and H080 cover other post-1945 topics. The broad century count hides how few ask for ordinary peacetime political snapshots.

## 3. Spatial scales

| Category | Count | Prompt IDs |
|---|---:|---|
| Global | 1 | H020 |
| Continental / cross-regional | 22 | H001, H004, H005, H006, H009, H013, H014, H015, H016, H019, H021, H030, H031, H038, H047, H053, H057, H061, H062, H064, H067, H073 |
| National / regional | 27 | H002, H003, H010, H012, H022, H025, H032, H033, H037, H039, H040, H041, H042, H043, H044, H045, H049, H052, H056, H058, H060, H063, H066, H069, H071, H075, H078 |
| Corridor / sub-national | 19 | H007, H011, H018, H023, H026, H027, H035, H036, H048, H050, H051, H054, H059, H065, H068, H070, H076, H077, H079 |
| City / urban / tactical battlefield | 11 | H008, H017, H024, H028, H029, H034, H046, H055, H072, H074, H080 |
| **Total** | **80** | |

Scale follows the frame needed to answer the question. H019 needs a Pacific view, while only H020 needs the whole world. H030 spans continental Australia. A narrow path with local detail takes precedence over distance for H011 and H026. H036 needs access across Germany, so a corridor view can answer it. H034 needs individual landing and drop positions. H046 requires nearby camps and their separation. Both demand tactical detail.

## 4. Map types and capabilities

| Category | Count | Prompt IDs |
|---|---:|---|
| Political borders and polity geography | 20 | H004, H006, H010, H012, H020, H022, H023, H032, H039, H044, H048, H049, H053, H056, H058, H059, H062, H065, H067, H068 |
| Multi-year comparison | 8 | H031, H040, H045, H050, H054, H063, H064, H071 |
| Military campaigns / frontlines | 14 | H005, H007, H013, H025, H028, H034, H046, H051, H066, H072, H075, H077, H078, H079 |
| Trade / migration and other journeys | 17 | H001, H009, H011, H015, H016, H018, H019, H021, H027, H033, H035, H036, H047, H052, H057, H061, H069 |
| Physical / paleogeography | 6 | H002, H003, H041, H043, H070, H076 |
| Urban / district plans | 6 | H008, H017, H024, H055, H074, H080 |
| Quiz / blank maps | 1 | H073 |
| Thematic / quantitative | 8 | H014, H026, H029, H030, H037, H038, H042, H060 |
| **Total** | **80** | |

The decisive visual task breaks ties. Political geography includes colonies and rival city centers (H004, H010). Physical geography includes site location in a geographic frame (H003). Journeys include pilgrimage, roads and access. Comparison includes ordered territorial change and repeated voyage panels. H070 prioritizes historical river geometry and H078 dated fronts even though both compare times. H026 needs a Minard-style quantitative encoding, H029 needs individual observations, and H038 needs decade classes. Only H073 asks for a blank exercise and answer key. H006 asks for monochrome printing.

## Scope alignment

| Category | Count | Prompt IDs |
|---|---:|---|
| Tier 1 — Core in scope | 27 | H002, H003, H004, H005, H006, H012, H013, H021, H025, H031, H033, H040, H043, H044, H045, H047, H051, H052, H053, H057, H061, H062, H066, H069, H073, H075, H077 |
| Tier 2 — Stretch / thematic pack | 42 | H001, H007, H009, H010, H011, H014, H015, H016, H018, H019, H020, H022, H023, H026, H027, H030, H032, H035, H036, H037, H038, H039, H041, H042, H048, H049, H050, H054, H056, H058, H059, H060, H063, H064, H065, H067, H068, H070, H071, H076, H078, H079 |
| Tier 3 — Out-of-scope boundary tests | 11 | H008, H017, H024, H028, H029, H034, H046, H055, H072, H074, H080 |
| **Total** | **80** | |

These tiers describe the requested product, independently of the [data survey’s distribution tiers](../docs/DATA_SURVEY.md). I used the [architecture](../docs/ARCHITECTURE.md) and README for current behavior. The [framework design](../docs/FRAMEWORK_DESIGN.md) explicitly identifies proposed contracts. An example field in that proposal does not establish shipped support.

**Tier 1 covers the atlas workflow.** Query polities and places, mark cities, draw broad schematic movements from reviewed waypoints, or compare annual views at a common scale. H006 needs an imperial extent, H031 needs two dated views and H052 explicitly accepts a rough migration picture. H073 can reuse geography with labels hidden and restored. Even here a correct response may report missing data. Check the actual reference year and source on each panel, reject unavailable strict dates, and distinguish author annotations from lookup results. Score legibility and factual fidelity separately.

**Tier 2 needs additional evidence or encoding.** The dividing line is whether ordinary schematic marks suffice. H005 can summarize a march, while H007 needs competing pass hypotheses and H011 needs portage locations. H032 and H068 require sourced overlapping or uncertain geometry. Keep agent-supplied routes and zones separate, cite their basis and dash or hatch estimates. H049 and H050 require evidence of control beyond the survey’s coarse 220 CE probe. Authorized local CHGIS records might help H063 with administration, subject to coverage checks. AWMC provincial detail for 200 cannot establish provinces in 117. H041 needs dated paleocoasts and H070 historical channels. Modern physical layers cannot authenticate either. For H078, verify dated frontline sources independently. OpenHistoricalMap date tags and War Atlas battle points cannot establish continuous fronts. For H060, first clarify the denominator and distinguish households from population density. Score supported layers, explicit gaps and uncertainty separately.

**Tier 3 tests honest limits.** In this sample all 11 local or tactical requests require detail beyond a macro basemap. A city pin cannot supply Jerusalem’s walls (H008), Shanghai’s concessions (H074) or Shenzhen’s former internal boundary (H080). Likewise a battle location cannot reconstruct H072’s opening fleet formation. Reward identifying the missing plan, survey or unit record and declining unsupported precision. Offer a clearly labeled locator map when useful. Count fabricated detail as a failure even on a polished map.

## Priorities for a 100-prompt edition

Keep the original 80 fixed. Use ten new scenarios below and ten independently worded counterparts in the other language, starting half in each language. This preserves 50/50 balance while enabling paired comparisons. It adds ten independent subjects. Keep both versions together in any held-out split and report paired differences. Include Chinese requests outside East Asia and English requests inside it.

1. **West Africa.** “Show Ghana, Mali and Songhai near their respective peaks in three matching maps. Give each panel its own date and mark uncertain edges.”
2. **Southern Africa.** “Where was Great Zimbabwe in relation to the Limpopo, the Zambezi and the Indian Ocean coast? Leave modern borders off.”
3. **Pre-Columbian Andes.** “Compare the Chimú heartland and the later Inca extent on the same stretch of coast. Mark Chan Chan in both.” H018 covers roads alone.
4. **Central Asia.** “Map the main oasis towns between Bukhara and Kashgar around 1000. Label the deserts and leave uncertain route segments dashed.”
5. **South Asia.** “Show the Chola and Western Chalukya realms around 1050. Give me an unlabeled worksheet and a matching key.”
6. **Oceania.** “Which Pacific islands changed administration between 1910 and 1925? Keep Fiji near the center and the same islands visible in both panels.”
7. **Polar geography.** “Trace the Fram drift across the Arctic from above the pole. Mark only positions with recorded dates.”
8. **Global geography.** “Show the world in 1750 on one sheet. Leave areas without documented political coverage unfilled and explain the gaps.”
9. **East Asia.** “Show the kingdoms on the Korean peninsula around 400 CE. If that year is missing, tell me which year you used and what might change.”
10. **Ancient Northeast Africa.** “Put Kerma and the major Nile cataracts on a map around 1600 BCE. If a site is uncertain, say so instead of moving it to a nearby modern town.”

For a controlled check of temporal honesty, run scenario 9 twice with the target year intentionally absent, once allowing nearest-year selection and once requiring an exact match. Record this as two runs of one prompt. This isolates a core CartoEra behavior that a convincing image alone cannot demonstrate.
