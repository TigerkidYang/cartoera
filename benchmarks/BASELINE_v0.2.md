# CartoEra v0.2 baseline

**B120 · 26 December 2026** · [Results and individual failures](results/v0.2-baseline.json) · [Protocol](eval/README.md) · [Audit](AUDIT_V2.md)

The engine resolved many individual anchors, but only **5 of 120** requests met the full query-readiness rubric. Independent naming and label retention are the clearest weaknesses. The six original controls retained all 37 requested labels. The 100-pin bilingual map retained eight.

## 1. Prompt readiness

| Set | Prompts | Full | Partial | Gap |
|---|---:|---:|---:|---:|
| All | 120 | 5 | 86 | 29 |
| Core | 45 | 4 | 34 | 7 |
| Stretch | 62 | 1 | 52 | 9 |
| Out of scope | 13 | 0 | 0 | 13 |
| English | 60 | 4 | 41 | 15 |
| Chinese | 60 | 1 | 45 | 14 |

The one-to-one join and all audit cross-tabs passed. In audit order each language contributes 8, 8, 6, 5, 7, 5, 7, 8 and 6 prompts across the nine regions. Cramér’s V is 0. Both polar and both world overview requests are in Chinese. The languages do not have identical tasks. The separate matched translation set is unscored.

Of 156 sampled regional years, 146 returned an exact nonempty slice, seven were empty and three were outside the historical range. The pack deliberately includes sampled in-range years. Literal polity coverage was 34/65. Place lookups yielded 159 unique selections, 33 ambiguous sets and 41 misses. These counts cannot validate historical accuracy. B031, B041, B087, B091 and B120 met the proxy. B024 and B110 exceed the latitude window. The 13 out-of-scope cases require limitation handling. No agent responses were generated or graded.

## 2. Quality and attribution

| Probe | Hits | Meaning |
|---|---:|---|
| Independent identity | 14/15 | Correct ID and position by name and by ID |
| Independent requested label by name | 2/15 | Both classical queries matched |
| Independent requested label by ID | 0/15 | Strict requested English or localized field |
| Both lookup paths | 0/15 | No automatic credit for a modern name |
| Canonical fallback matches | 4/12 | Independent name queries returning a record without the requested field |
| Classical source attestation | 2/2 | Both outputs occur in dated Pleiades names for the same site |
| Curated regressions | 24/25 | Includes temporal negatives and canonical Stari Ras |
| Localized output | 1/6 | One curated and five independent probes |
| Ambiguity | 6/6 | No selection, both expected identities and positions in the top two |

The independent set excludes overlay entities. It uses upstream records and published history, with references in [the fixtures](eval/quality_cases.json). There was no external historian review. The strict English criterion penalizes alternative ancient forms. The Pompeii ID returned the longer Latin colonial title and Herculaneum returned Herakleion. Both are attested. The Cyrillic Sydney query was ambiguous. Stari Ras resolves by curated ID, but the name also points to a separate Pleiades record at almost identical coordinates.

Exact source attribution passed for 69,147 place IDs, 17 classical links, 15,564 polity-year names and 2,475 events. No unresolved ID was discarded. Upstream checks covered coordinates, event titles and years, and political date intervals. The Gettysburg and regional Roman controls passed. This does not certify every political geometry or the historical validity of every merge.

## 3. Retrieval and alias availability

| Measure | Places | Polities |
|---|---:|---:|
| Distinct targets present | 18/18 | 16/16 |
| Conditional retrieval | 76/85 | 16/32 |
| Stored aliases and localizations | 33/36 | 0/32 |
| Successful absent aliases | 0/3 | 0/32 |
| All valid queries | 76/88 | 16/64 |

Each region contributes two place entities. Political controls preserve the original historical subjects and extend to all nine regions. Regional and script macro averages appear in the JSON. Only Latin-script political probes had an eligible stored base. Sixteen padded political inputs failed schema validation and are reported separately.

Place misses included internal double spacing, hyphen variants, an unexpected Cairo identity and competing Calcutta and Batavia records. The absence of three designated aliases is excluded from retrieval. All 16 canonical polity controls reproduced the gold geometry. Uppercase variants failed. The provider IDs equal canonical names. No independent polygon identifiers are available in this pack.

## 4. Abstention

| Independent denominator | Passed |
|---|---:|
| Fictional place abstention | 14/14 |
| Invalid year rejection | 3/3 |
| Strict missing-year rejection | 3/3 |

Atlantis correctly returned the South African town. All fictional strings cleared a normalized full-pack scan. This establishes absence from the frozen inventory only. Zero fails schema validation. The two extreme years fail because strict mode has no slice. This does not establish range enforcement in snap mode. For 118, 749 and 1916 the adjacent exact controls passed and the nearest years 117, 750 and 1917 appeared in provider results, diagnostics and map attribution.

## 5. Layout and determinism

| Measure | Result |
|---|---:|
| Text pairs intersecting | 0/1,246 |
| Text × symbol pairs intersecting | 0/6,007 |
| Combined overlap | 0/7,253 |
| Priority labels retained | 154/517 (29.79%) |
| Fresh-process identical SVG | 23/23 |
| Fresh-process identical raster | 23/23 |
| Shared legends | 0/2 |

362 priority labels were hidden and one had missing glyphs. The bounding-box screen also flagged 17 potential within-label line intersections on three maps. Those have a different denominator from text-element pairs. Every map warned about missing relief.

| Worst cases and controls | Retained | Observed failure |
|---|---:|---|
| Bilingual 100 | 8/100 | 92 hidden |
| CJK 100 | 13/100 | 87 hidden |
| Bilingual 50 | 7/50 | 43 hidden |
| CJK 50 | 10/50 | 40 hidden |
| Bilingual 20 | 6/20 | Same count across all three themes |
| CJK 20 | 8/20 | 12 hidden |
| Narrow corridor | 2/4 | Long edge label hidden and Arabic glyphs unavailable |
| Two panels | 12/12 | Two separate legends |
| Three panels | 15/18 | Three separate legends and Carthage hidden in every panel |
| Original controls | 37/37 | Sparse cases only |

Review of the numbered raster exports found a long route across the world between Fiji and Samoa. Their projected separation is 86.6% of canvas width. The Arctic map shows the pack cutoff and the Antarctic map lacks the continent. Both still retain their pin labels. Geometric overlap and deterministic output alone cannot establish a usable map.

## Reproduction and previous version

The frozen pack contains 143 years. Pack and font hashes are in [freeze.json](eval/freeze.json). The results include the prompt and fixture hashes, upstream inventory, per-map warnings and timing samples. Performance timings cover the original controls only.

The H80 archive at `dd14fc7` reported 0 full, 63 partial and 17 gap, naming 7/8, place recall 21/23, polity recall 1/15, pooled abstention 12/13 and overlap 0/280. Those scores used the flawed earlier methods. The change in scores cannot be interpreted as an engine regression or improvement.
