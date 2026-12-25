# CartoEra 架构设计

## 1. 第一性原理与定位

CartoEra 的目标是成为**“历史地图版的 Mermaid”**：让人和 AI 在讨论历史时，能够随手生成一张**准确、克制、出版级**的当时代历史地图。

核心架构遵循三个基本原则：
1. **语义与渲染分离**：LLM 仅负责理解历史意图并输出结构化 Spec（YAML/JSON），确定性矢量引擎负责基于真实开源地理数据完成投影、构图、避让与绘制。
2. **零成本静态 Web + 本地 CLI / MCP 同构**：核心渲染引擎以纯 TypeScript（`D3-geo + TopoJSON + SVG`）编写，浏览器端零后端直接运行，本地通过 `resvg` 无头转高清 PNG，天然兼容 CLI 与 MCP Server。
3. **构建期与运行期解耦**：QGIS / GDAL / mapshaper 仅用于离线数据清洗与拓扑压缩（Build-time）；运行期（Run-time）零重型 GIS 依赖。

## 2. 三层系统架构

```text
┌─────────────────────────────────────────────────────────────┐
│ 入口层：Static Web Playground  |  CLI  |  MCP Server / Skill │
└───────────────────────────────┬─────────────────────────────┘
                                │ 声明式 Spec (YAML / JSON)
                                ▼
┌─────────────────────────────────────────────────────────────┐
│ 核心引擎层 (@cartoera/core)                                  │
│  ├─ Spec Parser & Validator                                 │
│  ├─ Query & Inject Data Router（防幻觉查库 + 现场注入）       │
│  ├─ Auto-Fit Projection & Layout Engine（自动构图 + 避让）    │
│  └─ Editorial SVG Renderer（出版级主题 + 多年代对比网格）     │
└───────────────────────────────┬─────────────────────────────┘
                                │ 轻量 TopoJSON / Data Packs
                                ▼
┌─────────────────────────────────────────────────────────────┐
│ 分层数据层（基础包极轻 + 按需扩展）                            │
│  ├─ 全球宏观基底：aourednik/historical-basemaps              │
│  ├─ 近现代逐年国界：CShapes 2.0 (1886–2017)                  │
│  ├─ 自然地理打底：Natural Earth（地形晕渲 + 主要河流）        │
│  └─ 区域/细粒度插件：CHGIS / OpenHistoricalMap / Pleiades    │
└─────────────────────────────────────────────────────────────┘
```

## 3. 查库（Query）与注入（Inject）分离

历史数据不可能覆盖全人类几千年每一年的精确边界。CartoEra 明确区分：

- **查库（Query）**：
  - `list_polities(year, region?)`：返回底库在该年份真实存在的政权 ID 与名称，避免 AI 拼错政权名（例如 1919 年底库中为 `Kingdom of Serbs, Croats and Slovenes` 而非 `Yugoslavia`）。
  - `resolve_place(name, year?)`：将古今地名确定性解析为经纬度与当时代名称（例如 1450 年查伊斯坦布尔返回“君士坦丁堡 / Constantinople”）。
  - **诚实的时间吸附**：若请求年份无精确切片，自动吸附至最近年份，返回 `nearestYear` 与 `missing` 诊断信息，并在成图角落自动标注 `Borders: ~<year> (<source>)`。
- **注入（Inject）**：
  - 自定义点位（`pins`）：都城、战役、宗教中心等，允许 AI 传入自查经纬度。
  - 路线与箭头（`arrows`）：行军、迁徙、贸易路线，支持实线/虚线与自然弧度。
  - 估算区域 / 争议区（`zones`）：允许传入自定义多边形，渲染层以虚线边框或斜线阴影视觉区分，绝不与精确国界混淆。

## 4. 布局自检反馈（Agent Self-Correction）

每次渲染除输出 SVG 外，均返回结构化诊断 `diagnostics.warnings`（如标签越界、主区域画幅占比过小、年份发生了时间吸附等），方便 AI Agent 自动微调一轮后再交付终稿。
