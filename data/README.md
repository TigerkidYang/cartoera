# CartoEra 数据底座与构建管线

本目录用于存放离线数据预处理脚本与生成的轻量级 TopoJSON 数据包。原始大型数据文件（`data/raw/`）与本地缓存（`data/cache/`）已在 `.gitignore` 中忽略。

## 分层数据源规划

| 层级 | 开源数据源 | 覆盖特点 | 用途 |
| --- | --- | --- | --- |
| 全球宏观基底 | [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps) | 全球历史关键年份 GeoJSON 切片与 `places.geojson` | 开箱即用轻量基础包 |
| 近现代逐年国界 | [CShapes 2.0 (ETH Zurich)](https://icr.ethz.ch/data/cshapes/) | 1886–2017 年逐年精确国际边界 | 一战、二战、冷战、前南解体等高频近现代史 |
| 自然地理打底 | [Natural Earth](https://www.naturalearthdata.com/) | 地形晕渲、海岸线、主要河流与湖泊 | 提供地理因果与历史空间约束 |
| 区域/细粒度插件（后续） | OpenHistoricalMap (OHM)、CHGIS、Pleiades | 特定日期演变、中国历代政区、古代地中海 | 按需拉取的专题 Data Packs |

## 离线预处理原则

- 使用 `ogr2ogr` / `mapshaper` 将原始 Shapefile / GeoJSON 统一坐标系（WGS84）、简化拓扑并压缩为轻量级 TopoJSON。
- 所有切片均记录精确的年代与数据源元信息，供渲染引擎自动生成诚实的图角注脚。
## v0.1 区域包与复现

在仓库根目录使用 Python 3.10+、Shapely 2.1+、Pillow 和 pnpm。首次运行下载源文件至忽略目录，之后可离线重建。省略 --bbox 时构建全球包，坐标依次为西、南、东、北。建议在目标图幅四周留足余量，以覆盖投影变形和画布宽高比产生的空白。

~~~sh
python data/scripts/build-pack.py --years 1350,1690,1878,1913,1919,1995 --bbox 4,33,37,54 --out data/cache/lecture
python data/scripts/build-pack.py --years 750,1812 --bbox -30,12,145,80 --out data/cache/world
pnpm build
node packages/cli/dist/index.js list-polities --year 750 --data data/cache/world
node packages/cli/dist/index.js render examples/showcase/tang-750.json --data data/cache/world -o examples/showcase/output/tang-750.png --scale 2
pnpm test
python data/scripts/test_pack.py
~~~

将输出扩展名改为 .svg 可生成内嵌地形的矢量图。讲义示例使用 lecture 包，跨洲示例使用 world 包。单包 pack.json 目前采用 GeoJSON Feature 数组，外环顺时针。polities 按年份存放 [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) 的 Name 和裁切后几何，采用 0.001° 精度。land、rivers、lakes、places 和 shade 来自 Natural Earth 50m。shade.png 是 GRAY_50M_SR_OB 的灰度 PNG Base64，origin 为从全球西北角起算的像素偏移，每度 30 像素。

先查询再使用 Name。查询吸附到距离最近的年份，距离相等时取早年。places 默认是现代地名，可额外提供 historicalName、fromYear、toYear 和来源。重名或缺失时返回 found=false。低覆盖率诊断以可见政权投影面积之和与可见陆地面积之比估算，重叠政权可能造成高估。layers.graticule 可取 0 至 1 的透明度或 false，默认 0.08。
