# Building CartoEra data packs

The offline builder selects [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) intervals for each requested year and clips them against [Natural Earth](https://www.naturalearthdata.com/) land. Preserve Cliopatria attribution, the [CC BY 4.0 license](https://creativecommons.org/licenses/by/4.0/) and a description of changes. Natural Earth physical layers and modern places are public domain.

The [data survey](../docs/DATA_SURVEY.md) covers future gazetteers, regional sources and local imports. Keep historical-basemaps separate under GPL terms. CShapes and CHGIS require authorized use. QGIS, ogr2ogr and mapshaper are offline tools only. TopoJSON is a planned distribution format.

## Reproduce the regional packs

Run from the repository root with Python 3.10+, Shapely 2.1+, Pillow and pnpm. Install workspace dependencies with pnpm install first. The initial download populates ignored data/raw/. Rebuild offline afterward. Keep generated packs in ignored data/cache/. Supply `--bbox west,south,east,north` in degrees. The default and maximum extent is `-180,-85,180,85`. Progress goes to stderr. The summary on stdout lists distinct polity name counts and polygon counts by year, the output path and file size.

Conical and azimuthal projections can expose land beyond the requested box near the upper corners. The builder extends Natural Earth land, lakes, rivers and shaded relief by 15 degrees on each side, capped at 180 degrees east or west and 85 degrees north or south. Places, polity clipping and declared coverage keep the original box. Use `--pad 0` to disable padding or increase it (for example, `--pad 25`) for unusually wide panels. No fixed margin covers every projection and aspect ratio.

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

## Pack format

pack.json stores GeoJSON Feature arrays with clockwise exterior rings. polities groups clipped geometries and original Name values by year at 0.001° precision. Natural Earth 50m supplies land, rivers, lakes, places and shade. shade.png holds Base64 grayscale PNG data from GRAY_50M_SR_OB. Its origin is a pixel offset from the global northwest corner at 30 pixels per degree.

Query before using Name. Nearest-year ties favor the earlier slice. Modern place records can carry historicalName, fromYear, toYear and source. Missing or ambiguous names return found=false. Coverage compares summed projected visible polity area with visible land area. Overlaps can inflate the ratio. layers.graticule accepts false or opacity from 0 to 1, default 0.08.
