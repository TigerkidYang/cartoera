# CartoEra 历史地理数据普查与选型

核验日期 2026-12-26。以下是候选数据的能力，尚未集成。文件计数来自本次下载，网页声明、抽样与工程预算分别标出。动态接口会变化，发布时须冻结原件、版本、取数日期和许可快照。没有找到获准分发的版本，不代表数据不存在。

**首选 Cliopatria 做全球政权骨架，GeoNames + Wikidata 做地名索引，Natural Earth 做现代自然参照。** 这一组合可以商用并在履行署名等义务后再分发。最有价值的增量是 OHM 的特定日期、AWMC 的罗马专题、Newberry 的美国县界和 Pleiades 的古名证据。最大的空缺仍是中国历代实际控制线、同年内的战争变化和有明确年代的中文译名。

## 一、全球边界的实测上限

### Cliopatria 可以按年查询，几何按变化区间存储

- [Seshat 仓库与字段定义](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/04b4e06bb4cce4f4834a057efbd23d4453619256) · [直接下载](https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip) · [论文](https://doi.org/10.1038/s41597-025-04516-9) · [许可](https://github.com/Seshat-Global-History-Databank/cliopatria/blob/main/LICENSE.md)。CC BY 4.0，允许商用、改编和再分发，须署名、链接许可、说明修改。不要顺带打包仓库参考图。
- [Zenodo 初版](https://zenodo.org/records/13363121) 为 v0.0.1，[v0.2.2](https://zenodo.org/records/24518977) 整仓 ZIP 为 299,979,890 字节。以下统计针对 GitHub 单数据包，ZIP 47,151,553 字节，解压 GeoJSON 177,317,136 字节，ZIP SHA-256 为 `20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003`。未核到官方独立 GPKG，可在构建时自行转换。
- 13,246 行，1,644 个不同 Name。其中 POLITY 12,869 行、1,594 个不同名字，另有 RELATION 377 行。名字数不等于实体数。只用前者绘政权底色，后者结合 Components、MemberOf 表达关系。保留 Wikidata、SeshatID 和原行号。EPSG:4326，空间详略随来源变化，未验证统一比例尺或米级误差。
- POLITY 极值前 3400 至公元 2024，负数为公元前，FromYear ≤ y ≤ ToYear。逐行用 Shapely 检验，15 行几何无效。发布前隔离，修复后复查面积、孔洞、跨日界线和邻面，修复失败报 missing。无覆盖区留白，重叠返回全部候选。禁止把空白默认填入邻国。

以下为原始 POLITY 的全球有效行数与 `geometry.covers(Point(lon,lat))` 结果。坐标是测试探针，不能证明全城归属。年份相同也可能混用法理和实际控制口径。

|年份|行数|探针（经度，纬度）|命中及原始闭区间|
|---|---:|---|---|
|117|36|罗马 12.49,41.90|Roman Empire 117–126|
|220|42|洛阳 112.45,34.62 与成都 104.06,30.67；南京 118.8,32.06|前两处均 Han Dynasty 215–223；后一处 Eastern Wu 215–237。不能直接交付三国鼎立图|
|750|78|西安 108.94,34.26|Tang Dynasty 750–750|
|1000|131|博斯普鲁斯附近 28.98,41|无命中，先查海岸错位，不据此判定帝国缺失|
|1500|136|墨西哥城 -99.13,19.43|Aztec Triple Alliance 1497–1501|
|1913|86|索非亚 23.32,42.7|Kingdom of Bulgaria 1913–1915|
|1939 / 1942|93 / 82|华沙 21,52.23|Second Polish Republic 1939 / Nazi Germany 1942，均单年|
|1962|128|柏林 13.4,52.5|German Democratic Republic 1950–1972，不能据此画分区|
|2024|196|基辅 30.52,50.45|Ukraine 2014–2024，不能据此推断战线|

### OHM 的六次区域筛选

[Overpass](https://overpass-api.openhistoricalmap.org/api/interpreter) 实查。以下用上表同名探针，220 取洛阳。国家关系窗口为经度 ±5°、纬度 ±4°，城市点为各 ±0.5°。取 start_date 开头带符号整数 ≤ y 且 end_date 开头年份 > y，缺始年排除，缺终年暂视为开放。相当于粗筛年末，忽略月日和复杂日期，不能用于最终制图。1939 与 1942 共用华沙窗口。复现示例：

```overpass
[out:json];
(
 rel[boundary=administrative][admin_level=2](48.23,16,56.23,26);
 node[place~"^(town|city)$"](51.73,20.5,52.73,21.5);
);
out tags;
```

|场景|国家关系命中 / 原数|城市点命中 / 原数|实际证据|
|---|---:|---:|---|
|117 罗马|1/547|17/49|Roman Empire 0117–0118、Rome、Ostia Antica|
|220 洛阳|0/12|0/4|此法无法交付|
|750 西安|0/18|1/7|长安 0618–1378，可补点|
|1913 索非亚|10/446|1/6|保加利亚、塞尔维亚、希腊均见 8 月 10 日起的版本|
|1939 华沙|8/367|6/16|German Reich 10 月 26 日起，Warsaw 10 月 6 日起|
|1942 华沙|6/367|6/16|German Reich、Soviet Union、Warsaw，未查证军事接触线|

bbox 关系可因远处成员被选中，也会漏掉完全包住窗口且边线在外的政权。这里只验证标签，未验证闭环、点包含或全境覆盖。生产时按日重筛，保留原始日期精度，补查旧称、其他层级和无日期对象，递归取成员并拼环，再做空间相交和抽样人工核对。

[Planet](https://planet.openhistoricalmap.org/) 的 [S3 目录](https://s3.amazonaws.com/planet.openhistoricalmap.org/?prefix=planet/planet-26) 实列 planet-261225_0000.osm.pbf 共 1,482,180,319 字节。小区域先用 Overpass，大区域离线扫 PBF，先选关系再回取完整 way/node，组面后裁剪。未实跑整球，不估内存峰值。编辑历史与历史有效期分开。[版权页](https://www.openhistoricalmap.org/copyright) 默认为 CC0，逐要素及成员检查 license、source，BY 署名、BY-SA 同许可，冲突或来源不清排除。HTTP 需可识别的 User-Agent，本次默认客户端遇到 403。

### 其他全球方案

|来源与实测|时间和空间语义|发布决策|
|---|---|---|
|Chronas [省区几何](https://api.chronas.org/v1/metadata?type=g&f=provinces) 2,492 个 feature，[年度属性](https://api.chronas.org/v1/areas/750) 将末尾替换为 117、220、750、1913、1939、1942，均有 2,429 个键|Aachen 的首字段从 ROM 到 FRK、_German_Empire、_Nazi_Germany。确有更密的年度归属，不能按行号连接或当作每年重测国界。全期首末、逐年连续性、统一精度未验证|[数据许可](https://github.com/Chronasorg/chronas-api/blob/HEAD/DATA-LICENSE.md) 为 CC BY-SA 4.0，可商用同许可再发，代码 MIT。声明来源为 Wikimedia 等，未核到与 historical-basemaps 同源或直接派生的证据。独立专题，先查键差集|
|[historical-basemaps 固定树](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f/geojson)|重新枚举 `world_*.geojson` 共 59 片，排除 .qmd，前 123000 至 2012，早期有文化区。近代有 1938、1945，缺 1939、1942。places 实读 2,340 条，仅 2 条 name.zh 非空|[GPL v3](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/LICENSE)，允许商用，核清第三方权源、提供对应源和许可后独立分发。作远古和对照层，按 [已有核查](TECH_STACK.md) 保留 BORDERPRECISION|
|ETH [CShapes 2.0](https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson) 与 [欧洲版](https://icr.ethz.ch/data/cshapes/CShapes-Europe.geojson)|实读 710 / 322 行。全球 1886–2019，国家与首都，GW 日期区间，按日解析需处理时间偏移。欧洲宣传自 1816，实测 From 最小 1806、To 最大 2023，按年单独适配。两者均未验证米级精度或战时控制|[ETH 条款](https://icr.ethz.ch/data/cshapes/) CC BY-NC-SA 4.0，非商业可按条款分享，商业另授权。仅做本地可选输入|

## 二、区域与军事专题

**中国史。** [CHGIS V6 下载](https://chgis.fas.harvard.edu/data/chgis/v6/) 提供 TIME SERIES 与 1820、1911、1990 等切片入口。[Harvard CGA](https://gis.harvard.edu/china-historical-gis) 写前 221–1911，[早期项目论文](https://chgis.fairbank.fas.harvard.edu/work/docs/papers/BOL_CHGIS_Lessons_Learned.pdf) 写前 222。不能直接承诺 V6 从前 222 起每年全国县面齐备。[旧版府级时间面元数据](https://geo.nyu.edu/catalog/sde-columbia-chgis_v4_time_pref_pgn_utf/metadata) 可供理解模型，行政区、治所点、地名时间段和王朝外疆须分开。V6 限学术研究，禁止商用、转售、再分发。

[Dataverse](https://dataverse.harvard.edu/dataverse/chgis_v6) 检索 API 本次 403，V6 文件清单、字段、编码、治所数量与逐年完整度未验证。**可设计为用户下载后一次导入，尚未跑通实包。** 用户确认研究授权并选择本地包，扫描文件和图层，核对版本、字符集、CRS、主键、父级、始终年和变更类型。识别不出则展示字段映射并中止自动推断。对治所、府州面、县级点分别建时空索引，检查迁治、同名异地、空年、重叠以及与 1820、1911 切片的差异。仅保存在本机，禁上传原件、派生索引、样例和日志坐标。成图公开权需另核。

[yanhuifair/map-history](https://github.com/yanhuifair/map-history) 标 AGPL-3.0，README 明示合并地市等轮廓构造疆域。程序许可不能证明底层几何权源，拼合结果不当史料。[antvis/china-geojson](https://github.com/antvis/china-geojson) 已归档且停止提供地理数据。本轮未核到可自由再发、独立于受限底图、贯穿历代的中国精细疆域 SHP/GeoJSON。可先从 Cliopatria 分区导出，按事件逐块审订。

|资源|核到的空间与时间单位|再分发判断|
|---|---|---|
|[MPIDR / Census Mosaic](https://mosaic.ipums.org/historical-gis-datafiles)|欧洲各级行政区详略不同，其中一组为 1900、1930、1960、1990、2003；另有普鲁士、德意志帝国专题|注册、引用、非商业科研。公开再发未验证，仅授权本地使用|
|[Newberry AHCB](https://digital.newberry.org/ahcb/project.html) · [下载](https://digital.newberry.org/ahcb/downloads/index.html)|美国各州从建县沿革到 2000 年底，按变更日期重建县面；州别起点不同。优先原始详细版，区域简化后抽查飞地|下载页允许合法商业与非商业复用，明确旧包版权说明已过时。保存声明、署名并核第三方例外，可做县界包|
|[AWMC GeoJSON](https://github.com/AWMC/geodata/tree/master/Cultural-Data/political_shading) · [仓库条款](https://github.com/AWMC/geodata)|目录实见前 60、117、200 年罗马范围、200 年行省与戴克里先之后行省，另有道路、水系、岸线。117 年范围不能替代该年行省|GeoJSON 明示 ODbL 1.0，允许商用，署名、派生数据库同许可并按要求提供可获取版本。独立发布，勿推及所有 ZIP 或网站地图|
|[DARMC](https://darmc.harvard.edu/data-availability) · [罗马道路目录](https://www.arcgis.com/home/item.html?id=52e0e2f3e6c142d5b26bffd3490c697a)|目录指向 2008 版道路资料，属于古典交通线索。原站本次 403，其他古代、中世纪图层年代和下载未验证|逐层许可需人工确认，暂不分发|
|[geoBoundaries](https://www.geoboundaries.org/)|现代 ADM0–5 视国家而定，保留各层参考年与来源，地区大图用完整分辨率。不能回推古界|gbOpen 官网列 CC BY 4.0 兼容或 ODbL，逐包检查，署名并隔离同许可数据|
|[The War Atlas](https://github.com/Purcell-Analytics/war_atlas_data) · [CSV](https://raw.githubusercontent.com/Purcell-Analytics/war_atlas_data/HEAD/battles.csv)|实读 493 场战争表记录、3,010 条战役记录，其中 lat/lng 齐全 2,477 条。按 war_slug 精确匹配 wwi 为 87/106 有坐标，wwii 为 120/168，不含其他子战争键|CC BY 4.0，可署名再发。保留 coord_source、coord_precision、confidence_level，exact 仅源方分级，place 画近似点。不能串点造战线|

**战线缺口。** [McMaster 一战战壕图与航照](https://library.mcmaster.ca/wwi-trench-maps-aerial-photographs) 可查局地原图，[美国国会图书馆 1944–45 西欧军情图](https://www.loc.gov/collections/world-war-ii-maps-military-situation-maps-from-1944-to-1945/about-this-collection/) 有逐日材料。逐件核权后才可配准、描线、记录图幅日期、控制点残差和人工审核人。本次未验证可直接商用再发、跨战区连续的一战或二战逐日矢量战线。尤其不能用西欧后期图回答 1942 东线。

**不进入自动采集。** [GeaCron](http://geacron.com/home-es/?lang=es) 未验证开放矢量授权，[Centennia](https://www.historicalatlas.com/about/) 为商业地图软件，[Euratlas 商业 GIS 许可](https://www.euratlas.net/shop/licences/licence_gis_gb.pdf) 需按合同核权。未取得明确再分发授权前，不抓取、描摹或镜像产品数据。

## 三、地名库应同时回答地点、名称和时间

|来源|实测或发行说明|使用边界|
|---|---|---|
|[GeoNames 下载](https://download.geonames.org/export/dump/) · [字段和许可](https://download.geonames.org/export/dump/readme.txt)|cities15000.zip 3,373,655 字节，34,302 行。别名字段有 12,363 行含 U+4E00–9FFF 字符，含日文等，不能作中文率。另取 alternateNamesV2 的语言、历史标志和 from/to|CC BY 4.0。现代坐标与行政上下文，别名无日期时仅供检索|
|[Wikidata 实体](https://www.wikidata.org/wiki/Special:EntityData/Q656.json) · [许可](https://www.wikidata.org/wiki/Wikidata:Licensing)|Q656 的 P1448 包含 Петроград 1914-08-31 至 1924-01-25、Ленинград 1924-01-26 至 1991-09-06。zh 标签是聖彼得堡，P1566 同时有 498817 和 536203|结构化数据 CC0。多 ID 需消歧，不能把今天的中文标签给每段俄文旧名|
|[Pleiades 下载](https://pleiades.stoa.org/downloads) · [Roma JSON](https://pleiades.stoa.org/places/423025/json)|实读 8 个 names、0 个 locations，仍有 reprPoint 12.49169,41.88987。名称有时期 URI 和置信度。优先古地中海、西亚古迹和聚落|CC BY 3.0，保留贡献者、URI、版本与修改。代表点与遗址精测点分级|
|[WHG 来源 API](https://whgazetteer.org/api/sources/) · [署名接口](https://whgazetteer.org/api/attribution/?namespaces=gn,wd) · [许可](https://whgazetteer.org/licenses/)|实读注册记录 gn 13,454,817、wd 11,459,393、pl 38,765、chgis 81,292、ohm 947,387。这是 WHG 收录行数，含重复、非城市和无坐标对象|聚合库 CC BY 4.0 叠加源条款。gn 响应可再发但超批量下载上限。用作交叉索引与查漏，不能借此转发 CHGIS|
|CHGIS、OHM|前述治所迁移与长安样本补足地点随时间变化|CHGIS 只在本地关联；OHM 保留 node ID、name、name:zh、name:en 与日期、许可|

### 可复核的中文命中率和容量

Python 3.11 将上述 cities15000 第一列按字符串排序，`random.Random(42).sample(ids, 200)`，在 [WDQS](https://query.wikidata.org/) 用 VALUES 字符串经 wdt:P1566 反查，分别 OPTIONAL 精确语言 zh、en 标签与 `p:P1448` 下任一 P580 或 P582，按命中 ID 去重。**160/200 有关联，97/200（48.5%）有 zh，152/200 有 en，仅 9/200（4.5%）有时间限定正式名。** 这是现代城市 ID 的候选召回，未经同址审核，未算 zh-hans、zh-hant 和 GeoNames 增量，不能外推成古称覆盖率。等比例粗估现代中文候选约 1.66 万条，历史中文覆盖率未验证。

基础规模约 3.43 万现代地点，古典扩展以 WHG 的 3.88 万 pl 记录量级规划，两者合计约 7.3 万条输入，去重、剔除无位置后可画数量未验证。实测 GeoNames 仅取 ID、主名、全别名、纬度、经度、国家码，UTF-8 JSON 数组 gzip 为 2,825,005 字节。加入语言、区间、来源和倒排索引后，按每条压缩 150–300 字节预算，基础约 5–10 MB，两包合计约 11–22 MB，须以构建产物复测。

### 离线构建与检索

1. 固定 [Wikidata dump](https://www.wikidata.org/wiki/Wikidata:Database_download)、GeoNames 和 Pleiades 编号版。流式扫描 P625 地球坐标、P31 类型、P1566、P1584、zh/en 标签和 aliases。小样本用下面的声明级查询，批量改读 dump 的 claims 与 qualifiers，保留引用、rank、历法和时间精度。弃用声明默认隔离。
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
2. 分表存 place、name、location、link、source。名称和坐标各带独立时间、语言文字、精度、出处、许可。保留原文，另建大小写、繁简和转写检索键。公元前、无年零、日历换算和闭区间转半开区间由源适配器处理。时期词表只生成宽区间，未知时间不作全期有效。
3. 首选跨库 ID，复查地点类型、时段、行政上下文和距离。无 ID 用邻近网格与异名召回，阈值随定位精度变化。古城迁移、遗址与现代市中心、同名异地默认分实体，用前身或附近关系连接。多候选不静默合并。
4. 输出按地区、时期、许可分片的字符串表、量化坐标与名称倒排表。Web 和本地共读静态分片，BYO 只在用户设备追加。按年先筛地点和位置，再排有同期证据的名称；缺中文时显示原文加明确标记的现代对照，缺位置返回 found:false。按地区和世纪分别评估坐标可用率、双语率、同期名称率与人工误配率。

## 四、自然地理与时变水系

|来源|区域放大价值与限制|权利处理|
|---|---|---|
|[Natural Earth](https://www.naturalearthdata.com/downloads/) · [条款](https://www.naturalearthdata.com/about/terms-of-use/)|110m、50m、10m 分别是 1:1.1 亿、1:5000 万、1:1000 万。全球轮廓、洲际河湖、区域岸线依次升级。10m 仍不适合街区|站内矢量与栅格公有领域，基础包首选|
|[ETOPO 2022](https://doi.org/10.25921/fd45-gt74)|15 角秒海陆连续高程，适合大陆架、山脉与跨海背景，不能直接还原古海面|保留 NOAA 引用，分发前复核具体产品使用限制|
|[GEBCO](https://www.gebco.net/data-products/gridded-bathymetry-data/gebco-2022) · [条款](https://www.gebco.net/data-products/gridded-bathymetry/terms-of-use)|2022 版 15 角秒，海底地形优先，格距不代表测深点密度|允许商用，保留来源和修改说明，按条款核查转发形式|
|[SRTM](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1)|1 角秒约 30 米，区域山口、河谷晕渲；高纬与植被建筑影响需注意|下载时核对具体 USGS 产品及填洞来源，未核清的衍生版不打包|
|[HydroSHEDS v1](https://www.hydrosheds.org/products/hydrosheds)|核心产品有 3、15、30 角秒等规格，可提流向与汇流，北纬 60° 以上无最高分辨率。适合现代流域骨架|核心产品允许商用，重分发依技术文档专门协议逐项审核，不延伸到其他子产品|

- **古海岸**优先用 AWMC 等有地域和时期说明的岸线。现代 DEM 减海平面只能做假设情景，忽略沉积、地壳升降和围垦。未核到适用全部历史年份的全球精细逐年岸线。
- **黄河**已有 [1980–2020 三角洲光学与雷达岸线](https://zenodo.org/records/4699272)，Zenodo API 核到 CC BY 4.0。仅可回答近代河口，古代改道全程矢量及再发权未验证。分河段标证据年代，断段留白，推测路线用虚线。
- **咸海**可用 [JRC Global Surface Water](https://global-surface-water.appspot.com/download) 年度水体按年份提岸线，按下载页合并历史与新增资产，统一季节、无观测掩膜和水体阈值。遵守 Copernicus 条款，未实测逐年有效像元。早于观测期不外推。
- 每层独立显示年代，例如“政权范围 750，水系为现代参照，古河道为推测”。禁止用现代水体裁掉古城或覆写古岸线。所有投影前清洗、栅格晕渲和分级简化在构建期完成，运行期无 QGIS 依赖。

## 五、四层交付与覆盖矩阵

|层|建议内容|交付门槛|
|---|---|---|
|① 公共内置，可商用|Cliopatria 分期拓扑、Natural Earth 全球基础与区域概览、GeoNames 城市和 Wikidata 双语索引|首屏只载目标年代与范围。附原始来源、作者、许可链接、修改和证据日期。超出时域或缺面明确提示|
|② 官方按需下载|Pleiades、Newberry、战役点、逐项审核的 OHM、自然专题。AWMC、Chronas、historical-basemaps 各自独立发行|按区域与时代建清单。ODbL、BY-SA、GPL 分别落实衍生库、同许可、对应源等义务。分包本身不消除组合义务，未完成核权不发布|
|③ 用户本地 BYO|CHGIS、CShapes、MPIDR，以及取得单独授权的图层|只分发适配器，用户自行取得原包。限定用途、禁公共缓存、默认禁止受限数据导出。导入不改变 NC 或禁再发条款|
|④ AI 查询与注入|先 list_polities、resolve_place，缺失时查可引用史料。pins 标地点，arrows 标行进方向，zones 标估计控制区|记录引用、日期、置信度与作者，虚线或斜线区分，推测不回写权威库。无证据返回 missing，不生成伪精确战线|

**选层规则。** 按问题选择法理边界、控制范围、行政区或军事态势，同一画面优先整片同源。先用有效区间，再按允许的最近切片吸附并显示目标年、实际年、来源；禁止跨过重大事件无提示吸附。固定来源或精确日期模式下缺项直接报告。跨源冲突并列展示，不能靠填色顺序裁决。下表描述本次可证明的粒度，非历史真值准确率。

|场景|① 可直接提供|② / ③ 能提高到什么粒度|仍需审核或④补充|
|---|---|---|---|
|古代中国|王朝级概览，750 唐命中，220 有明显错配|OHM 长安点；授权 CHGIS 府州与治所按有效期筛选，V6 待验|三国建政时点、边疆控制、古今异址和黄河旧道|
|古典地中海 / 罗马|117 帝国范围|OHM 有当年关系，AWMC 有 117 范围和 200 行省，Pleiades 提供古名与时期|117 行省、道路通行年代、港湾变化|
|中世纪欧亚|区间政权面，1000 年海峡探针未中|Chronas 按年省区归属，局地 OHM 需另抽验|草原势力、属国重叠、城堡与地方边界|
|近现代欧洲 / 巴尔干|1913 保加利亚年级概览|OHM 有月日版本，CShapes 可查变更，MPIDR 补特定行政切片|条约生效、占领与撤军须分开|
|一战 / 二战|国家概览，1939 与 1942 华沙命中不同|OHM 局部日期、战役点与原图线索|逐日战线、包围圈、部队路径|
|冷战 / 当代|1962、2024 探针可查，主包截至 2024|CShapes 全球至 2019，geoBoundaries 按参考年补现代行政界|柏林分区、争议控制、2024 以后变化|
|美洲史|1500 阿兹特克探针命中|美国县界可按变更重建至 2000，战役点另挂|原住民重叠领地、拉美历史县级区划与殖民据点|

**验收优先级。** 先固定上述探针和已知失败样本，再按区域与世纪建立独立史料对照集。分别报告有效日期命中、几何可绘、双语检索、同期名证据及许可可发布的分子与分母。未建立独立真值集前，不把行数、窗口命中率或全球非空面积写成历史准确率。
