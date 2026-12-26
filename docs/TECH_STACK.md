# CartoEra technology plan · v0.1–v0.3

> Historical Map as Code · Research snapshot 2026-12-26 · Baseline 47d8870. At that revision the [Spec](SPEC.md), [provider](../packages/core/src/data.ts) and [renderer](../packages/core/src/render.ts) offered basic validation, abstract queries and placeholder SVG. This plan records proposed targets alongside measured files. The [data survey](DATA_SURVEY.md) supersedes the original source ranking.

**Current baseline.** The [regional builder](../data/README.md) uses Cliopatria POLITY intervals (3400 BCE–2024 CE, CC BY 4.0) and Natural Earth 50m in GeoJSON packs with raster relief. GeoNames and Wikidata are proposed indices. Keep historical-basemaps separate for comparison and prehistory, and CShapes local under applicable rights. The proposed 1914/1920 fixture tests a 1919 request across Web, CLI and MCP for identical SVG and diagnostics. Publish only cleared data. Otherwise build locally from pinned sources and show physical context and author marks publicly with a missing-border notice.

|Planned milestone|Delivery order|Release scenario|
|---|---|---|
|v0.1|Manifest and rights checks → annual query → Spec and SVG → CLI, four stdio tools and browser parity page|1919 snaps to 1920 with missing ID feedback, Chinese labels, default waters, light relief and matching SVG|
|v0.2|Expand reviewed slices and aliases, static preview editor, comparisons, regional detail, browser PNG and sharing|1830/1878/1913/1919 share extent with individual actual dates. Reproduce offline from downloaded packs|
|v0.3|Independent data plugins, interval adapters and optional high-fidelity export|Explicit source changes, unchanged snapshots with plugins disabled and no over-budget assets on first load|

## 1. Data inventory, rights and offline builds

### 1.1 historical-basemaps

The [pinned tree](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f/geojson) contains **59 slices totaling 78,470,100 bytes** across `geojson/world_*.geojson` (raw Git blobs excluding places). world_bc323.geojson represents −323 and world_100.geojson represents 100 CE. Full inventory follows.

```text
BCE  123000 10000 8000 5000 4000 3000 2000 1500 1000 700 500 400 323 300 200 100 1
CE   100 200 300 400 500 600 700 800 900 1000 1100 1200 1279 1300 1400 1492
     1500 1530 1600 1650 1700 1715 1783 1800 1815 1871 1872 1873 1878 1879
     1880 1900 1914 1920 1930 1938 1945 1960 1994 2000 2010 2012
```

- Cross-check year, filename and countries in root index.json against the [README and index notes](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/README.md). Build from actual geometry. The 1914 sample has 178 MultiPolygons with NAME, ABBREVN, SUBJECTO (ruler or self), PARTOF (e.g. cultural affiliation) and BORDERPRECISION (1 approximate, 2 medium, 3 upstream international legal certainty). Early layers include cultural areas and blank names, including the first NAME in 123000 BCE. Preserve attributes. Exclude unnamed or unclassified areas from known polities and show unknown precision. Key by source, version, year and row. Review cross-year links independently of names.
- Draft [places.geojson](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/geojson/places.geojson) contains 2,340 Points. Excluding missing, null and empty strings gives name 2,220, inhabitedSince 70, inhabitedUntil 6, wikidata 269 and name.zh 2. Settlement dates cannot validate names. Identical coordinates can represent different periods. Never backfill ancient names with modern Chinese labels.
- The root [LICENSE](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/LICENSE) contains GPL v3. Third-party rights and map output scope remain unresolved. Manage separately, check provenance, retain notices and license, disclose changes and provide editable corresponding source and build scripts. Separate hosting leaves obligations intact. Review code, derivatives and maps independently.

### 1.2 CShapes 2.0 fields and dates

