# CartoEra 技术栈规划 · v0.1–v0.3

> Historical Map as Code · 2026-12-26 调研快照 · 基线 47d8870。本文是实施建议。现有 [Spec](SPEC.md)、[数据接口](../packages/core/src/data.ts) 和 [渲染器](../packages/core/src/render.ts) 只提供初步校验、查询抽象和占位 SVG。下文体积、阈值均为待测目标。

**首发先打通一张可追溯的地图。** 用 1914 和 1920 两片验证 1919 年请求，在 Web、CLI、MCP 比较同一份 SVG 与诊断。公共站只发布许可已核准的数据。历史包未获放行时，本地从固定版本构建，公开演示仅显示自然底图与用户标注，明确报告缺少历史边界。

| 版本 | 交付顺序 | 放行样例 |
|---|---|---|
| v0.1 | 数据清单与许可检查 → 单年查询 → Spec 与 SVG → CLI、stdio 四工具、浏览器同构测试页 | 1919 吸附至 1920，缺失 ID 有反馈，中文标注、默认水系和轻地形可见，三端 SVG 一致 |
| v0.2 | 扩充审核通过的切片与别名，上线静态编辑预览，加入多图、区域细节、浏览器 PNG、分享 | 1830/1878/1913/1919 共享视野，各自显示实际年份，断网可用已下载包复现 |
| v0.3 | 独立数据插件、时间区间适配器、可选精排导出 | 更换数据源须显式选择，禁用插件后默认图快照不变，超预算资源不进入首屏 |

## 1. 数据家底、授权和离线构建

### 1.1 historical-basemaps

按 [固定提交的文件树](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f/geojson) 枚举 `geojson/world_*.geojson`，共 **59 片、78,470,100 字节**（Git blob 原始大小之和，未含地名）。文件名 `world_bc323.geojson` 对应 −323，`world_100.geojson` 对应公元 100。完整清单如下。

```text
BCE  123000 10000 8000 5000 4000 3000 2000 1500 1000 700 500 400 323 300 200 100 1
CE   100 200 300 400 500 600 700 800 900 1000 1100 1200 1279 1300 1400 1492
     1500 1530 1600 1650 1700 1715 1783 1800 1815 1871 1872 1873 1878 1879
     1880 1900 1914 1920 1930 1938 1945 1960 1994 2000 2010 2012
```

