# Building CartoEra data packs

The offline builder selects [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) intervals for each requested year and clips them against [Natural Earth](https://www.naturalearthdata.com/) land. Preserve Cliopatria attribution, the [CC BY 4.0 license](https://creativecommons.org/licenses/by/4.0/) and a description of changes. Natural Earth physical layers are public domain.

The [data survey](../docs/DATA_SURVEY.md) covers future gazetteers, regional sources and local imports. Keep historical-basemaps separate under GPL terms. CShapes and CHGIS require authorized use. QGIS, ogr2ogr and mapshaper are offline tools only. TopoJSON is a planned distribution format.

## Reproduce the regional packs

Run from the repository root with Python 3.10+, Shapely 2.1+, Pillow and pnpm. Install workspace dependencies with pnpm install first. The initial download populates ignored data/raw/. Rebuild offline afterward. Keep generated packs in ignored data/cache/. Supply `--bbox west,south,east,north` in degrees. The default and maximum extent is `-180,-85,180,85`. Progress goes to stderr. The summary on stdout lists distinct polity name counts and polygon counts by year, the output path and file size.

Conical and azimuthal projections can expose land beyond the requested box near the upper corners. The builder extends Natural Earth land, lakes, rivers and shaded relief by 15 degrees on each side, capped at 180 degrees east or west and 85 degrees north or south. Places use the same padding. Battles, polity clipping and declared coverage keep the original box. Use `--pad 0` to disable padding or increase it (for example, `--pad 25`) for unusually wide panels. No fixed margin covers every projection and aspect ratio.

~~~sh
python data/scripts/build-pack.py --years 1350,1690,1878,1913,1919,1995 --bbox 4,33,37,54 --out data/cache/lecture
python data/scripts/build-pack.py --years 750,1812 --bbox=-30,12,145,80 --out data/cache/world
pnpm build
node packages/cli/dist/index.js list-polities --year 750 --data data/cache/world
node packages/cli/dist/index.js render examples/showcase/tang-750.json --data data/cache/world -o data/cache/tang-750.png --scale 2
pnpm test
python data/scripts/test_pack.py
~~~

Use .svg for vector output with embedded terrain. The lecture series uses lecture and the intercontinental examples use world.

## Historical data and attribution

Keep the following credits, links and change descriptions with distributed packs.

- [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The builder filters [cities15000.zip](https://download.geonames.org/export/dump/cities15000.zip) and indexes modern names, ASCII forms and undated aliases. Population is modern. The builder also streams [alternateNamesV2.zip](https://download.geonames.org/export/dump/alternateNamesV2.zip) from the same cache for selected city IDs. It keeps historical and dated names plus Chinese, English, Arabic and Russian variants. The attribution is GeoNames (CC BY 4.0). Only dates parseable at year resolution supply temporal bounds. Undated historical aliases do not establish a period label.
- [Pleiades contributors](https://pleiades.stoa.org/downloads), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The builder joins the [legacy places and names CSV snapshots](https://atlantides.org/downloads/pleiades/dumps/) by place ID, splits transliterations and keeps representative points with coverage intersecting at least one requested year. Missing endpoints are open. Follow a record ID such as [520985](https://pleiades.stoa.org/places/520985) for contributors and evidence. Broad attestation ranges can contain gaps.
- [The War Atlas Open Dataset](https://thewaratlas.co/data), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The builder selects geolocated rows from [battles.csv](https://github.com/Purcell-Analytics/war_atlas_data) and renames fields. The tested snapshot spans 1763–2026 with uneven coverage.

[CartoEra curated names](curated/historical-names.json) use the project MIT license. Explicit links take priority. Otherwise the builder merges a unique settlement with matching normalized name within 5 km or matching Pleiades geographic context within 8 km. Archaeological sites remain separate unless explicitly linked. Automatic matches are provisional. A nearby modern city does not establish continuous settlement. The main point remains the modern city center for linked records. Check `classicalSites` for separate Pleiades points. Stari Ras uses the fortress location. Dated labels are editorial preferences at year resolution, including selected periods of use and conventional transitions such as [Constantinople](https://www.etymonline.com/word/Constantinople). They do not establish exclusive usage or continuous settlement. Undated labels remain searchable. All curated periods stay together for cross-era queries.

Use `--no-pleiades` or `--no-battles` to skip those downloads. The default `--event-window 5` stores battles within five years of any requested slice. Increase it when building for wider searches. CLI `list-events --year 1917 --window 0 --data data/cache/enriched-test` and MCP `list_events` with `{"year":1917,"windowYears":0}` search the pack only. Preserve the cached inputs for reproducible rebuilds since upstream snapshots change.

## Pack format

pack.json stores GeoJSON Feature arrays with clockwise exterior rings. polities groups clipped geometries and original Name values by year at 0.001° precision. Natural Earth 50m supplies land, rivers, lakes and shade. shade.png holds Base64 grayscale PNG data from GRAY_50M_SR_OB. Its origin is a pixel offset from the global northwest corner at 30 pixels per degree.

Query before using Name. Nearest-year ties favor the earlier slice. Modern place records can carry historicalName, fromYear, toYear and source. Missing or ambiguous names return found=false. Coverage compares summed projected visible polity area with visible land area. Overlaps can inflate the ratio. layers.graticule accepts false or opacity from 0 to 1, default 0.08.

## Optional split packs

Add `--split` to the builder command and choose a fresh output directory. Pass that directory or its `manifest.json` to `--data` or `CARTOERA_DATA`. A directory containing both formats defaults to `pack.json` for compatibility. The manifest retains all available years for nearest-year selection. The CLI and MCP load individual `polities/<year>.json` files, places, events, terrain and vector layers on first access. Keep all files together. Restart the MCP server after replacing a pack.

Treat loaded data as immutable. When editing geometry, replace the geometry object and use a new provider for a changed dataset. The renderer retains projected paths for up to eight viewport configurations with weak references to the geometry.

## Polity lookup

Rebuild packs to include [polity aliases](curated/polity-aliases.json) as metadata. Keys are canonical slice names. An exact normalized name takes precedence over aliases. The CLI accepts `list-polities --name Tang --year 750 --data data/cache/world` and MCP accepts an optional `query`. A shared alias returns all matching names with an ambiguity reason. Highlights skip ambiguous matches and report candidates. Older packs still support normalized canonical lookup.

## Global Multi-Era Starter Pack

Run `python data/scripts/package-release-pack.py` from the repository root to build the 64 split slices, include [credits](scripts/ATTRIBUTION.md) and write the USTAR gzip and SHA256SUMS.txt to `data/cache/release-pack/`. Use `--reuse-split` only to repackage the same generated chunks. The compact profile simplifies individual features at 0.08 degrees and averages relief in five-pixel blocks. Use a regional build for fine detail.

To reproduce v0.4.0, retain the [input snapshots](scripts/release-inputs-v0.4.0.txt) in `data/raw/` and use Python 3.11.2, Shapely 2.1.2 and Pillow 12.2.0. Verify the listed hashes before rebuilding. Live upstream dumps and Wikidata labels can change. The archive uses sorted entries, fixed permissions and zero timestamps. Compare the result with the CLI catalog before uploading.
