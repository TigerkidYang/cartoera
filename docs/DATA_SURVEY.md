# Historical geography data survey

Survey date **2026-12-26**. Counts describe the downloaded files. Publisher claims, samples and capacity estimates have different evidentiary weight. Archive originals, versions, retrieval dates and license snapshots before release. Endpoints change. An unsuccessful search for redistributable data says little about whether the data exists.

**Use Cliopatria for political geography and Natural Earth for modern physical context.** The regional pack builder now uses both. GeoNames and Wikidata are the proposed place index. These sources support commercial reuse subject to attribution and other applicable terms. Priority additions include dated OHM records, Roman geography from AWMC, Newberry county boundaries and Pleiades name evidence. Major gaps remain in historical Chinese control lines, wartime changes within a year and dated Chinese translations.

## Global boundaries

### Cliopatria stores intervals and supports annual queries

- [Seshat repository and schema](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/04b4e06bb4cce4f4834a057efbd23d4453619256) · [Download](https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip) · [Paper](https://doi.org/10.1038/s41597-025-04516-9) · [License](https://github.com/Seshat-Global-History-Databank/cliopatria/blob/main/LICENSE.md). CC BY 4.0 permits commercial use, adaptation and redistribution with credit, a license link and disclosure of changes. Exclude reference maps.
- [First Zenodo release](https://zenodo.org/records/13363121) v0.0.1. The full [v0.2.2](https://zenodo.org/records/24518977) archive is 299,979,890 bytes. The GitHub data ZIP measured 47,151,553 bytes, expanding to 177,317,136 bytes of GeoJSON. ZIP SHA-256 `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`. No official standalone GPKG was verified. Convert offline if needed.
- 13,246 rows with 1,644 distinct Name values include 12,869 POLITY rows (1,594 names) and 377 RELATION rows. Names can refer to multiple entities. Fill POLITY polygons only. Interpret relations using Components and MemberOf. Preserve Wikidata, SeshatID and row number. EPSG:4326 detail varies by source. No uniform scale or meter accuracy was established.
- POLITY spans 3400 BCE to 2024 CE. Negative years denote BCE. Select FromYear ≤ y ≤ ToYear. Shapely identified 15 invalid rows. Quarantine them, then check area, holes, antimeridian crossings and neighbors after repair. Report failed repairs as missing. Return all overlaps and leave gaps empty.

Global active POLITY rows and raw `geometry.covers(Point(lon,lat))` probes follow. A point cannot establish jurisdiction over a whole city. Legal claims and effective control may coexist within a year.

|Year|Rows|Probe (longitude, latitude)|Hit and inclusive interval|
|---|---:|---|---|
|117|36|Rome 12.49,41.90|Roman Empire 117–126|
|220|42|Luoyang 112.45,34.62 and Chengdu 104.06,30.67, Nanjing 118.8,32.06|First two Han Dynasty 215–223, last Eastern Wu 215–237. Insufficient for a Three Kingdoms map|
|750|78|Xi'an 108.94,34.26|Tang Dynasty 750–750|
|1000|131|Near Bosporus 28.98,41|No hit. Check coastal alignment before inferring a missing empire|
|1500|136|Mexico City -99.13,19.43|Aztec Triple Alliance 1497–1501|
|1913|86|Sofia 23.32,42.7|Kingdom of Bulgaria 1913–1915|
|1939 / 1942|93 / 82|Warsaw 21,52.23|Second Polish Republic 1939 / Nazi Germany 1942, both single years|
|1962|128|Berlin 13.4,52.5|German Democratic Republic 1950–1972. No sector detail|
|2024|196|Kyiv 30.52,50.45|Ukraine 2014–2024. No front line evidence|

### Six OpenHistoricalMap searches

[Overpass](https://overpass-api.openhistoricalmap.org/api/interpreter) used the same probes (Luoyang for 220), ±5° longitude and ±4° latitude for national relations and ±0.5° each for towns and cities. Parse leading signed years with start_date ≤ y and end_date > y. Exclude missing starts and provisionally allow open ends. This rough year-end filter ignores days, months and complex dates. Both Warsaw searches used this window.

```overpass
[out:json];
(
 rel[boundary=administrative][admin_level=2](48.23,16,56.23,26);
 node[place~"^(town|city)$"](51.73,20.5,52.73,21.5);
);
out tags;
```

|Case|National relations retained / total|Cities retained / total|Tag evidence|
|---|---:|---:|---|
|117 Rome|1/547|17/49|Roman Empire 0117–0118, Rome, Ostia Antica|
|220 Luoyang|0/12|0/4|No usable result|
|750 Xi'an|0/18|1/7|Chang'an 0618–1378, usable point|
|1913 Sofia|10/446|1/6|Bulgaria, Serbia and Greece from August 10|
|1939 Warsaw|8/367|6/16|German Reich from October 26, Warsaw from October 6|
|1942 Warsaw|6/367|6/16|German Reich, Soviet Union, Warsaw. Military contact lines unverified|

A distant member can trigger a match. Enclosing boundaries entirely outside the window can escape detection. Only tags were checked. For production, filter by day at original precision, check alternate names, other levels and undated objects, recursively retrieve members, assemble closed rings, intersect geometries and manually sample containment and coverage.

The [Planet](https://planet.openhistoricalmap.org/) [S3 listing](https://s3.amazonaws.com/planet.openhistoricalmap.org/?prefix=planet/planet-26) showed planet-261225_0000.osm.pbf at 1,482,180,319 bytes. Use Overpass for small areas or scan PBF offline for large areas. Select relations, retrieve complete ways and nodes, assemble polygons, then clip. Peak memory remains unknown without a full run. Separate edit history from historical validity. [Copyright](https://www.openhistoricalmap.org/copyright) defaults to CC0. Check license and source on each feature and member, credit BY, honor BY-SA and exclude conflicts or unknown provenance. Supply an identifiable HTTP User-Agent. The default client received 403.

### Other global sources

|Source and measurement|Interpretation|Distribution decision|
|---|---|---|
|Chronas [province geometry](https://api.chronas.org/v1/metadata?type=g&f=provinces) had 2,492 features. [Annual attributes](https://api.chronas.org/v1/areas/750) had 2,429 keys each for URL suffixes 117, 220, 750, 1913, 1939, 1942|Aachen's first field changes from ROM to FRK, _German_Empire and _Nazi_Germany. Join by key after comparing differences. Annual assignment does not imply annual surveys. Endpoints, continuity and uniform precision remain unverified|[Data license](https://github.com/Chronasorg/chronas-api/blob/HEAD/DATA-LICENSE.md) CC BY-SA 4.0 allows commercial share-alike redistribution. Code MIT. Wikimedia and others credited. No confirmed common origin or derivation from historical-basemaps. Separate pack|
|[historical-basemaps pinned tree](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f/geojson)|59 `world_*.geojson` slices excluding .qmd, 123000 BCE to 2012, including early cultural areas. Includes 1938 and 1945, lacks 1939 and 1942. Only 2 of 2,340 places have name.zh|[GPL v3](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/LICENSE) permits commerce. Verify third-party rights and provide corresponding source and license separately. Use for prehistory and comparison. Retain BORDERPRECISION per [earlier audit](TECH_STACK.md)|
|ETH [CShapes 2.0](https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson) and [Europe](https://icr.ethz.ch/data/cshapes/CShapes-Europe.geojson)|710 / 322 rows. Global 1886–2019 states and capitals use GW intervals requiring time offset handling. Europe advertises 1816 onward but From starts at 1806 and To reaches 2023. Use separate annual adapter. Neither confirms meter precision or wartime control|[ETH terms](https://icr.ethz.ch/data/cshapes/) CC BY-NC-SA 4.0 permit compliant noncommercial sharing. Commercial use requires separate permission. Optional local input|

## Regional and military sources

**China.** [CHGIS V6](https://chgis.fas.harvard.edu/data/chgis/v6/) offers TIME SERIES and snapshots including 1820, 1911 and 1990. [Harvard CGA](https://gis.harvard.edu/china-historical-gis) gives 221 BCE–1911 and an [early paper](https://chgis.fairbank.fas.harvard.edu/work/docs/papers/BOL_CHGIS_Lessons_Learned.pdf) gives 222 BCE. Neither guarantees nationwide annual county polygons from 222 BCE. [Earlier prefecture metadata](https://geo.nyu.edu/catalog/sde-columbia-chgis_v4_time_pref_pgn_utf/metadata) illustrates the model. Distinguish administrative areas, seats, dated names and dynastic frontiers. V6 restricts use to academic research and prohibits commercial use, resale and redistribution.

[Dataverse](https://dataverse.harvard.edu/dataverse/chgis_v6) search returned 403. V6 files, fields, encodings, seat counts and annual completeness remain unverified. A proposed one-time local importer would confirm authorization, scan layers and verify version, charset, CRS, keys, parents, dates and change types. Stop for manual mapping on unknown fields. Index seats, prefecture polygons and county points separately. Test relocations, homonyms, gaps, overlaps and differences against 1820 and 1911. Never upload originals, derived indices, examples or logged coordinates. Check map publication rights separately.

[yanhuifair/map-history](https://github.com/yanhuifair/map-history) declares AGPL-3.0 and merges municipal outlines. Software licensing cannot establish geometry rights or historical validity. Archived [antvis/china-geojson](https://github.com/antvis/china-geojson) no longer provides data. No freely redistributable detailed all-dynasty SHP/GeoJSON independent of restricted layers was verified. Start with regional Cliopatria exports and review event by event.

|Source|Coverage|Distribution|
|---|---|---|
|[MPIDR / Census Mosaic](https://mosaic.ipums.org/historical-gis-datafiles)|European administrative levels vary. One series covers 1900, 1930, 1960, 1990, 2003. Prussian and German Empire collections also available|Registration, citation and noncommercial research. Authorized local use pending redistribution review|
|[Newberry AHCB](https://digital.newberry.org/ahcb/project.html) · [Downloads](https://digital.newberry.org/ahcb/downloads/index.html)|US county polygons by change date through end of 2000. Start varies by state. Simplify detailed originals and sample enclaves|Download page supersedes legacy copyright notices and permits lawful commercial and noncommercial reuse. Archive terms, credit and check exceptions before release|
|[AWMC GeoJSON](https://github.com/AWMC/geodata/tree/master/Cultural-Data/political_shading) · [Terms](https://github.com/AWMC/geodata)|Rome in 60 BCE, 117 and 200, provinces in 200 and after Diocletian, roads, water and coasts. Extent in 117 cannot supply provinces|GeoJSON ODbL 1.0 permits commerce with credit, share-alike for derived databases and required access. Release separately. Check ZIPs and web maps independently|
|[DARMC](https://darmc.harvard.edu/data-availability) · [Roman roads](https://www.arcgis.com/home/item.html?id=52e0e2f3e6c142d5b26bffd3490c697a)|2008 road catalog. Origin returned 403. Other ancient and medieval dates and downloads unverified|Hold for manual layer review|
|[geoBoundaries](https://www.geoboundaries.org/)|Modern ADM0–5 varies by country. Preserve year and source, use full detail regionally and avoid historical extrapolation|gbOpen lists CC BY 4.0 compatible terms or ODbL. Check packs, credit and isolate share-alike data|
|[The War Atlas](https://github.com/Purcell-Analytics/war_atlas_data) · [CSV](https://raw.githubusercontent.com/Purcell-Analytics/war_atlas_data/HEAD/battles.csv)|493 wars, 3,010 battles, 2,477 with lat/lng. Exact war_slug matches with coordinates include wwi 87/106 and wwii 120/168, excluding subwars|CC BY 4.0 with credit. Keep coord_source, coord_precision and confidence_level. Treat exact as a source rating and place as approximate. Never connect points into fronts|

**Front lines.** [McMaster WWI trenches and aerial photos](https://library.mcmaster.ca/wwi-trench-maps-aerial-photographs) cover local areas. [Library of Congress 1944–45 Western Europe](https://www.loc.gov/collections/world-war-ii-maps-military-situation-maps-from-1944-to-1945/about-this-collection/) includes daily maps. Check each item's rights before georeferencing and tracing. Record sheet date, control point residuals and reviewer. No commercially redistributable continuous daily WWI or WWII vector fronts across theaters were verified. Late Western Europe sheets cannot answer Eastern Front questions for 1942.

**Exclude from automation.** [GeaCron](http://geacron.com/home-es/?lang=es) open vector rights remain unclear. [Centennia](https://www.historicalatlas.com/about/) is commercial software. [Euratlas GIS terms](https://www.euratlas.net/shop/licences/licence_gis_gb.pdf) require contract review. Do not scrape, trace or mirror without explicit redistribution rights.

## Gazetteers need locations, names and dates

|Source|Observation|Use|
|---|---|---|
|[GeoNames downloads](https://download.geonames.org/export/dump/) · [Fields and terms](https://download.geonames.org/export/dump/readme.txt)|cities15000.zip measured 3,373,655 bytes and 34,302 rows. 12,363 rows in the aliases column contain U+4E00–9FFF, including Japanese. Use alternateNamesV2 language, historical flags and from/to|CC BY 4.0. Modern coordinates and administrative context. Undated aliases for retrieval only|
|[Wikidata entity](https://www.wikidata.org/wiki/Special:EntityData/Q656.json) · [Terms](https://www.wikidata.org/wiki/Wikidata:Licensing)|Q656 P1448 lists Petrograd 1914-08-31 to 1924-01-25 and Leningrad 1924-01-26 to 1991-09-06. The zh label means Saint Petersburg. P1566 includes 498817 and 536203|Structured data CC0. Disambiguate IDs and avoid assigning today's Chinese label to every Russian period|
|[Pleiades downloads](https://pleiades.stoa.org/downloads) · [Roma JSON](https://pleiades.stoa.org/places/423025/json)|8 names, 0 locations, reprPoint 12.49169,41.88987. Period URIs and confidence accompany names. Prioritize ancient Mediterranean and West Asian sites and settlements|CC BY 3.0. Keep contributors, URI, version and changes. Distinguish representative and surveyed points|
|[WHG sources](https://whgazetteer.org/api/sources/) · [Attribution](https://whgazetteer.org/api/attribution/?namespaces=gn,wd) · [Terms](https://whgazetteer.org/licenses/)|Registry rows gn 13,454,817, wd 11,459,393, pl 38,765, chgis 81,292, ohm 947,387 include duplicates, noncities and missing coordinates|CC BY 4.0 plus underlying terms. gn permits redistribution but exceeds bulk limits. Cross-reference and identify gaps. Never redistribute CHGIS through WHG|
|CHGIS and OHM|Seat relocations and Chang'an illustrate changing locations|Link CHGIS locally only. Preserve OHM node ID, name, name:zh, name:en, dates and license|

### Chinese label sampling and capacity

Python 3.11 sorted cities15000 column one as strings and drew `random.Random(42).sample(ids, 200)`. [WDQS](https://query.wikidata.org/) matched VALUES strings via wdt:P1566, with OPTIONAL exact zh and en labels and either P580 or P582 under p:P1448. Deduplicating by ID gave **160/200 linked, 97/200 (48.5%) zh, 152/200 en and 9/200 (4.5%) dated official names**. Modern candidates lack site verification and exclude zh-hans, zh-hant and GeoNames additions. Extrapolation suggests 16,600 modern Chinese candidates. Historical coverage remains unknown.

Budget 34,300 modern places and 38,800 WHG pl records, roughly 73,000 inputs before deduplication and location checks. GeoNames ID, primary name, all aliases, latitude, longitude and country code compressed to 2,825,005 bytes as gzipped UTF-8 JSON arrays. With languages, intervals, provenance and inverted indices, allow 150–300 compressed bytes per record, 5–10 MB base and 11–22 MB combined. Remeasure built files.

### Offline indexing

1. Pin the [Wikidata dump](https://www.wikidata.org/wiki/Wikidata:Database_download), GeoNames and Pleiades releases. Stream Earth P625, P31, P1566, P1584, zh/en labels and aliases. For bulk work read claims and qualifiers, retaining citations, rank, calendar and precision. Quarantine deprecated statements. Sample query below.

```sparql
SELECT ?q ?xy ?zh ?en ?prop ?name ?start ?end WHERE {
  VALUES ?q { wd:Q656 }
  ?q wdt:P625 ?xy .
  OPTIONAL { ?q rdfs:label ?zh FILTER(lang(?zh)="zh") }
  OPTIONAL { ?q rdfs:label ?en FILTER(lang(?en)="en") }
  VALUES (?prop ?value) { (p:P1448 ps:P1448) (p:P1705 ps:P1705) }
  ?q ?prop ?s . ?s ?value ?name .
  OPTIONAL { ?s pq:P580 ?start }
  OPTIONAL { ?s pq:P582 ?end }
}
```

2. Separate place, name, location, link and source. Date names and coordinates independently with language, script, precision, evidence and license. Index case, script variants and transliterations alongside originals. Adapters handle BCE, missing year zero, calendars and inclusive to half-open conversion. Periods yield broad intervals. Unknown dates grant no blanket validity.
3. Prefer cross-source IDs and verify type, period, administration and distance. Otherwise search nearby cells and aliases with precision-dependent thresholds. Separate relocated cities, ruins, modern centers and homonyms. Link predecessors and nearby sites explicitly. Never silently merge candidates.
4. Partition string tables, quantized coordinates and inverted indices by region, period and license. Share static shards across web and local clients. Append BYO locally. Filter places and positions by year before ranking contemporary names. If Chinese is missing, show the original with a marked modern equivalent. Return found:false for missing locations. Measure coordinate availability, bilingual coverage, contemporary evidence and reviewed mismatches by region and century.

## Physical geography and changing waters

|Source|Scale and limitations|Rights|
|---|---|---|
|[Natural Earth](https://www.naturalearthdata.com/downloads/) · [Terms](https://www.naturalearthdata.com/about/terms-of-use/)|110m, 50m, 10m mean 1:110 million, 1:50 million and 1:10 million. Use for global outlines, continental waters and regional coasts respectively. Even 10m lacks street detail|Public domain vectors and rasters. Preferred base|
|[ETOPO 2022](https://doi.org/10.25921/fd45-gt74)|15 arc-second continuous elevation for shelves, mountains and seas. Cannot reconstruct ancient sea level alone|Credit NOAA and verify product restrictions|
|[GEBCO](https://www.gebco.net/data-products/gridded-bathymetry-data/gebco-2022) · [Terms](https://www.gebco.net/data-products/gridded-bathymetry/terms-of-use)|2022 grid at 15 arc-seconds for bathymetry. Sounding density varies|Commercial use allowed. Credit source, disclose changes and check redistribution format|
|[SRTM](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1)|1 arc-second, about 30 meters for passes and valleys. Watch high latitudes, vegetation and buildings|Check USGS product and void fills. Exclude unclear derivatives|
|[HydroSHEDS v1](https://www.hydrosheds.org/products/hydrosheds)|3, 15 and 30 arc-second flow direction and accumulation for modern basins. Highest resolution unavailable north of 60° N|Core products permit commerce. Review redistribution agreements individually and check subproducts separately|

- **Paleocoasts.** Prefer dated regional evidence such as AWMC. Subtracting sea level from modern DEMs ignores sedimentation, uplift, subsidence and reclamation. No fine global annual series was verified.
- **Yellow River.** [1980–2020 optical and radar delta shorelines](https://zenodo.org/records/4699272) carry CC BY 4.0 per Zenodo API. Ancient diversions and redistribution rights remain unverified. Date segments, leave gaps and dash inferred courses.
- **Aral Sea.** Combine historical and incremental [JRC Global Surface Water](https://global-surface-water.appspot.com/download) assets per download instructions. Standardize season, missing observations and thresholds. Follow Copernicus terms. Annual valid pixels remain untested. Avoid extrapolation before observations.
- Date layers independently, for example political extent in 750, modern hydrography and conjectural ancient channels. Never clip ancient cities or overwrite historical coasts using modern water. Clean, shade and simplify offline. Runtime requires no QGIS.

## Delivery tiers and coverage matrix

|Tier|Contents|Release criteria|
|---|---|---|
|1 Commercially reusable base|Cliopatria interval topology, Natural Earth world and regional views, GeoNames cities and Wikidata bilingual index|Load visible dates and extent first. Include source, author, license link, changes and evidence date. Flag missing polygons and dates|
|2 Optional packs|Pleiades, Newberry, battles, reviewed OHM and physical layers. Separate AWMC, Chronas and historical-basemaps releases|Catalog by area and period. Meet ODbL derived database, BY-SA and GPL source obligations. Separate packaging cannot eliminate combined obligations. Verify before release|
|3 Local BYO|CHGIS, CShapes, MPIDR and separately licensed layers|Ship adapters only. Users obtain originals. Enforce purpose restrictions, prohibit public caches and disable restricted exports by default. NC and redistribution limits survive import|
|4 Agent queries and additions|Call list_polities and resolve_place before consulting citable evidence. Use pins for sites, arrows for movements and zones for estimated control|Record references, date, confidence and author. Dash or hatch estimates and keep them outside authoritative data. Report missing without evidence. Never fabricate precise fronts|

Choose legal boundaries, effective control, administration or military positions according to the question. Prefer a single coherent source per view. Use valid intervals before permitted snapping. Show target year, selected year and source. Flag intervening major events. Report gaps in pinned-source or exact-date mode. Show conflicting claims together without resolving them by paint order.

|Scenario|Tier 1 evidence|Tiers 2 / 3 refinement|Review or tier 4|
|---|---|---|---|
|Ancient China|Dynastic overview, Tang hit in 750, mismatch in 220|OHM Chang'an, licensed dated CHGIS prefectures and seats pending V6 checks|Three Kingdoms founding dates, frontier control, relocations, Yellow River courses|
|Classical Mediterranean / Rome|117 extent|OHM relation, AWMC 117 extent and 200 provinces, Pleiades names and periods|117 provinces, road dates, harbor changes|
|Medieval Eurasia|Interval polygons, strait missed in 1000|Chronas annual province assignments, sample local OHM separately|Steppe influence, overlapping dependencies, castles and local borders|
|Modern Europe / Balkans|1913 Bulgaria annual view|OHM dated versions, CShapes changes, MPIDR snapshots|Separate treaty effect, occupation and withdrawal|
|WWI / WWII|Different Warsaw hits in 1939 and 1942|Local OHM dates, battle points and original sheets|Daily fronts, pockets and unit routes|
|Cold War / contemporary|1962 and 2024 hits, ends 2024|Global CShapes to 2019, geoBoundaries reference years|Berlin sectors, disputed control and changes after 2024|
|Americas|1500 Aztec hit|US county changes through 2000 and separate battle points|Overlapping Indigenous lands, historical Latin American districts and colonial posts|

Freeze probes and known failures first. Build independent references by region and century. Report numerators and denominators for date hits, drawable geometry, bilingual retrieval, contemporary names and publishable rights. Row counts, window hits and nonempty area cannot establish historical accuracy.
