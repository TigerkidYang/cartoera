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
