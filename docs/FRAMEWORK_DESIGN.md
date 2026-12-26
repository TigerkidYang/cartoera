# CartoEra 框架架构与抽象设计

**状态**　设计提案，基线为 `main@4eee1c0`。下文接口和 YAML 是目标契约，当前可用性见第 9 节。文中 `demo/*` 与切片年份组合仅作测试夹具，不能据此推断数据覆盖或史实。

**核心决策**　把一张地图分成可审阅的事实选择、可替换的视觉配方和一次性的画幅输入。一次查询生成可锁定的切片引用，一次编译生成带证据和布局的绘制计划。替换主题可以引起文字重新排版，不能改变年份、政权身份、路线节点或证据等级。下文用七节描述调研和六个单元，另列边界总图与迁移清单。

## 1. 行业参考与取舍

| 体系与一手资料 | 可验证的机制 | CartoEra 采用方式与应避免的做法 |
| --- | --- | --- |
| Grammar of Graphics 的 [ggplot2 layer](https://ggplot2.tidyverse.org/reference/layer.html)、Vega-Lite [Mark](https://vega.github.io/vega-lite/docs/mark.html) 与 [Config](https://vega.github.io/vega-lite/docs/config.html) | layer 分开数据、映射和几何，可继承全局映射。mark 可简写为类型或展开为对象，config 提供跨图默认值 | 用 `kind: retreat` 同时选线、头和图例，展开时仅改宽度。不要让模型为每条路线复制完整绘制参数，也不要把事实推断藏在视觉编码中 |
| MapLibre [Layers](https://maplibre.org/maplibre-style-spec/layers/)、[Expressions](https://maplibre.org/maplibre-style-spec/expressions/)、[Sprite](https://maplibre.org/maplibre-style-spec/sprite/) | source 可被多个有序图层引用。symbol 的 layout 处理图标与文字放置，paint 处理外观。图集索引让 `icon-image` 按名引用资源 | 同一拓扑生成面、边、标签，符号 ID 编译为 SVG defs。借用有限的 get、match、coalesce 语义，暂不开放任意表达式或自由重排证据层 |
| Mermaid [Flowchart](https://mermaid.js.org/syntax/flowchart.html) 与 [Theming](https://mermaid.js.org/config/theming.html) | 节点 ID 与显示文字可分离，classDef 复用样式，base 主题可经 themeVariables 派生颜色 | 路线引用稳定点 ID，主题只传令牌。避免用第几条边作覆写键或把 CSS 选择器暴露给 AI |
| QGIS [栅格渲染](https://docs.qgis.org/latest/en/docs/user_manual/working_with_raster/raster_properties.html) 与 [矢量渲染](https://docs.qgis.org/latest/en/docs/user_manual/working_with_vector/vector_properties.html)、[CartoCSS](https://cartocss.readthedocs.io/en/latest/styling_concepts.html) | hillshade 可设光照参数，categorized、graduated、rule-based 分别表达类别、分级和条件，CartoCSS 可按 zoom 分组 | 离线固定光照，运行期控制混合。城市种类与等级分开，按输出尺度选规则。避免把交互缩放级别或桌面工程文件当作印刷尺寸 |
| 专业制图 [Axis Maps 视觉层级](https://www.axismaps.com/guide/visual-hierarchy) 与 [Natural Earth 分档数据](https://www.naturalearthdata.com/downloads/) | 对比和显著性组织阅读顺序，地理数据有 1:110m、1:50m、1:10m 三档 | 先保主角、事件和关键地名，再配低对比地形。共享弧统一化简，避免各面分别简化导致裂缝。数据档位不代表历史精度 |

例如 MapLibre 可写 `["coalesce",["get","name:zh-Hans"],["get","name:zh"],["get","name"]]`。这些键是源数据约定，规范不保证存在，空串也不等同 null。导入时先清空白、映射语言键，再按有效期筛选。直接对现代瓦片做回退无法证明古名。

### 五条设计原则

1. **语义优先，默认可见。** AI 只需写对象和关系，编译器可导出每个默认值及其来源。
2. **身份、时间和证据独立于表现。** ID 负责引用，名称负责阅读。查无记录保持缺失，作者注入单独记账。
3. **组合有边界。** 底图决定画什么，主题决定视觉尺度，样式决定画法。每个覆写字段只有一条优先链。
4. **扩展是版本化的数据。** 新视觉资产通过可验证的描述符加入，实例不能上传脚本。新增几何算法须显式升级能力版本。
5. **确定性结果可复查。** 锁定依赖、稳定排序、统一字体度量。机器收到路径和修复选项，读者看到不可隐藏的来源和不确定性。

## 2. 框架边界与资产归属

```text
构建期 data/   原始数据 → 校勘、拓扑化、分档、地名索引 → 带版本清单的静态包
                                    ↓ 宿主选择并装载
Web / CLI / MCP   YAML 或 JSON → 实例 Spec      内置资产 + 已注册扩展 → 冻结快照
                                  ↓                         ↓
@cartoera/core     解析版本 → 规范化 → 校验引用 ←──────────────┘
                                  ↓
                   Query → 锁定切片 → 取几何与名称 ─┐
                   Inject → 校验作者几何与来源 ─────┴→ 分画幅事实集
                                                        ↓
                   投影与分档 → 语义配方与令牌 → 排版 → RenderPlan → SVG
                         各阶段 ─────────────→ diagnostics + 来源脚注
宿主                展示 / 保存 SVG / CLI 转 PNG / MCP 返回修订建议
```

| 领域 | 框架内置资产 Built-in | 可插拔资产 Packs | 实例输入 Spec |
| --- | --- | --- | --- |
| 底图 | 图层顺序、投影和 LOD 选择、四个预设 | 新预设与物理数据包 | preset、开关、阈值、古岸线引用 |
| 数据 | 查询协议、吸附排序、拓扑解码 | 边界切片、索引、来源与许可 | 时间、范围、优先源、锁 |
| 语言 | 回退算法、双语排版、限定词 | 有效期名表、译名、字体度量 | locale、languages、label |
| 原语 | 面、点、线、区的语义及几何算法 | 符号、路线配方、纹理 | 对象、端点、途经点、作者估算 |
| 样式 | 令牌结构、三套主题、证据保护 | 主题与受限矢量描述符 | theme、paletteSlot、style |
| 版面 | 插槽、避让器、比较网格 | 主题间距与字号，未来的槽位模板 | 标题、图例位置、列数 |
| 诊断 | 代码、严重度、路径、出处 | 包声明覆盖、精度与署名 | 可修订的字段，不能关闭事实警告 |

宿主负责解析 YAML、网络、缓存、文件和字体装载。核心仅接受普通值和注入的异步 provider。查询结束后，`compile(resolved, snapshot, metrics) → RenderPlan` 与 `emitSvg(plan) → string` 均同步纯计算。计划保存面板投影参数、裁切框、有序图元、文字框、图例样本和证据引用。图例与正文共享已解析样式。禁止序列化 provider、函数和运行环境路径。

## 3. 单元一 · 底图与自然地理

```ts
type Id = string
type LonLat = [lon: number, lat: number]
type BBox = [west: number, south: number, east: number, north: number]
type ReliefKind = "hillshade" | "hypsometric" | "contour"
interface Physical {
  land: boolean
  ocean: boolean
  coastline: boolean
  relief: { enabled: boolean, intensity: number, type: ReliefKind }
  rivers: { enabled: boolean, maxRank: number }
  lakes: boolean
  graticule: boolean
  paleoCoastline?: { pack: Id, slice: Id, mode: "overlay" | "replace" }
}
type Basemap = Partial<Omit<Physical, "relief" | "rivers">> & {
  preset?: Id
  relief?: Partial<Physical["relief"]>
  rivers?: Partial<Physical["rivers"]>
}
```

| preset | 陆、海、岸 | relief 类型及强度 | 河流最大等级 | 湖、经纬网 |
| --- | --- | --- | --- | --- |
| physical-atlas（默认） | 全开 | hillshade 0.22 | 2 | 开、关 |
| clean-minimal | 全开 | 关 | 关 | 关、关 |
| terrain-heavy | 全开 | hypsometric 0.55 | 4 | 开、关 |
| monochrome-print | 陆、岸 | contour 0.30 | 2 | 开、开 |

```yaml
theme: dark-presentation
basemap:
  preset: physical-atlas
  relief: { type: contour, intensity: 0.32 }
  rivers: { enabled: true, maxRank: 3 }
  paleoCoastline: { pack: demo/coasts, slice: c1, mode: overlay }
```

预设只保存完整 Physical 值。关停填色仍保留裁切掩膜，`monochrome-print` 只选便于印刷的图层，纯灰度由主题提供。河流导入时统一为 1 最重要，保留 rank ≤ maxRank 的正整数等级。强度 [0,1] 乘主题混合系数，0 不生成图元。晕渲使用离线分级明暗面，分层设色使用高程带，等高线使用带高程的线，运行期不解 DEM。缺可选资源跳过并报 `LAYER_UNAVAILABLE`，显式要求的古岸线缺失则失败。

**组合顺序**　海 → 陆 → 地形 → 经纬网 → 政权填色 → 区域纹理 → 河湖 → 岸线 → 边界 → 路线 → 点 → 标签 → 图饰。古岸线 overlay 在现代岸线上方用区别线型和年代图例。replace 必须有完整同期陆海掩膜，更新岸线和水陆裁切，禁止据此重写政权几何。现代水系与古岸线冲突时标出参考期并警告。

**尺度**　先以低精度范围求视窗，再按中心局部 km/px 选档，建议 ≥10、≥2、其余分别取 110m、50m、10m（分母以百万计）。缺档记录实际档位，不插值伪造细节。离线对共享弧一次化简并保留连接点。全球默认 Natural Earth，区域用按中心及纬度跨度配置的 Albers，极区用极地 Lambert 等面积，不提供高纬 Mercator。跨日界线先按视窗中心展开再切割投影。


## 4. 单元二 · 时间、数据与边界

坐标遵循 [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946) 的 WGS84 十进制度，经度在前，有限值范围 ±180、±90。bbox 南小于北，西大于东表示跨日界线。TopoJSON 变换解码后进入此坐标系。时间统一按前推公历处理，历史纪年 -1 后接 1，无 0 年。内部将负年加一转天文年计算闰日和距离，不依赖 JS Date。日期用带可选负号、至少四位年的字符串，如 `"-0221-03-01"`。导入其他历法须记录原历、换算依据和精度。

```ts
type Time = { year: number, date?: never, years?: never }
  | { date: string, year?: never, years?: never }
  | { years: [number, ...number[]], date?: never, year?: never }
type Instant = number | string
type Policy = "snap" | "strict" | "preferSource"
type Precision = "exact" | "approximate" | "disputed"
interface Source {
  id: Id
  version: string
  citation: string
  license: string
  attribution: string
}
interface Slice {
  id: Id
  at: Instant
  valid?: [string, string]  // 已有证据支持的半开日期区间
  coverage: BBox
  source: Source
  contentId: string
}
interface DataPack {
  id: Id
  version: string
  crs: "OGC:CRS84"
  capabilities: ("borders" | "places" | "names" | "physical" | "coasts")[]
  slices: Slice[]
  resources: { id: Id, slice: Id, format: "topojson" | "json", lod?: number }[]
}
interface Lock { pack: Id, version: string, slice: Id, contentId: string }
interface Selection extends Lock {
  requested: Instant
  resolved: Instant
  snapped: boolean
  source: Source
  reason: "match" | "nearest" | "preferred" | "locked"
}
interface Query {
  at: Instant
  bbox?: BBox
  timePolicy?: Policy
  sources?: Id[]
  lock?: Lock
}
interface Polity { id: Id, names: NameEntry[], geometryId: Id, precision: Precision }
interface Place { id: Id, names: NameEntry[], coords: LonLat, source: Source }
type Lookup<T> =
  | { found: true, selection: Selection, value: T }
  | { found: false, reason: "missing" | "ambiguous" | "coverage" | "lockMismatch",
      candidates?: Id[] }
interface DataProvider {
  manifest: DataPack
  listPolities(q: Query): Promise<Lookup<Polity[]>>
  resolvePlace(nameOrId: string, q: Query): Promise<Lookup<Place>>
  load(selection: Selection, resource: Id): Promise<unknown>
}
```

```yaml
years: [-221, -206, 1]
timePolicy: preferSource
sources: [demo/atlas, demo/alternate]
region: { bbox: [100, 25, 122, 42] }
layout: { mode: comparison, columns: 3 }
```

### 同一个选择器供查询与绘制使用

1. 每个时间单独求解，years 保持作者顺序，拒绝重复、零、分数与非法日期。按能力、覆盖和可用资源过滤。sources 是有序包 ID 白名单，省略按注册快照中的固定默认表。默认每画幅一套完整政治底图，禁止为缺失政权无提示拼接异年切片。fit 先查各候选的名称索引求范围，再确认覆盖。无完整覆盖返回 coverage。
2. 年请求匹配同年年片，日请求匹配同日日期片，有效区间覆盖整个请求也算匹配。年片不能证明某日状态。把年视为全年日期区间，距离取两个区间最近日差，交叠为 0，仍保留精度不符标记。strict 仅保留匹配项。snap 默认按「匹配优先、日差、源顺位、较早参考日、切片 ID」升序。preferSource 把源顺位提至首位，源内执行 snap。稳定 ID 按码点比较。
3. 例如 1913 请求，A 仅有 1900，B 有 1912。优先表 [A,B] 下 snap 取 B，preferSource 取 A，strict 缺失。若 B 有 1913 年片，日请求 `"1913-06-01"` 仍需标记粒度降级。永远不在两片之间插值国界。
4. 返回真实 selection，未匹配时 snapped 为 true。图角逐格并列请求时间与 `Borders: ~1912 (B)`，匹配时去掉波浪号，另记版本、许可署名、几何精度。时间精确不意味着线位精确。无边界时不填 resolvedYear，显式政治图失败，纯点线图可注明未载入边界。
5. 锁按请求时间与能力分组，校验包版本、内容标识、覆盖和策略，失效报 lockMismatch，不能重选。load 仅接受该选择下的资源，解码前校验格式、对象 ID 与弧索引。地名库可独立选源并记录自己的 selection，不继承边界吸附年。

**Query → Spec → Render**　MCP 兼容 `list_polities(year, region?)`、`resolve_place(name, year?)`，增加接受 Query 的对象形式。无年份查地名只做索引检索，不认定同期。多义返回候选与来源供消歧。查询成功把稳定的包限定 ID 写入 highlight、fit 或 place，selection 的四个锁字段写入 locks。绘制复用同一选择器复核 ID。缺失返回 found:false，不能把模型猜测写回库。作者可另传带坐标的 pin 或估算 zone，来源标为 injected，不进入任何后续查询索引。

```yaml
date: "1913-06-01"
timePolicy: snap
locks:
  - { at: "1913-06-01", capability: borders, pack: demo/atlas, version: "1.0.0", slice: y1912, contentId: fixture12 }
region: { fit: [demo/atlas/p1] }
```

## 5. 单元三 · 多语言与古今地名

```ts
type Lang = string  // 校验 BCP 47
type LocaleSpec = { locale?: Lang, languages?: never }
  | { locale: "bilingual", languages: [Lang, Lang] }
type Label = string | Record<Lang, string>
interface NameEntry {
  text: string
  lang: Lang
  usage: "period" | "modern" | "original"
  valid?: [string, string]
  source: Source
  preferred: boolean
}
interface LabelRun {
  text: string
  lang: Lang
  basis: "author" | NameEntry["usage"]
  source?: Source
  qualifier?: "modern" | "undated"
}
```

```yaml
locale: bilingual
languages: [zh-Hant, en]
layers:
  pins:
    - id: bg
      place: demo/gazetteer/bg
      label: { zh-Hant: 貝爾格勒 }
```

单语默认 en，首批支持 zh-Hans、zh-Hant、en。按 [BCP 47](https://www.rfc-editor.org/rfc/rfc5646) 校验，bilingual 是保留模式，必须给两个不同的语言。运行时补足 TS 的 string 无法排除保留字的问题。名称身份依附稳定实体 ID，别名用于查找，显示文字不参与关联。

| 顺位 | 每种语言独立执行 | 输出约束 |
| --- | --- | --- |
| 1 | 显式 label，字符串替代整块，字典只替代命中的行 | 记 author，不提升为考证名 |
| 2 | period 的 valid 覆盖请求时间，先精确语言再同文字系统父标签 | 不以吸附年替代请求年。没有有效期不能进入此级 |
| 3 | 同一实体的 modern 译名 | 加“今称”或 “modern” 限定，有同期原文时并列，如 `原文（今称 X）` |
| 4 | 可用原文，优先同期，未知年代标明“年代未详” | 已知异期名不能充作同期原文。全缺则隐藏并报 NAME_MISSING |

同级按 preferred 优先、源顺位、文本码点排序，冲突保留候选警告。禁止靠邻近坐标推断古今同城，禁止无来源的简繁互转。双语主行在上，副行字号 0.8 倍，重复文本只绘一次，两行共用碰撞框。缺字按主题字体序列查度量，仍缺报 GLYPH_MISSING。避让宁可移动整块也不删除“今称”。所有回退输出 featureId、请求语言、实际语言和 basis。

## 6. 单元四 · 制图原语与样式库

### 6.1 政权与边界

```ts
type Role = "primary" | "secondary" | "ally" | "rival" | "vassal" | "context"
type Color = string // 实例只接受 #RRGGBB
interface Feature {
  id?: Id
  label?: Label
  note?: string
  when?: number[]  // comparison 中按请求年筛选
}
interface Highlight extends Feature {
  polity: Id
  role?: Role
  paletteSlot?: number
  style?: { fill?: Color, opacity?: number, borderWidth?: number }
}
```

primary 为主角高强调，secondary 为次重点，ally 用协调色，rival 用对比色，vassal 使用低明度差变体，context 用中性背景。显式高亮默认 primary，未选中为 context。role 仅是本图叙事关系，不能推导外交事实。

在全部面板取 ID 并集，先固定显式槽（从 0 起），再按角色表顺序和 ID 排序，从主题角色首选槽开始循环选未被相邻面占用的槽。相邻指共享非零长度弧。显式同槽冲突警告，越界报错，耗尽时加区别纹理并报 PALETTE_EXHAUSTED。跨格同 ID 锁同槽，实例 fill 优先并同步图例。

共享边只描一次，取两侧和边段元数据中最保守等级。exact 实线，approximate 用 5/3 虚线，disputed 用 6/2/1/2 点划线与争议纹理，未知按 approximate 并警告。吸附导致相对目标年代不精确时至少虚线，保留原始等级和降级原因。禁止覆写成实线或零宽。

### 6.2 城市与事件点

```ts
type PinKind = "capital" | "major-city" | "city" | "town" | "battle"
  | "treaty" | "religious" | "port" | "ruin" | "pass"
type Pin = Feature & ({ place: Id, coords?: never } | { coords: LonLat, place?: never }) & {
  kind?: PinKind
  tier?: 1 | 2 | 3
  style?: { symbol?: Id, size?: number, fill?: Color, offset?: [number, number] }
}
```

| 注册键 | 符号轮廓 | 默认 tier |
| --- | --- | --- |
| capital / major-city | 双圈实心 / 单圈实心 | 1 / 1 |
| city / town | 实心圆 / 空心小圆 | 2 / 3 |
| battle / treaty | 交叉双线 / 方形印记 | 1 / 2 |
| religious / port | 中性菱形 / 锚 | 2 / 2 |
| ruin / pass | 断边方框 / 对向山口 | 3 / 2 |

默认 city。tier 1、2、3 的基准直径 12、9、6 SVG 用户单位，避让优先权 300、200、100。最终直径取 style.size 或基准乘主题倍率。offset 只移标签，不移坐标。点位 ID 被引用时必须显式且画幅内唯一。注入坐标不自动声称该地在当时存在。

```yaml
layers:
  highlight:
    - { polity: demo/atlas/p1, role: primary, paletteSlot: 0 }
    - { polity: demo/atlas/p2, role: ally, style: { opacity: 0.6 } }
  pins:
    - { id: a, coords: [20.45, 44.81], kind: capital, label: 贝尔格莱德 }
    - { id: b, place: demo/gazetteer/b, kind: port, tier: 1 }
```


### 6.3 路线与箭头

```ts
type Endpoint = LonLat | { pin: Id } | { place: Id } | { name: string }
type RouteKind = "campaign" | "retreat" | "migration" | "trade"
  | "maritime" | "blocked" | "expansion" | "rail"
interface ArrowStyle {
  width: number
  dash: number[]
  head: "triangle" | "open" | "broad" | "bar" | "none"
  curvature: number
  gap: number
  labelOffset: number
  labelAt: number
  decoration: "none" | "ties" | "taper"
}
interface Route extends Feature {
  from: Endpoint
  to: Endpoint
  waypoints?: Endpoint[]
  kind?: RouteKind
  style?: Partial<ArrowStyle> & { preset?: Id, color?: Color }
}
```

下表是注册表初值。宽、虚实序列、净距和文字偏移均为 viewBox 单位，实线对应空数组。labelAt 默认 0.5。端点净距在符号外缘之外另计。

| kind | 宽 / 虚实 | 头型及装饰 | 曲率 | 净距 / 字偏移 |
| --- | --- | --- | --- | --- |
| campaign（默认） | 3 / 实 | triangle | 0.12 | 4 / 6 |
| retreat | 2 / 6,4 | open | -0.12 | 4 / 5 |
| migration | 4 / 实 | broad | 0.18 | 5 / 7 |
| trade | 2 / 2,3 | open | 0.08 | 3 / 5 |
| maritime | 2 / 8,3,2,3 | open | 0.20 | 4 / 5 |
| blocked | 3 / 实 | bar，止于阻断点之前 | 0.05 | 8 / 6 |
| expansion | 6 / 实 | broad，taper 渐宽 | 0.10 | 6 / 8 |
| rail | 1.5 / 实 | none，ties 每 6 单位短枕线 | 0 | 3 / 5 |

```yaml
layers:
  pins:
    - { id: origin, coords: [12, 42], kind: port }
  arrows:
    - from: { pin: origin }
      to: { name: Alexandria }
      waypoints: [[16, 36], [23, 34]]
      kind: maritime
      label: 示意航线
      style: { curvature: 0.08, labelAt: 0.6 }
```

1. 按 from、waypoints、to 顺序解析。裸地名经 resolvePlace 消歧，任一失败整条跳过并报错，禁止跨过缺失途经点。无节点自动寻路，maritime 不保证避陆，rail 不证明存在铁路。图例标明示意路径。
2. 日界线切分后逐段投影。端点为 P、Q，控制点为中点加 `curvature × rotate90(Q−P)`，屏幕 y 向下，曲率限 [-0.5,0.5]。逐段二次 Bézier 穿过节点，零曲率为折线。合并连续重复点，全重合报 ROUTE_ZERO_LENGTH。
3. 按弧长裁去两端符号包围半径、光晕和 gap。箭头尖端落在裁后终点，按切向定向，头长默认 3 倍线宽。blocked 的 to 为阻断位置，末端垂直短杠，不延伸过障碍。裁切出画的端点不补箭头。过短先缩头至 1.5 倍线宽，仍不足则报 ROUTE_TOO_SHORT，不能反向绘制。
4. labelAt 取可见最长连续段弧长比例 [0,1]，尝试指定位置、0.35、0.65 和两侧偏移。SVG textPath 必要时反转文字基线保持正读，路线方向不变。放不下转引线，仍冲突报 LABEL_COLLISION。blocked 不能改成穿透箭头，语义约束在配方解析后复查。

### 6.4 区域与纹理

```ts
type Zone = Feature & (
  | { kind: "disputed" | "sphere" | "occupied", polygon: LonLat[],
      style?: { pattern?: Id, color?: Color, opacity?: number } }
  | { kind: "region-label", label: Label, axis: [LonLat, LonLat, ...LonLat[]],
      style?: { tracking?: number, size?: number } }
)
interface Pattern {
  motif: "stripe" | "cross" | "dot"
  angle: number
  pitch: number
  width: number
}
```

| kind | 默认注册项与参数（角度、间距、笔宽） | 轮廓 |
| --- | --- | --- |
| disputed | cross-45，cross 45/8/1 | 点划线 |
| sphere | sparse-dot，dot 0/9/1.5 | 长虚线 |
| occupied | diagonal，stripe 45/6/1 | 短虚线 |
| region-label | 无，沿 axis 排字 | 无面、无行政含义 |

```yaml
layers:
  zones:
    - kind: sphere
      polygon: [[10, 40], [12, 40], [11, 42], [10, 40]]
      label: 估算范围
      style: { pattern: diagonal }
    - kind: region-label
      axis: [[19.1, 45.4], [20.8, 45.5]]
      label: 伏伊伏丁那平原
```

面至少三个不同顶点，闭环、非零面积、无自交，跨日界线先展开检查。v0.2 限单外环。纹理以 `<pattern patternUnits="userSpaceOnUse">` 注册，按面板、配方和颜色稳定去重，局部引用。间距必须大于笔宽，估算面永远保留非实线轮廓和图例。region-label 复用路线文字基线，可用于河西走廊等狭长区域。

### 6.5 版面插槽与碰撞

```ts
interface Layout {
  mode?: "single" | "comparison"
  columns?: number
  legend?: "auto" | "outside" | "off"
  scaleBar?: boolean
  northArrow?: boolean
  notes?: string[]
  yearBadge?: boolean
}
```

```yaml
title: 巴尔干半岛
subtitle: 同一范围的边界对照
years: [1878, 1913]
region: { bbox: [15, 39, 29, 48] }
layout:
  mode: comparison
  columns: 2
  legend: outside
  scaleBar: true
  northArrow: true
  notes: [各格边界参考期见图角]
```

先量标题、副标题、年代徽章与底部署名，再划分等大地图框。years 默认 comparison，列数默认向上取整的平方根，按行填充，共用范围并集、投影、尺度和色槽。每格重新解析地名与出现条件，不复制前格缺失的政权。比例尺按实际放置点反投影量距，取 1/2/5 × 10 的整数次幂，指北针按局地真北切线，极点或不可逆位置隐藏并提醒。

图例 auto 按右下、左下、右上、左上试放，避开主角、路线和保留框。都失败时外置右栏并重新 fit 一次，比较图共享外栏。off 仍保留必要的争议说明和署名。文字按必显项、tier 权重、稳定 ID 顺序试八方位，比较重叠面积、越界、引线长度，固定顺序破平局。先舍低级背景文字，主角未放下则报告阻塞终稿。禁止通过无限缩字或裁掉脚注解决溢出。

## 7. 单元五 · 主题与设计令牌

以下是合并后的必填结构。令牌仅控制渲染参数，语义预设引用其键。字体用已登记的资源 ID，字号、距离、描边均为正的 SVG 用户单位，透明度和混合系数在 [0,1]，间距允许 0。

```ts
type TextRole = "title" | "subtitle" | "badge" | "polity" | "place"
  | "route" | "region" | "legend" | "note" | "credit"
interface Tokens {
  palette: {
    paper: Color, land: Color, ocean: Color, coast: Color, lake: Color,
    river: Color, grid: Color, border: Color, context: Color,
    ink: Color, muted: Color, credit: Color, halo: Color,
    accents: [Color, ...Color[]], roleStart: Record<Role, number>,
    routes: Record<RouteKind, Color>, zone: Color, pin: Color
  }
  relief: {
    blend: "normal" | "multiply" | "screen", gain: number,
    shadow: Color, light: Color, contour: Color,
    stops: { meters: number, color: Color }[]
  }
  fonts: Record<"display" | "body" | "mono", Id[]>
  type: Record<TextRole, {
    family: "display" | "body" | "mono", size: number,
    weight: number, lineHeight: number, tracking: number
  }>
  stroke: Record<"border" | "coast" | "river" | "grid" | "pin" | "contour", number>
  halo: { width: number, opacity: number }
  scale: { pin: number, arrow: number, pattern: number, secondaryText: number }
  space: { margin: number, gutter: number, gap: number, labelPad: number, inset: number }
}
type Patch<T> = T extends readonly unknown[] ? T :
  T extends object ? { [K in keyof T]?: Patch<T[K]> } : T
type Theme = { tokens: Tokens } | { extends: Id, tokens: Patch<Tokens> }
```

**合并规则**　父主题 → 子主题 → 语义配方读取令牌 → 显式 style.preset 或 symbol/pattern → 实例 style 字段 → 证据与可读性校验。对象按键递归，数组整体替换，省略继承，拒绝 null、未知键、循环继承和未解析引用。先乘主题倍率再应用实例绝对值。检查色槽索引、字体覆盖、高程断点严格递增、文字与实际底色对比。暗色与浅色分别测试，混合在独立地形组完成，输出端不支持混合时按指定背景预合成色带并报告降级。

仅新增一份 JSON 的示例，假设父主题已在同一快照锁定。TS 包也只导出等价常量。

```json
{
  "type": "theme",
  "id": "studio/parchment",
  "version": "1.0.0",
  "api": 1,
  "value": {
    "extends": "editorial-atlas",
    "tokens": {
      "palette": { "paper": "#f6edd7", "land": "#ead9b9", "ink": "#392819" },
      "relief": { "blend": "multiply", "gain": 0.55 },
      "type": { "title": { "size": 36, "tracking": 1.2 } },
      "space": { "margin": 48 }
    }
  }
}
```

```yaml
theme: studio/parchment
basemap: { preset: clean-minimal }
```

| 风格目标 | 父主题 | 新包应调的关键字段 |
| --- | --- | --- |
| 羊皮纸古图 | editorial-atlas | 暖纸、棕墨、衬线字、柔和正片叠底 |
| 《经济学人》式简报 | editorial-brief | 灰白底、红色主槽、无衬线窄字阶、降低地形 gain |
| 暗色演示 | dark-presentation | 深海色、浅色文字、深光晕、screen 混合、增大符号 |
| 黑白学术印刷 | editorial-atlas | 全色板和色带转离散灰阶、加粗细线、扩大纹理间距，配合印刷底图 |

上述变化均复用现有图元。新增纸张噪声算法、全新投影或新的复杂文字整形器需另立能力契约，不允许在主题里塞执行代码。


## 8. 单元六 · 注册表与 AI 契约

### 8.1 一次注册，按快照编译

```ts
interface SymbolDef {
  viewBox: [number, number, number, number]
  anchor: [number, number]
  paths: { d: string, paint: "fill" | "stroke" | "both" }[]
}
interface Assets {
  theme: Theme
  basemap: Physical
  pin: SymbolDef
  arrow: ArrowStyle
  pattern: Pattern
  data: DataPack
}
type Entry<K extends keyof Assets> = {
  type: K, id: Id, version: string, api: 1, value: Assets[K]
}
interface Snapshot {
  get<K extends keyof Assets>(type: K, id: Id): Entry<K> | undefined
  list<K extends keyof Assets>(type: K): readonly Entry<K>[]
}
interface CartoEraRegistry {
  register<K extends keyof Assets>(entry: Entry<K>): void
  freeze(): Snapshot
}
interface Layers {
  highlight?: Highlight[]
  pins?: Pin[]
  arrows?: Route[]
  zones?: Zone[]
}
type SpecV2 = Time & LocaleSpec & {
  specVersion: "0.2"
  title?: string, subtitle?: string
  size?: { width: number, height: number }
  region: ({ fit: [Id, ...Id[]], bbox?: never } | { bbox: BBox, fit?: never })
    & { padding?: number | string }
  theme?: Id, basemap?: Basemap, layout?: Layout, layers?: Layers
  timePolicy?: Policy, sources?: Id[]
  locks?: (Lock & { at: Instant, capability: DataPack["capabilities"][number] })[]
}
```

- 内置短名保留，第三方用 `publisher/name`。同类型同 ID 在同一快照只允许一个精确版本。包清单列依赖版本，先整体检查 API 主版本、依赖图、数据清单与资产范围，再原子注册。data 的 id/version 必须与外层一致，宿主按它绑定 provider。
- freeze 深复制并冻结，按 type/id 导出版本清单。每个渲染任务独立持有快照，禁止全局热修改。SymbolDef 仅接收通过 SVG 路径语法和数值预算检查的 d，禁止任意 XML、脚本、外链和事件。文字统一转义。新注册的画法通过 style 引用，不能无声明地创造新历史语义。
- 发布严格 JSON Schema，按 specVersion 分支，关闭额外属性。AI 先读取当前快照的 ID、语义枚举、数据覆盖和已支持能力，再调用 Query。未实现的字段返回 UNSUPPORTED_CAPABILITY，未知 ID 返回同类候选，不静默套用别的包。YAML 只接受 JSON 值域和唯一键。
- 默认画布 1200 × 800，宽高为正整数。padding 接受 [0,0.5) 比例或等价百分比，默认 15%。fit、bbox 恰选一个。所有图元按显式 ID 或规范化输入路径生成内部键，不用随机数、系统时间或宿主区域排序。

### 8.2 同图两种写法

以下是两份完整目标输入。用作者提供的点和示意路线隔离数据包差异，不主张有该年代航线史料。底图由同一宿主快照提供。第一份恰好 15 行。

```yaml
specVersion: "0.2"
title: 亚得里亚海港口示意
year: 1913
locale: zh-Hans
region:
  bbox: [11, 40, 20, 47]
layers:
  pins:
    - { id: a, coords: [12.34, 45.44], kind: port, label: 威尼斯 }
    - { id: b, coords: [18.09, 42.65], kind: port, label: 杜布罗夫尼克 }
  arrows:
    - from: { pin: a }
      to: { pin: b }
      kind: maritime
      label: 示意航线
```

```yaml
specVersion: "0.2"
title: 亚得里亚海港口示意
year: 1913
locale: zh-Hans
region: { bbox: [11, 40, 20, 47], padding: "12%" }
size: { width: 1600, height: 1100 }
theme: editorial-brief
basemap:
  preset: physical-atlas
  relief: { intensity: 0.12 }
layout: { legend: outside, scaleBar: true }
layers:
  pins:
    - id: a
      coords: [12.34, 45.44]
      kind: port
      label: 威尼斯
      style: { size: 14, offset: [-12, -9] }
    - id: b
      coords: [18.09, 42.65]
      kind: port
      label: 杜布罗夫尼克
      style: { size: 12, offset: [12, 8] }
  arrows:
    - from: { pin: a }
      to: { pin: b }
      kind: maritime
      label: 示意航线
      style:
        color: "#245c82"
        width: 2.6
        dash: [9, 3, 2, 3]
        curvature: 0.16
        gap: 6
        labelAt: 0.58
        labelOffset: 8
```

回归时比较两份输入解析后的时间、bbox、点坐标、端点关联、kind 与 label。允许屏幕路径和排版变化。若需纠正实际路径，应由作者提供 waypoints 并重新审阅事实层。

### 8.3 自检、微调、终稿

```ts
interface Issue {
  code: string
  severity: "warning" | "error"
  path: string  // JSON Pointer，指向原输入
  panel?: number
  featureId?: Id
  message: string
  candidates?: Id[]
  suggested?: { path: string, value: unknown }[]
}
interface Diagnostics {
  warnings: Issue[]
  errors: Issue[]
  panels: { requested: Instant, selections: Selection[], missing: Id[] }[]
  labels: { featureId: Id, runs: LabelRun[] }[]
  injected: Id[]
  assets: { type: string, id: Id, version: string }[]
}
```

1. **自检**　validate 后 resolve，再跑布局预览。错误可返回部分预览但必须标为草稿。`PLACE_AMBIGUOUS` 指向 `/layers/arrows/0/to/name` 并返回真实候选，禁止自动取首项。`TIME_SNAPPED` 返回对应面板选择记录，不能靠修改标题消警。
2. **微调**　例如预览报 `LABEL_COLLISION`，建议设 `/layers/pins/1/style/offset` 为 `[12,8]`。仅在目标对象存在时逐级补齐 style，锁住数据和语义重编译。比较冲突数、缺失数及事实集是否变化，只接受无新增错误且改善布局的改动。重复状态或两轮无改善即停止，交还作者判断。
3. **终稿**　errors 为空，必显项均可见，实际来源与锁一致。保留吸附、现代对照、作者注入等提示。宿主保存规范化 Spec、快照清单、字体与度量版本、引擎版本和诊断。相同输入下按稳定顺序生成 defs ID，输出坐标统一舍入至 0.001，比较 SVG 字节。不同字体渲染后端的像素一致性需另测。

## 9. 从当前代码到 v0.2

当前 [Spec](./SPEC.md) 和 [架构](./ARCHITECTURE.md) 描述方向，下面按实际源码列出迁移边界。v0.2 是最小可用闭环，前文完整契约用于约束后续扩展。

| 现有位置与现状 | v0.2 首批落地 | 预留与兼容 |
| --- | --- | --- |
| [spec.ts](../packages/core/src/spec.ts) 的 ThemeId 为三值联合，validateSpec 主要检查年份与区域存在性 | 保留 CartoEraSpec，增加独立 SpecV2、版本路由、严格 schema 和 normalize。先支持单年、bbox/fit、语义原语与有限 style | date、years 网格按能力开放。旧入口继续接受原始类型，旧版宽松校验不充当新版终稿校验 |
| [themes.ts](../packages/core/src/themes.ts) 只有 colors、typography 和 THEMES，getTheme 未命中回退 | 三套现有值映射到完整 Tokens，补齐字号、光晕和倍率。注册六类资产，先实现内置预设和只读快照 | 保留 THEMES 与 getTheme 行为，新入口严格查 ID。后续开放外部 JSON 包、字体度量与印刷校验 |
| [data.ts](../packages/core/src/data.ts) 的 HistoricalDataProvider 仅有两个 Promise 查询，结果无几何加载契约 | 新增清单、单年选择器、三种策略、锁、几何加载与来源。以一个真实静态包验证 Query 和渲染同片，支持单语有效期回退 | 用新 provider 投影到旧的年度结果。旧 provider 只能作查询，缺几何报错。后续扩展日期、双语、古岸线与多档数据 |
| [render.ts](../packages/core/src/render.ts) 的同步 renderMapSvg 只画框与文字，resolvedYears 目前复制请求年，warnings 为字符串 | 新增异步 prepareMap 和同步 compile、emitSvg。先跑通单幅投影、主要河湖与轻晕渲、面边、分级点、基本路线与纹理、避让、图例、真实脚注 | 保持旧函数签名并标记占位行为，不伪装同步查库。新增 renderMapV2 返回结构化结果。后续增加复杂头型、轨枕、曲线字、比较网格 |
| [index.ts](../packages/core/src/index.ts) 当前通配导出四个模块 | 显式导出新增入口，用命名空间隔离草案同名类型；内部 import 带 .js | CLI/MCP 与静态 Web 共用同一版本和 schema，Node 专用导出留在宿主 |

### 兼容转换与交付顺序

- 无 specVersion 走旧版。以 [现有示例](../examples/serbia-1913.yaml) 做夹具，terrain 映射 relief.enabled 及 rivers.enabled，显式 rivers 优先。emphasis → role，color → fill 或线色。name 有 coords 时作默认显示名，否则走查库；landmark 保留旧符号，不能改称遗址。
- 旧箭头字符串先匹配唯一命名点，再查地名。solid/dashed 转 dash 空数组或 [6,4]，保留 curvature。旧线未声明历史类别，保留中性箭头，不能擅自断言行军。旧 zone 纹理不证明争议性质，保留估算语义和原虚线或斜线。上述中性兼容项只存在于内部规范化模型。
- 先冻结版本与旧样例快照，再交付静态数据和选择器，然后实现编译与 SVG，最后切换各宿主。旧调用者显式迁移到异步入口后才考虑废弃占位函数。不得给旧 RenderDiagnostics.warnings 原地换元素类型。
- 核心使用 strict TypeScript、D3-geo、TopoJSON、SVG，不读取 fs/path、DOM 或系统字体，不引入 resvg。QGIS、GDAL 和 mapshaper 只在 data/ 离线处理。构建静态页面无需后端。

### 验收矩阵

| 夹具 | 必须满足的断言 |
| --- | --- |
| -1 → 1、闰日、同距切片、失效锁 | 无零年，非法日拒绝，排序稳定，失效锁不静默换源 |
| 同名异地、缺名、现代译名、跨年改名 | 候选可追溯，现代名带限定，注入前后查库结果一致 |
| 三主题 × 四预设、相邻政权、争议共享弧 | 事实集不变，共享弧只绘一次，切换主题无法抹去争议 |
| 八种路线、短路径、日界线、密集双语 | 不穿点、不跨世界连线、阻断不穿透、缺字和遮挡有路径 |
| 无数据、旧示例、Web/CLI/MCP 同锁 | 无虚构来源；旧接口形状稳定；同字体度量与引擎版本下计划和 SVG 一致 |

每项随对应能力启用，未交付项测试明确拒绝。实现阶段运行 pnpm build、pnpm typecheck 和届时已有测试。建议评审优先确认两项取舍：是否接受单幅单政治底图以换取一致的证据链，以及是否接受新增异步入口并保留旧同步接口的过渡期。