The [ETH download page](https://icr.ethz.ch/data/cshapes/) describes global 1886–2019 and European coverage from 1816, independent states and dependencies and GW/COW coding. The [2018 manual](https://icr.ethz.ch/data/cshapes/CShapes-2.0_Codebook.pdf) ends in 2017 and lists statename, startdate, enddate, status, ruledby and b_def. Avoid hardcoding the earlier [architecture](ARCHITECTURE.md) cutoff of 2017.

- Global [CSV](https://icr.ethz.ch/data/cshapes/CShapes-2.0.csv) has 710 rows from minimum gwsdate 1886-01-01 to maximum gwedate 2019-12-31. [GeoJSON](https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson) also has 710 records with cntry_name, area, capname, caplong, caplat, gwcode, gwsdate/gwedate, gwsyear/gwsmonth/gwsday, gweyear/gwemonth/gweday and cap_geom. CSV the_geom corresponds to GeoJSON geometry. Do not assume COW, dependency status or ruler fields.
- The first US GeoJSON start is `31.12.1885 23:00:00` but split fields and CSV give 1886-01-01. Assemble Gregorian dates from integers and reconcile against CSV independently of host time zones. Verify adjacent periods for each code meet on successive days before converting inclusive ends to half-open intervals. Report gaps and overlaps. For annual requests use January 1 with an explicit date note. Intra-year changes require separate dates.
- [Europe GeoJSON](https://icr.ethz.ch/data/cshapes/CShapes-Europe.geojson) has 322 records, minimum From 1806 and maximum To 2023, plus Id, Holder, Name, Status, Area, Capital, capital_geom and centroid_geom. Extrema differ from advertised coverage and cannot establish continuity. Verify each year in a dedicated adapter.

**Source transitions.** ETH specifies [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Free hosting alone cannot establish NC compliance. Cliopatria replaces the earlier historical-basemaps default. Only authorized noncommercial configurations should prioritize global GW intervals for 1886–2019 and revert outside that range. Record changes per panel. Return missing inside gaps. Never splice countries or switch pinned sources. Keep credits, paper citations, licenses and modification notes. Share adaptations alike and seek separate commercial rights.

**Annual selection.** Minimize distance over installed usable years, preferring earlier ties. Reject year 0 and increment negative years for distance across eras. Flag nearest endpoints OUT_OF_RANGE. Select before name lookup and never change year on misses. Return requestedYear, resolvedYear, snapped, source, packVersion and missing. Reserve nearestYear as a compatibility alias. Historical-basemaps examples include 1917 → 1914, 1919 → 1920 and −221 → −200. Print `1919 · Borders: ~1920 (historical-basemaps)`, removing ~ for exact matches. Return NO_DATA without inventing years.

### 1.3 Physical layers and extensions

|Source|Recommendation and distribution limits|
|---|---|
|Natural Earth [terms](https://www.naturalearthdata.com/about/terms-of-use/) · [downloads](https://www.naturalearthdata.com/downloads/) · [grayscale relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/)|Public domain vectors and rasters. Plan 110m global land, coasts, lakes and major rivers, 50m regional and clipped 10m thematic data. m means million scale denominator. Preserve versions and mark modern reference layers. Never force historical borders to modern coasts|
|[OHM](https://www.openhistoricalmap.org/copyright) + [PMTiles](https://docs.protomaps.com/pmtiles/)|Default CC0. Check feature license tags for BY, BY-SA and credits. Parse start_date/end_date and uncertainty offline into regional period tiles. PMTiles packages data. Adapters decode, deduplicate and stitch. Test Range 206, Content-Range and cross-origin reads. Avoid transparent archive recompression and fall back to small shards|
|[CHGIS V6](https://chgis.fas.harvard.edu/data/chgis/v6/)|Free academic research only. No commerce, resale or redistribution. Authorized local imports by administrative level and period. Never upload derived indices or public samples|
|[Pleiades](https://pleiades.stoa.org/downloads)|Use numbered classical JSON releases. Keep authors, entry URI, version and changes under CC BY 3.0. Date names and locations separately and indicate representative point precision|
|[Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) · [GeoNames](https://www.geonames.org/export/)|Combine CC0 structured entities and qualified names with credited, version-checked CC BY modern aliases and coordinates. Index separately and combine at query time. Exclude images, encyclopedia text and restricted content|

Bucket names by normalized hash prefix. Preserve original, language, ID, alias and coordinate intervals, source and evidence. Match exactly after NFC, whitespace and stable case normalization. Review script variants and translations. Filter dates before stable evidence and ID sorting. Warn on undated candidates. Return found:false and candidates for ambiguity. Scope supplied coordinates to this map.

### 1.4 Reproducible offline packs

1. Pin URL, commit or release date, SHA-256, license, credit and redistribution status in data/. Keep originals in raw/ and intermediates in cache/. Block unknown licenses, digest changes and schema drift. Use QGIS for offline inspection only.
2. Confirm source CRS before converting to EPSG:4326 with [ogr2ogr](https://gdal.org/en/stable/programs/ogr2ogr.html). Sample axis order, repair invalid geometry, extract polygons and record area changes, empty faces and antimeridian features. Test D3 spherical winding against GeoJSON right-hand rules to prevent inverted fills.
3. Build whole-slice topology in [mapshaper](https://github.com/mbloch/mapshaper) with weighted Visvalingam and keep-shapes, then quantize to TopoJSON. Alternatively script [topojson-server](https://github.com/topojson/topojson-server) and topojson-simplify. Simplify once. Start at 1e5 quantization. Increase detail until boundary error ≤1 px, key islands survive and shared edges meet. Clip buffered common-grid tiles afterward and verify IDs and seams.
4. Record source/version, year or interval, bbox, LOD, object key, bytes, digest, license and relative URL in a small manifest. Query names before loading geometry. Publish content-hashed shards before manifests. Retain old versions and let CLI read identical local manifests.

|Budget|Targets and fallback|
|---|---|
|First map|Gzip JS/CSS 300 KiB, manifest and annual index 50 KiB, 110m physical base 200 KiB, annual borders 400 KiB and light relief 200 KiB total 1,150 KiB. Include HTML within 1.2 MiB. Lazy editor separately ≤250 KiB|
|Later requests|Name buckets ≤64 KiB, visible 50m regional shards ≤512 KiB. Split by layer then region. Keep full databases out of npm and initial load. Report font and WASM transfers separately|
|Deployment|Uncompressed base ≤200 MiB, files ≤10 MiB. Report raw and gzip bytes in CI, verify network transfers after deployment and block overages|

## 2. Pure TypeScript cartography

Hosts load read-only data asynchronously. Extend HistoricalDataProvider with loadGeometry/loadPhysical. Have prepareMap resolve queries into a snapshot and synchronous renderMapSvg(spec, snapshot) return SVG, dimensions and diagnostics. Use objects, numbers and strings only. Exclude fs, path, DOM, Canvas, resvg, system font lookup and implicit networking. Pin data, themes, metrics and projections across hosts.

### Projection and composition

- Restore faces with [topojson-client](https://github.com/topojson/topojson-client) feature and stroke shared mesh once. Use [d3-geo](https://d3js.org/d3-geo/projection) geoPath for SVG and geoNaturalEarth1 globally. At absolute center latitude ≥60° or with poles, rotate geoAzimuthalEqualArea to center. For broad midlatitude regions in one hemisphere use geoConicEqualArea with parallels at 1/6 and 5/6 of latitude span. Otherwise center azimuthal equal-area. Exclude high-latitude Mercator and load d3-geo-projection for special cases.
- Fit the union of targets across panels using the complement of the largest longitude gap. Rotate the central meridian. Densify bbox edges, split west > east windows and use Sphere globally. Reserve title, legend, credits and 15% padding before fitExtent, clipExtent and SVG clipPath. Require bbox if all targets fail and list partial misses. Reject zero spans and nonfinite parameters.
- Preserve years order and maximize usable area per cell over column counts, preferring fewer columns on ties. Share projection, scale, palette and legend. Clip, date and credit each panel. Invert scale endpoints locally, multiply geoDistance by mean Earth radius and choose 1/2/5 × 10ⁿ km. Label reference latitude. Explain omission on excessive global distortion or inversion failure.

### Layers, relief and labels

editorial-atlas uses warm paper and subdued color, editorial-brief improves grayscale contrast and dark-presentation strengthens light strokes and text. Draw sea and land, relief, translucent polity fills, waters, borders, additions, labels and margins. Default terrain on. Explicit rivers overrides terrain inheritance. Rank river widths and mask fills with lakes. Use lower adjacent precision for shared edges and dash approximate or unknown boundaries.

|Relief option|Trade-offs|
|---|---|
|Original v0.1 vector default proposal|Low-pass Natural Earth grayscale, quantize luminance, remove specks and vectorize offline. Project together and test 6–12% opacity. Flexible extents but limited detail and potential polygon growth|
|Fixed raster|Embed preprojected grayscale PNG via image only for matching projection, rotation, extent and dimensions. Otherwise use tonal bands. Stretching latitude-longitude grids into Albers misaligns them|
|v0.3 dynamic raster proposal|Shared pure TS inverse pixel sampling and bilinear interpolation with host decoding and PNG encoding. Preserves ridges at memory and time cost. Benchmark 2400×1600 first|

Use userSpaceOnUse 45° hatch patterns or dashed outlines with estimated/disputed keys. Sample long arcs via geoInterpolate and split date-line jumps. Use projected quadratic Beziers with normal curvature offsets for short paths. Orient triangular heads on final tangents and clear symbols. Prefix duplicate IDs by panel. Generate legends from visible layers. Show year, source, version and required credit. Include full attribution and licenses in SVG metadata, downloads and PNG sidecars.

**Label layout.** Precompute widths, line heights and tracking. Allow one em plus margin for unknown CJK. Reserve title, legend, symbols and footer. Place subjects, capitals and remaining labels by stable ID within priority. Use planar polylabel inside the largest visible face for concavity and holes. Try eight pin directions. Index padded boxes on a 64 px grid, checking all covered cells and frame bounds. Try short names, leaders and hiding minor items. Warn on subject failures. Benchmark RBush for density. Avoid random forces and device metrics.

Keep warnings as string[] alongside warningDetails during migration. Move all hosts to structured diagnostics.warnings in the next contract.

```json
{"code":"LABEL_HIDDEN","severity":"warning","panel":0,"featureId":"pin-3","path":"layers.pins[3]","message":"All positions occupied","hint":"Enlarge the canvas or shorten the label"}
```

Check TIME_SNAPPED, MISSING_POLITY, LABEL_CLIPPED, MISSING_GLYPH and proposed LOW_COVERAGE below 10% target bounding area. Sort by panel, path and code. Fix precision, attribute order and IDs. Exclude timestamps and randomness.

### High-resolution PNG and CJK

- Use [@resvg/resvg-js](https://github.com/thx/resvg-js) in Node CLI/MCP for 2×/4× PNG. Disable system fonts for reproducible builds, pass fontFiles and default family and log digests. Pin binaries and test installation per platform. One 1200×800 RGBA buffer at 4× costs about 58.6 MiB plus encoding. Cap at 16 MP and reject or warn on downscaling.
- Web export uses self-contained SVG Blob → Image.decode → Canvas.drawImage → toBlob. Revoke object URLs after download. Embed fonts since page fonts may disappear in standalone images. Avoid external references and canvas taint. Limit system fonts to previews. Browser antialiasing varies.
- Optionally lazy-load @resvg/resvg-wasm in a Worker with CLI font bytes. npm 2.6.2 unpacked measured about 2.41 MiB excluding fonts. Measure transfer separately. Match versions and test glyphs, patterns, clipping and opacity against fixed-environment PNGs.
- Start with static [Noto CJK](https://github.com/notofonts/noto-cjk) SC weights. Verify OFL, credit and reserved names per file. Offer full fonts on demand. Subset frequent and example glyphs offline into WOFF2 for web and verified TTF/OTF for resvg. Generate metrics from matching versions. Check cmap before export, suggest extensions for traditional, variant and rare characters and reject missing glyphs in strict mode. Retain editable text. Explain size and search costs for optional outlines.

## 3. Spec, CLI and MCP

Build on [SPEC.md](SPEC.md). The v0.1 plan uses core Zod 4 strictObject and unions for exclusive year/years and fit/bbox, deriving TS types. Generate versioned input Draft 2020-12 with [z.toJSONSchema](https://zod.dev/json-schema) and compare in CI. Apply defaults after validation. Check closure, intersections, years and availability separately. Retain validateSpec issue paths.

Share [yaml](https://eemeli.org/yaml/) configuration across hosts. Require one YAML 1.2 document, unique keys, no custom tags or alias expansion. Parse JSON strictly and check duplicate keys separately. Proposed limits are 256 KiB, depth 32 and 12 panels. Require finite in-range coordinates, normalized padding [0,0.5), positive integer sizes and closed zones with three distinct points. Allowlist colors and styles, escape XML text and attributes and reject raw SVG, external URLs and layer paths.

Proposed CLI uses node:util.parseArgs with validate, render, list-polities and resolve-place, file or stdin, --data, --format svg/png, --scale, --out and --json. Reserve stdout for results and stderr for diagnostics. Suggested exits are 0 success, 2 invalid input, 3 insufficient data and 4 export failure.

Use local MCP stdio with protocol-only stdout. The [official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) v2 design separates @modelcontextprotocol/server. Prefer v2 for new work while retaining the pinned @modelcontextprotocol/sdk 1.x adapter used here with shared business logic and contract tests. Return structuredContent with short summaries and isError on failure.

|Tool|Input|Target result|
|---|---|---|
|list_polities|year, region? (bbox)|Year metadata, source and intersecting polity IDs/names. Distinguish empty results from absent packs|
|resolve_place|name, year?|found, place or missingReason, candidates and [lon,lat]|
|validate_spec|spec object, optional reference checks|valid, issues and warnings without drawing|
|render_map|spec, format?, scale?|Dimensions, diagnostics and bounded inline output or controlled URI. Optional PNG image content|

Query polities and places, validate and render. Prefer pins.coords. Resolve arrow endpoints against unique local pins before gazetteer lookup. Never guess coordinates or write additions to providers. Restrict MCP writes to configured output with server-generated IDs and prohibit arbitrary path access.

## 4. Planned static playground

- Vite, Preact, CSS Modules and variables support desktop columns and narrow editor/preview tabs. Start with textarea. Lazy-load [CodeMirror 6](https://codemirror.net/) YAML/JSON and lint on focus. Map issues to node spans. Debounce 200 ms, validate and render in a Worker, discard stale sequence numbers and mark retained previews stale.
- Fetch manifests relative to import.meta.env.BASE_URL. Deduplicate by year, viewport and LOD. Cancel via AbortController. Keep three recent slices in memory LRU and digest-keyed IndexedDB with memory fallback on quota failure. Revalidate manifests and cache hashed assets long-term. Offer local file import.
- Share canonical JSON → UTF-8 → fflate deflate → base64url → #v1= with data version and theme. Limit streamed inflation to 256 KiB and revalidate. Target ≤2,000 characters, otherwise offer Spec download. Length varies. Recipients need matching rights and anyone holding the link can read it.
- Default to copying a prompt with Schema, IDs and missing rules and pasting back a Spec. Opt-in browser BYOK requires confirmation of domain, fields and cost. Keep keys in memory only, excluding hashes, caches, build variables and logs. Use copy only when CORS or provider policy blocks browser keys.
- Build apps/web/dist with cleared shards in CI. Survey limits were 25 MiB per asset on preferred [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) root and ≤1 GB per site with soft 100 GB/month bandwidth on [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) under /cartoera/. Check commercial restrictions. Restore hash state and test subpaths, cold starts, 404s and cache upgrades. Free hosting depends on quotas.

## 5. Engineering and acceptance

Keep pnpm@12.30.1, ESM, strict NodeNext and .js imports. Emit JS and declarations via tsc, externalize CLI/MCP native dependencies and split Web via Vite. At survey time [Vite 8](https://registry.npmjs.org/vite/8.4.6) required Node 20.19+ or ≥22.12 and [Vitest 5](https://registry.npmjs.org/vitest/5.1.2) excluded Node 20. Pin Node 22.22.2 for development and CI with built-package smoke tests on Node 20.

Proposed GitHub Actions PR sequence uses frozen install, Biome check, pnpm build, pnpm typecheck, Vitest, browser smoke and budgets. The baseline lacked a test script. Current pnpm test uses Node's test runner. Publish static files only from verified stable branches. Trigger offline builds manually and use small redistributable pinned fixtures for offline PRs.

|Layer|Acceptance criteria|
|---|---|
|Units and contracts|BCE, ties, range errors, date changes, homonyms, missing packs, invalid rings, YAML aliases and XML characters. Compare years, paths and misses across hosts|
|Geometry and layout|180° crossings, poles, holes, multipolygons, enclaves, dense Chinese and multiple years. No NaN, single shared strokes, clear legends, complete footnotes and stable warnings|
|SVG and PNG|Pin data, fonts, engine and canvas. Compare SVG strings and diagnostics in Vitest. Linux resvg baselines with initial pixelmatch ≤0.1% differences and zero missing critical glyphs. Upload expected, actual and diff on failure. Review before updating|
|End to end|Playwright editing, sharing, offline cache, PNG and subpaths. Test each stdio tool. Compare browser geometry and text without cross-platform PNG byte equality. Exclude Node built-ins, native libraries and DOM calls from core|

## 6. Recommended stack and decisions

|Module|Preference|Reason|Fallback trigger|
|---|---|---|---|
|data/|GDAL + mapshaper + TopoJSON|Offline correction, shared arcs and annual access|topojson-server for complex quantization, PMTiles for dense regions|
|@cartoera/core contracts|Zod 4 + JSON Schema|Shared runtime and type definitions|Ajv if external schema takes precedence|
|@cartoera/core maps|d3-geo + topojson-client + SVG strings|Portable editable output without DOM|d3-geo-projection for special projections|
|Labels and fonts|Fixed metrics + grid + polylabel|Repeatable and debuggable|RBush after density benchmarks|
|@cartoera/cli|parseArgs + yaml + resvg-js|Few dependencies and batch export|Commander for complex commands|
|@cartoera/mcp|@modelcontextprotocol/server + stdio|Local query and render reuse|@modelcontextprotocol/sdk v1 for legacy clients|
|apps/web|Vite + Preact + CodeMirror 6 + CSS Modules|Static hosting and lazy editor|textarea for simplicity, resvg-wasm for precision|
|Quality and release|tsc + Vitest + Biome + Playwright + Actions|Independent type, contract and visual checks|ESLint for custom AST rules|

### Top 5 risks

1. **Mixed licenses.** Allowlist by distribution context. Scan output and caches for NC, restricted and unknown data.
2. **False time precision.** Derive coverage from files, validate dates by format, lock slices and sources and reconcile queries, footnotes and export metadata.
3. **Inversion or misalignment.** Share projections and check baselines and areas for date lines, winding, enclaves and raster alignment.
4. **CJK gaps and drift.** Pin font digests, metrics and ordering. Preflight coverage and rerun visual tests after font changes.
5. **Transfer and memory.** Budget app, slices and fonts separately. Cancel stale requests, limit parallel decoding and export pixels and measure actual transfers before release.

### Decisions for maintainers and users

|Decision|Recommended default|Trade-off|
|---|---|---|
|Commercial public packs|Audit for commerce and isolate CShapes for noncommercial use|Academic-first releases require separate builds, credits and terms|
|Terrain detail or weight|Original proposal favored vector tonal bands|Dynamic raster adds sampling, memory and cross-host testing|
|Bundled Chinese fonts|Common subset and downloadable full fonts|Full bundles improve offline coverage but increase transfer and maintenance|
|High-fidelity Web PNG at launch|SVG first, v0.2 Canvas, v0.3 optional WASM|Earlier CLI parity brings forward WASM, font and Worker loading costs|
