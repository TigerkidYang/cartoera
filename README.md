# CartoEra

**Historical Map as Code** — 历史地图版的 Mermaid。

CartoEra 是一个面向人类创作者与 AI Agent 的开源历史地图引擎：用克制的声明式配置（YAML / JSON）驱动确定性矢量渲染，在讨论历史时随手生成**出版级审美、地理准确、来源诚实**的历史插图。

## 核心理念

讨论历史时随手画一张图，传统做法有两个陷阱：直接用生图大模型画（国界、海岸线、城市位置胡编乱造），或者从零建重型 GIS（门槛极高、难以嵌入对话与写作流）。

CartoEra 将任务清晰地一分为二：
- **理解交给 AI / 人类**：以极简的声明式 Spec 描述年份、主角政权、地标、路线与叙事重点。
- **绘图交给确定性引擎**：基于真实开源历史地理数据与内置出版级制图规范，稳定输出锐利的 SVG / PNG 插图。

## 架构特点

1. **零成本静态 Web + 本地 CLI / MCP 同构**
   - 核心引擎 `@cartoera/core` 为纯 TypeScript 同构设计（D3-geo + TopoJSON + SVG），既可在浏览器中零后端运行（静态部署至 GitHub Pages / Cloudflare Pages），也可通过本地 CLI 与 MCP Server 被 AI Agent 直接调用。
2. **查库（Query）与注入（Inject）分离，防 AI 幻觉**
   - `list_polities(year, region?)`：返回底库中该年份真实存在的政权 ID 与名称。
   - `resolve_place(name, year?)`：古今地名确定性解析（如 1450 年查伊斯坦布尔自动返回君士坦丁堡）。
   - **诚实的时间吸附**：若所选年份底库无精确切片，自动吸附至最近年份并在图角标注来源与参考年代（如 `Borders: ~1880`）。
   - **按需注入**：底库未覆盖的小城点位、行军/迁徙箭头、估算势力范围（虚线/斜线区分）可由用户或 AI 现场补齐。
3. **内置出版级美工**
   - 默认提供 `editorial-atlas`（纸质地图册）、`editorial-brief`（专栏简报）、`dark-presentation`（暗色演示）三套克制主题。
   - 自动选择合适投影与视野（Auto-Fit）、地形水系克制打底、标签防重叠避让，以及多时间点并排演变对比图。

## Spec 示例

```yaml
title: "1913 巴尔干战争后的塞尔维亚"
year: 1913
region:
  fit: ["Serbia", "Austria-Hungary", "Montenegro"]
  padding: 15%
theme: "editorial-atlas"
layers:
  terrain: true
  highlight:
    - polity: "Serbia"
      color: "#c0392b"
      label: "塞尔维亚王国"
    - polity: "Austria-Hungary"
      color: "#7f8c8d"
      label: "奥匈帝国"
  pins:
    - name: "贝尔格莱德"
      coords: [20.45, 44.81]
      role: "capital"
    - name: "普里什蒂纳 (科索沃)"
      coords: [21.16, 42.66]
  arrows:
    - from: "佩奇"
      to: "贝尔格莱德"
      label: "大迁徙方向"
      style: "dashed"
```

更多规范见 [docs/SPEC.md](./docs/SPEC.md) 与 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)。

## 仓库结构

```text
cartoera/
├── packages/
│   ├── core/      # @cartoera/core — Spec Schema、主题、数据接口与确定性 SVG 渲染引擎
│   ├── cli/       # @cartoera/cli  — 命令行工具（校验、渲染、导出）
│   └── mcp/       # @cartoera/mcp  — 面向 AI Agent 的 MCP Server
├── apps/
│   └── web/       # 零后端静态 Web Playground（规划中）
├── data/          # 离线数据构建管线与数据源说明
├── examples/      # 声明式历史地图示例
└── docs/          # 架构设计与 Spec 文档
```

## 快速开始

```bash
pnpm install
pnpm build
pnpm typecheck
```

## 路线图

- [x] **v0.0（初始化）**：确立 Monorepo 架构、Spec v0.1 类型契约、出版级主题定义与文档
- [ ] **v0.1（核心引擎 + CLI + MCP）**：接入精简版 `historical-basemaps` + `CShapes 2.0` + `Natural Earth` TopoJSON，实现 D3-geo + resvg 渲染、自动构图、多年代对比图与 MCP 工具链
- [ ] **v0.2（静态 Web Playground）**：纯前端交互式编辑器、实时预览、PNG/SVG 导出与短链分享
- [ ] **v0.3（扩展数据包）**：按需挂载 CHGIS、OpenHistoricalMap、Pleiades 等区域与细粒度数据包

## License

[MIT](./LICENSE)