- [README 与索引说明](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/README.md) 中的根目录 `index.json` 可交叉检查 year、filename、countries。构建以实际几何为准。抽查 1914 有 178 个 MultiPolygon，字段为 NAME、ABBREVN、SUBJECTO（统治方或自身）、PARTOF（文化归属等）、BORDERPRECISION（1 近似、2 中等、3 上游标为国际法确定）。早期图层可能含文化区和空名，前 123000 年首条 NAME 为空。保留原始属性，空名或未分类区域不当作已知政权，精度缺失按未知显示。切片内 ID 用来源、版本、年份和原行号组合，跨年关联另维护审核表，不能按同名合并。
- [places.geojson](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/geojson/places.geojson) 是草稿。实查 2,340 个 Point，按属性既非 null/缺失也非空串计，name 2,220、inhabitedSince 70、inhabitedUntil 6、wikidata 269、name.zh 2。居住期不能证明名称有效期，重复坐标也可能表示不同时期。禁止把现代中文名自动回填为古称。
- 根 [LICENSE](https://github.com/aourednik/historical-basemaps/blob/2bc211ee968eef5706857a171e68c199ae47c80f/LICENSE) 是 GPL v3 文本。未据此确认所有第三方贡献的权利链或地图输出的许可边界。按 GPL 数据包独立管理，分发前核查来源、保留声明和许可、标明改动，提供对应可修改源数据与构建脚本。单独托管本身不能消除义务，代码、派生数据和成图分别审查。

### 1.2 CShapes 2.0 的实际接口

[ETH 下载页](https://icr.ethz.ch/data/cshapes/) 标全球 1886–2019、欧洲自 1816，涉及独立国与属地及 GW/COW 两种编码口径。[2018 说明书](https://icr.ethz.ch/data/cshapes/CShapes-2.0_Codebook.pdf) 写到 2017，列 statename、startdate、enddate、status、ruledby、b_def 等。故 [架构文档](ARCHITECTURE.md) 的 2017 不能直接作截止常量。

- 实读全球 [CSV](https://icr.ethz.ch/data/cshapes/CShapes-2.0.csv) 共 710 行数据，最小 gwsdate 为 1886-01-01，最大 gwedate 为 2019-12-31。[GeoJSON](https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson) 也有 710 条属性记录。该下载使用 cntry_name、area、capname、caplong、caplat、gwcode、gwsdate/gwedate、gwsyear/gwsmonth/gwsday、gweyear/gwemonth/gweday、cap_geom。CSV 的 the_geom 对应 GeoJSON 的 geometry。不要假定有 COW、属地状态或宗主字段。
- 首条美国记录 GeoJSON 起始串为 `31.12.1885 23:00:00`，拆分字段和 CSV 均指 1886-01-01。用整数年月日组装公历日期并与 CSV 对账，禁止依赖宿主时区解析。先校验同一代码相邻期末与次日起点，再将确认含末日的区间转为左闭右开，重叠与断档输出报告。只给年份时建议取 1 月 1 日，脚注明示日期，不能承诺反映年内所有变化。
- [欧洲 GeoJSON](https://icr.ethz.ch/data/cshapes/CShapes-Europe.geojson) 另有 322 条属性记录，From 最小 1806、To 最大 2023，另含 Id、Holder、Name、Status、Area、Capital、capital_geom、centroid_geom。极值与网页口径不同，不能推断全域连续覆盖。另建适配器，逐年验证后再开放。

**接续规则**　ETH 明列 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)，免费托管无法证明使用符合 NC。默认全期用已审核的 historical-basemaps。仅在获准的非商业配置中，1886–2019 优先用全球 GW 区间，范围外回到前者，分面记录来源变更。区间内缺项返回 missing，禁止逐国拼接。要求固定来源时不切换。独立保存署名、论文引用、许可及修改说明，分享改编数据遵循相同许可，商用另获授权。

**统一时间选择**　对离散包按已安装且可用的年份求最小距离，等距取较早者。拒绝年 0，计算距离时将负年加一以跨过纪元。超范围按最近端点并警告 OUT_OF_RANGE。先确定切片再查名字，缺失不能触发换年。返回 requestedYear、resolvedYear、snapped、source、packVersion、missing；nearestYear 如有需要仅作 resolvedYear 的兼容别名。1917 → 1914，1919 → 1920，−221 → −200。图角写 `1919 · Borders: ~1920 (historical-basemaps)`，精确命中去掉波浪号。无可用切片返回 NO_DATA，绝不伪造年份。

### 1.3 自然底图和扩展包

| 来源与核验入口 | 建议和分发边界 |
|---|---|
| Natural Earth [条款](https://www.naturalearthdata.com/about/terms-of-use/) · [下载](https://www.naturalearthdata.com/downloads/) · [灰度晕渲](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) | 站内矢量与栅格为公有领域。110m 全球陆地、海岸线、湖泊、主要河流，50m 区域按需，10m 只裁专题区。m 表示百万比例尺分母。保留来源版本，注明现代自然地理参照，不能用现代岸线强裁历史边界。 |
| [OHM](https://www.openhistoricalmap.org/copyright) + [PMTiles](https://docs.protomaps.com/pmtiles/) | 默认 CC0，逐要素检查 license 标签的 BY、BY-SA 等例外并保留署名。离线解析 start_date/end_date 与不确定日期，按区域和时期生成矢量瓦片。PMTiles 仅负责封装，适配器解码、去重、拼边后送入核心。部署实测 Range 返回 206、Content-Range 与跨域读取，禁止整档透明重压缩，失败退回小分片。 |
| [CHGIS V6](https://chgis.fas.harvard.edu/data/chgis/v6/) | 学术研究免费，禁止商业使用、转售及再分发。仅提供获授权用户本地导入方案，按行政层级与时段检索，不上传派生索引或公开测试样本。 |
| [Pleiades](https://pleiades.stoa.org/downloads) | 古典世界优先用编号 JSON 发布版，按 CC BY 3.0 保留作者、条目 URI、版本与修改说明。分别保存名称与位置的年代证据，代表点标明精度。 |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) · [GeoNames](https://www.geonames.org/export/) | 前者取 CC0 结构化实体与带限定符的名称，后者按 CC BY 署名并核对下载包版本，补现代别名与坐标。分源建索引，查询时组合，避免把图片、百科正文或受限数据混入。 |

古今地名索引按规范化名称的哈希前缀分桶，保留原文、语言、实体 ID、别名有效期、坐标有效期、来源和证据。NFC、空白归一、固定大小写规则后精确匹配，简繁及译名用审核别名表。先过滤年代，再按证据和 ID 稳定排列。无时间证据仅给候选并警告，重名不擅选，返回 found:false 与 candidates。用户提供的坐标只作用于当前图。

### 1.4 可重建的离线数据包

1. 在 data/ 固定下载 URL、提交或发布日期、SHA-256、许可、署名及再分发状态，原件进 raw/，中间件进 cache/。许可未知、摘要变化或字段漂移阻止发布。QGIS 只用于离线目检。
2. [ogr2ogr](https://gdal.org/en/stable/programs/ogr2ogr.html) 确认源 CRS 后转 EPSG:4326，经纬顺序抽样核验，修复无效几何，拆出多边形，记录修复前后面积、空面和跨日期线对象。专测 D3 球面环方向与 GeoJSON 右手规则差异，防止小国填满全球。
3. 同片全量面一起经 [mapshaper](https://github.com/mbloch/mapshaper) 构拓扑、加权 Visvalingam 简化并 keep-shapes，再量化导出 TopoJSON。备选 [topojson-server](https://github.com/topojson/topojson-server) + topojson-simplify 脚本化控制，二选一避免重复简化。从量化 1e5 试起，以目标画幅边界误差 ≤1 px、保留重点岛屿和共享边无裂缝为门槛，超限升档。先简化再按共同网格带缓冲裁片，保留原 ID，拼接检查接缝。
4. 生成小 manifest，逐项记录 source/version、year 或区间、bbox、LOD、对象键、字节数、摘要、许可与相对 URL。名称目录与几何分离，先查目录再取图。静态资源名含内容哈希，先上传分片后更新清单，旧版保留供复现。CLI 支持从本地目录读取相同清单。

| 预算项 | 建议上限与超限处理 |
|---|---|
| 首次单图传输 | gzip 后应用 JS/CSS 300 KiB、清单与单年目录 50 KiB、110m 水陆 200 KiB、单年边界 400 KiB、轻地形 200 KiB，合计 1,150 KiB，含 HTML 总目标 ≤1.2 MiB。编辑器延迟加载另计 ≤250 KiB。 |
| 后续请求 | 地名桶 ≤64 KiB，50m 区域片 ≤512 KiB，按视窗加载。超限先拆层再拆区域，禁止整库打入 npm 或首屏。字体、WASM 单独显示实际下载量。 |
| 部署产物 | 基础站未压缩 ≤200 MiB、单文件 ≤10 MiB。CI 同时报原始与 gzip 字节，发布后用网络面板核实传输量，超限阻止发布。 |

## 2. 纯 TypeScript 制图核心

入口层通过异步 provider 加载只读数据。扩展现有 HistoricalDataProvider，以独立 loadGeometry/loadPhysical 方法提供几何。新增 prepareMap 解析查询、生成数据快照，再由同步 renderMapSvg(spec, snapshot) 返回 SVG、尺寸及诊断。核心只操作对象、数值和字符串，禁止 fs、path、DOM、Canvas、resvg、系统字体查询与隐式网络。所有端锁定同一数据、主题、字体度量和投影参数。

### 投影与构图

- [topojson-client](https://github.com/topojson/topojson-client) 的 feature 还原面，mesh 提取共享边只画一次。[d3-geo](https://d3js.org/d3-geo/projection) 的 geoPath 生成 SVG。全球用 geoNaturalEarth1。区域中心绝对纬度 ≥60° 或包含极点时用旋转至中心的 geoAzimuthalEqualArea，中纬同半球东西宽区用 geoConicEqualArea，标准纬线取纬度跨度的 1/6 与 5/6 处。其余区域用中心等面积方位投影。高纬禁止墨卡托，特殊投影再按需引入 d3-geo-projection。
- fit 取全部目标、全部面板的几何并集范围，找最大经度空隙的补弧，旋转中央经线后拟合。bbox 对四边加密采样，跨日界线建议允许 west > east 并拆窗，整世界用 Sphere。先扣标题、图例、来源及默认 15% 留白，再 fitExtent，最后 clipExtent 和 SVG clipPath。目标全缺失则要求 bbox，部分缺失列清单。零跨度或非有限参数拒绝输出。
- 多年代按 years 顺序列举列数，选每格有效地图面积最大的网格，平局取较少列。共享投影、比例、色阶和图例，每格独立裁剪、标年、注源。比例尺在指定位置反投影两端，以 geoDistance 乘地球平均半径，选 1/2/5 × 10ⁿ km，标注局部参考纬度。全球畸变过大或逆投影失败时省略并说明。

### 图层、晕渲与标签

三套主题共用固定绘制顺序。editorial-atlas 默认暖纸底与低饱和色，editorial-brief 提高黑白打印区分度，dark-presentation 加粗浅色线与文字。依次绘制海陆、地形、半透明政权填色、湖河、边界、注入层、标签和页边。terrain 默认开，rivers 显式值优先，否则随 terrain。河流按等级控制线宽，湖面遮住面填色。共享边取相邻两方较低精度，未知或近似边界使用虚线。

| 晕渲途径 | 取舍 |
|---|---|
| v0.1 默认矢量明暗带 | 离线对 Natural Earth 灰度晕渲低通、分为少量亮度级、去小斑块并矢量化。运行时同投影绘制，透明度从 6–12% 试印。任意视野可用，细节有限，须防碎面爆量。 |
| 固定画幅栅格 | 离线预投影灰度 PNG，以 image 嵌入。只在投影、旋转、范围和尺寸匹配预设时使用，否则回退明暗带。经纬栅格直接拉伸到 Albers 会错位。 |
| v0.3 动态栅格 | 共享纯 TS 逆投影采样器，按像素反查原图并双线性插值，入口负责解码与 PNG 编码。可保留山脊细节，增加内存与耗时，先测 2400×1600。 |

zones 用 userSpaceOnUse 的 45° 斜线 pattern 或虚线轮廓，图例标为估算/争议。箭头以 geoInterpolate 采样长程弧线并切断日期线跳变，短程用投影平面二次 Bézier，曲率控制法线偏移。箭头尖端按末段切线画三角形，避开点符号。重复 ID 加面板前缀。图例按实际图层生成，来源压缩为年份、来源、版本，完整署名和许可证随 SVG metadata、下载包与 PNG 旁车文件交付，必要署名保留在图面。

**标签布局**　优先使用预计算字宽、行高和字距表，未知 CJK 暂按一字宽并留安全边。为标题、图例、点符号和页脚先占位。主角、首都、其他标注依次放置，同级按固定 ID 排序。多边形首选最大可见面的内部点，用平面 polylabel 处理凹面与孔洞。点位按固定八方向试排。用 64 px 均匀网格索引加边距的文字矩形，检查所有覆盖格和画框。失败依次尝试短名、引线、隐藏低优先项，主角失败必须报警。高密度时基准比较 RBush，避免随机力导向及设备相关测量。

现有 warnings 为 string[]，迁移期同发 warningDetails，下一契约版本切为结构化 diagnostics.warnings 并同步三端。例：

```json
{"code":"LABEL_HIDDEN","severity":"warning","panel":0,"featureId":"pin-3","path":"layers.pins[3]","message":"候选位置均被占用","hint":"放大画幅或缩短标签"}
```

自检覆盖 TIME_SNAPPED、MISSING_POLITY、LABEL_CLIPPED、MISSING_GLYPH、目标包围框占地图区不足 10% 的 LOW_COVERAGE。按面板、路径和代码排序。固定数字精度、属性顺序和 ID，禁用时间戳及随机值。

### 高清 PNG 与 CJK

- CLI/MCP 在 Node 入口用 [@resvg/resvg-js](https://github.com/thx/resvg-js)，按目标宽度输出 2×/4× PNG，禁系统字体，显式传 fontFiles 和默认字体族，记录字体文件摘要。锁平台二进制，CI 分平台试装。1200×800 的 4× 单个 RGBA 缓冲约 58.6 MiB，另需编码内存，建议上限 16 MP，超限拒绝或降档并提示。
- Web 首选自包含 SVG Blob → Image.decode → Canvas.drawImage → toBlob。下载完成释放对象 URL。字体须内嵌到用于导出的 SVG，页面字体加载完成无法保证独立图片可见。禁外链以免污染画布。系统字体仅供快速预览，跨浏览器抗锯齿可能不同。
- 精排可懒加载 @resvg/resvg-wasm，Worker 注入与 CLI 相同字体字节。实查 npm 2.6.2 解包约 2.41 MiB，另计字体，不能拿它作网络传输量。锁定两端相同版本并实测字形、pattern、裁剪和透明度，仍以固定环境 PNG 为基准。
- 建议选 [Noto CJK](https://github.com/notofonts/noto-cjk) 的 SC 静态字重起步，核对所选文件 OFL、署名与保留名称。完整字库按需安装，离线按常用字和示例用字分片，Web 用 WOFF2，resvg 用已验证的 TTF/OTF，字宽表从同版字体生成。导出前检查 cmap，繁体、异体和生僻字缺失时提示加载扩展包，严格模式拒绝缺字成图。保留可编辑 text，必要时另供转曲版并提示不可检索及体积增加。

## 3. Spec、CLI 和 MCP

以 [SPEC.md](SPEC.md) 为基础。v0.1 在 core 用 Zod 4 strictObject 和联合类型表达 year/years、fit/bbox 各选一，推导 TS 类型。通过 [z.toJSONSchema](https://zod.dev/json-schema) 输出输入侧 Draft 2020-12，构建时生成版本化 schema，CI 比较差异。默认值在通过输入校验后统一补齐。闭环、自交、年份与数据可用性等另做语义校验，不能仅靠生成的 Schema。保留 validateSpec 的 issues 路径。

入口共享 [yaml](https://eemeli.org/yaml/) 解析配置，YAML 1.2 单文档、拒绝重复键和自定义标签、禁别名展开；JSON 用严格解析，另查重复键。建议限制输入 256 KiB、深度 32、最多 12 面板。经纬度有限且在范围内，padding 归一至 [0,0.5)，尺寸正整数。zones 至少三个不同点并闭环。只收白名单颜色与样式，转义 XML 文本和属性，不接受原始 SVG、外部 URL 或文件路径作为图层。

CLI 用 node:util.parseArgs，提供 validate、render、list-polities、resolve-place。支持文件和 stdin，--data 指定本地包，--format svg/png、--scale、--out 和 --json。stdout 只输出请求内容，stderr 写诊断。退出码建议 0 成功、2 输入错误、3 数据缺失导致无法构图、4 导出失败。

MCP 走本地 stdio，stdout 专用于协议。[官方 TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) 已将 v2 服务端拆至 @modelcontextprotocol/server，新实现优先 v2。若宿主要求旧版，固定 @modelcontextprotocol/sdk 1.x 适配器，同一套业务函数与契约测试。工具通过 structuredContent 返回结果，附短文本摘要，失败标记 isError。

| 工具 | 输入 | 输出约定 |
|---|---|---|
| list_polities | year, region?（bbox） | 年份元数据、来源与相交政权 id/name 列表，空集与缺包区分 |
| resolve_place | name, year? | found、place 或 missingReason、candidates，坐标顺序 [lon,lat] |
| validate_spec | spec 对象，可选检查数据引用 | valid、issues、warnings，不绘图 |
| render_map | spec, format?, scale? | 尺寸、diagnostics、小图内联或受控资源 URI，PNG 可返回 image 内容，限制响应体大小 |

调用顺序为查政权与地名、校验、渲染。pins.coords 优先于名称查询，箭头端点先查本图唯一点名，再查地名库。未解析不猜坐标。注入不写回 provider，不参与底库查询。MCP 仅可写配置的输出目录，资源 ID 由服务生成，禁止任意路径读写。

## 4. 静态 Playground

- Vite + Preact + CSS Modules 和 CSS 变量，桌面双栏、窄屏编辑/预览切换。首屏 textarea，聚焦后懒载 [CodeMirror 6](https://codemirror.net/) 的 YAML/JSON 与 lint，解析节点范围映射 issues。编辑防抖 200 ms，Worker 运行校验和渲染，用请求序号丢弃旧结果。保留上次有效预览并标明过期。
- fetch 相对 import.meta.env.BASE_URL 加载清单，按年份、视野、LOD 去重请求，AbortController 取消旧任务。内存 LRU 保留最近三片，IndexedDB 按摘要缓存，配额不足退回内存。清单重新验证、带哈希资源长期缓存。无服务器时用文件选择器导入本地包。
- 分享用规范 JSON → UTF-8 → fflate deflate → base64url → #v1=。附数据版本和主题，解压分块限制 256 KiB，重新校验。目标 URL ≤2,000 字符，超出提供下载 Spec。压缩片段不能保证固定短链，接收方须有相同数据权限，链接持有者可读内容。
- 默认复制含 Schema、可用 ID 和缺失规则的 Prompt，用户粘回 Spec。BYOK 仅作为显式开启的浏览器直连选项，确认目标域、发送字段与潜在费用。密钥只存内存，禁止写入 hash、缓存、构建变量和日志。提供方不支持 CORS 或不允许浏览器密钥时只保留复制流程。
- CI 构建 apps/web/dist，预置已核准分片。首选 [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) 根路径，单资源上限 25 MiB。备选 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) 项目路径 /cartoera/，站点 ≤1 GB、软带宽 100 GB/月，注意商业用途限制。两端均用 hash 恢复状态，部署前测子路径、冷启动、404 和缓存升级。零成本以免费额度内静态托管为前提。

## 5. 工程化与验收

沿用 pnpm@12.30.1、ESM、strict、NodeNext 和内部 .js 后缀。库用 tsc 输出 JS 与声明，CLI/MCP 保留原生依赖外置，Web 由 Vite 拆包。调研时 [Vite 8](https://registry.npmjs.org/vite/8.4.6) 要求 Node 20.19+ 或 ≥22.12，[Vitest 5](https://registry.npmjs.org/vitest/5.1.2) 不支持 Node 20。建议开发与 CI 固定 Node 22.22.2，另跑 Node 20 的已构建包冒烟，避免无意提高运行时下限。

GitHub Actions 在 PR 冻结安装依赖，依次执行 Biome check、pnpm build、pnpm typecheck、Vitest、浏览器冒烟与预算检查。当前根目录没有 test 脚本，新增测试后接入。发布作业只从通过检查的稳定分支上传静态目录。离线数据流水线独立手动触发，普通 PR 用可再分发的小型固定夹具，不依赖上游在线。

| 检查层 | 必测内容与通过条件 |
|---|---|
| 单元与契约 | BCE、等距、越界、日期切换、重名、缺包、无效环、YAML 别名、XML 特殊字符。CLI、MCP 与 Web 对相同输入返回相同年份、错误路径及缺失项。 |
| 几何和版式 | 跨 180°、极区、带孔多面、飞地、密集中文、多年代。检查无 NaN、共享边单描、图例不盖标签、脚注齐全，告警快照稳定。 |
| SVG 和 PNG | 固定数据、字体、引擎和画幅，Vitest 比较 SVG 字符串及诊断。固定 Linux 环境 resvg 出基准图，pixelmatch 初设差异像素比例 ≤0.1%，关键文字区域另作零缺字断言。失败上传基准、实际和差分图，人工复核后才更新。 |
| 端到端 | Playwright 验证编辑、分享还原、断网缓存、下载 PNG 与子路径；本地 stdio 客户端逐工具验证。浏览器比较几何和文本，跨平台不要求 PNG 字节相同。检查核心依赖图无 Node 内置模块、原生库或 DOM 调用。 |

## 6. 推荐栈与决策

| 包/模块 | 首选 | 理由 | 备选及触发条件 |
|---|---|---|---|
| data/ | GDAL + mapshaper + TopoJSON | 离线校正、共享弧、按年取数 | 复杂量化改 topojson-server；密集区域另做 PMTiles |
| @cartoera/core 契约 | Zod 4 + JSON Schema | 类型与运行时共享定义 | 外部 Schema 成为主契约时用 Ajv |
| @cartoera/core 制图 | d3-geo + topojson-client + SVG 字符串 | 不依赖 DOM，同构且可编辑 | 专题投影按需加 d3-geo-projection |
| 标签与字体 | 固定度量表 + 网格 + polylabel | 顺序可复现、调试简单 | 密集图经测量后换 RBush |
| @cartoera/cli | parseArgs + yaml + resvg-js | 依赖少、可批量高清导出 | 子命令复杂后引入 Commander |
| @cartoera/mcp | @modelcontextprotocol/server + stdio | 本地复用查询与渲染 | 旧客户端适配 @modelcontextprotocol/sdk v1 |
| apps/web | Vite + Preact + CodeMirror 6 + CSS Modules | 静态部署、编辑器独立加载 | 简版原生 textarea，精排按需 resvg-wasm |
| 质量与发布 | tsc + Vitest + Biome + Playwright + Actions | 类型、契约和视觉分别验收 | 需要自定义 AST 规则时评估 ESLint |

### Top 5 风险

1. **许可混装**。构建按分发场景设允许清单，扫描最终目录及缓存，阻断 NC、禁止分发和未知来源泄漏。
2. **时间精度虚高**。从文件计算覆盖，按格式校验日期，锁定实际切片与来源。查询、脚注、导出元数据三处对账。
3. **几何翻转或错位**。对日期线、环方向、飞地和栅格投影做基准图与面积检查，复用同一投影参数。
4. **中文缺字与标签漂移**。锁定字体摘要、度量和排序，预检覆盖，字体变化必须重跑视觉回归。
5. **静态资源和内存超限**。应用、单片、字体分别设限，取消旧加载，限制并行解码与导出像素，发布前测实际传输量。

### 需要主管与用户确认

| 决策 | 建议默认值 | 选择另一方案的代价 |
|---|---|---|
| 公共包是否支持商业场景 | 按可商用目标审计，CShapes 仅限独立非商业配置 | 若优先学术场景，需分别维护发行物、署名和授权说明 |
| 地形优先保细节还是保轻量 | 默认矢量明暗带 | 动态栅格增加采样、内存和三端一致性测试 |
| 中文字体随包范围 | 常用子集加可下载完整字体 | 全量随包改善离线首用覆盖，增加下载量及版本维护 |
| Web 是否首发精排 PNG | 首发 SVG，v0.2 Canvas，v0.3 按需 WASM | 若提前要求与 CLI 对齐，需提前承担 WASM、字体与 Worker 加载成本 |
