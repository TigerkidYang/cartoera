# AGENTS.md — CartoEra 工程与协作规范

> 本文档面向所有在本仓库执行开发、调研、测试与审查任务的 AI Agent（特别是 **Codex CLI**）及人类贡献者。

## 1. 项目身份与红线

- **项目名称**：严格为 **CartoEra**。**没有中文名**，禁止在任何代码、文档、注释或 UI 中擅自添加中文别名或副名。
- **一句话定位**：Historical Map as Code（历史地图版的 Mermaid）——面向人类创作者和 AI Agent 的确定性、出版级历史地图引擎。
- **核心切分**：
  - LLM 只负责理解历史意图并输出声明式 Spec（YAML / JSON）；
  - 确定性矢量引擎负责基于真实开源地理数据完成投影、构图、避让与绘制。

---

## 2. 核心架构原则（不可违背）

1. **零成本静态 Web + 本地 CLI / MCP 同构**
   - `@cartoera/core` 必须是纯 TypeScript 同构核心（`D3-geo + TopoJSON + SVG`），不得引入仅限 Node.js 的 API（`fs`、`path`、`resvg` 等仅允许出现在 `@cartoera/cli` / `@cartoera/mcp` 或离线数据脚本中）。
   - Web 端面向零后端静态部署（GitHub Pages / Cloudflare Pages）。
2. **构建期与运行期解耦**
   - 离线数据清洗（QGIS / GDAL / ogr2ogr / mapshaper）仅限 Build-time（`data/`）；
   - 运行期（Run-time）**严禁依赖 QGIS 或重型原生 GIS 环境**。
3. **查库（Query）与注入（Inject）分离，严防 AI 幻觉**
   - 查询接口：`list_polities(year, region?)`、`resolve_place(name, year?)` 必须基于真实底库确定性返回，缺失项明确返回 `missing` / `found: false`。
   - 诚实的时间吸附：所选年份无精确边界切片时，自动吸附至最近年份，并在渲染结果及图角注脚如实标出参考年代与数据源（如 `Borders: ~1880 (historical-basemaps)`）。
   - 注入接口：支持用户或 AI 现场补齐自定义点位（`pins`）、路线箭头（`arrows`）、估算势力范围/争议区（`zones`，视觉上以虚线/斜线与精确国界明确区分）。
4. **出版级审美固化进默认值**
   - 内置三套克制主题：`editorial-atlas`、`editorial-brief`、`dark-presentation`。
   - 高纬度区域禁用变形严重的墨卡托投影，默认使用 Natural Earth 或针对区域自动切换等面积投影（如 Albers）。
   - 默认叠加克制的自然地形与主要水系，内置标签防重叠避让，并输出结构化布局诊断 `diagnostics.warnings`。

---

## 3. Monorepo 目录边界

```text
cartoera/
├── packages/
│   ├── core/      # @cartoera/core — 同构核心（Spec、Theme、Data 接口、D3-geo SVG 渲染）
│   ├── cli/       # @cartoera/cli  — 本地 CLI（校验、渲染 SVG/PNG）
│   └── mcp/       # @cartoera/mcp  — 面向 AI Agent 的 MCP Server
├── apps/
│   └── web/       # @cartoera/web  — 零后端静态 Web Playground
├── data/          # 离线数据获取与 TopoJSON 预处理脚本（raw/ 与 cache/ 已忽略）
├── examples/      # 声明式地图 Spec 示例
└── docs/          # ARCHITECTURE.md、SPEC.md 等设计文档
```

---

## 4. 开发与验收标准

- **包管理器**：统一使用 `pnpm`（Node >= 20，ESM + TypeScript strict mode）。
- **代码风格**：严格开启 `strict: true`，内部导入遵循 NodeNext ESM 规范（带 `.js` 扩展名）。
- **完成任何代码改动前必须自行运行并确保全部通过**：
  ```bash
  pnpm build
  pnpm typecheck
  ```
  如有测试脚本，同时运行并确保全部通过。
- **不提交垃圾文件**：不得将 `data/raw/`、`data/cache/`、`dist/` 或临时输出文件（如 `.codex-last-message.md`）提交到 Git。

---

## 5. 向主管（Supervisor）汇报格式

当你通过 `codex exec` 完成委派任务后，最终输出保持高度精炼（不超过 15 行），按以下结构返回：

```markdown
### 完成摘要
- <1-2 句概括完成的核心内容>

### 变更文件
- `path/to/file` — <简要说明>

### 验证结果
- `pnpm build`: PASS / FAIL
- `pnpm typecheck`: PASS / FAIL
- <其他测试命令>: PASS / FAIL

### 风险与待决项
- 无 / <仅列出需要主管拍板的问题>
```
