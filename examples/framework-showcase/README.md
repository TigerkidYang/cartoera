# CartoEra v0.2

从仓库根目录执行 `pnpm install` 和 `pnpm build`。按 [区域包复现说明](../../data/README.md) 准备 world 与 lecture。图 01、03 用 world，图 02 用 lecture。图 03 的坐标仅用于排列符号，不代表史实。复现 PNG 时请安装 Microsoft YaHei 或 Noto Sans CJK SC。

```powershell
$cli = "packages/cli/dist/index.js"
node $cli list-presets
node $cli list-polities --year 750 --data data/cache/world
node $cli resolve-place Belgrade --year 1913 --data data/cache/lecture
Get-ChildItem examples/framework-showcase/*.yaml | ForEach-Object {
  $pack = if ($_.Name.StartsWith("02")) { "lecture" } else { "world" }
  node $cli validate $_.FullName
  foreach ($ext in "png","svg") {
    node $cli render $_.FullName --data "data/cache/$pack" --scale 2 -o "examples/framework-showcase/output/$($_.BaseName).$ext"
  }
}
```

## 接入

- CLI 支持 JSON、YAML 与 YML。拒绝重复 YAML 键、别名和未知字段。v0.2 渲染需要数据包。无版本旧输入仍保留无包占位预览。
- MCP 宿主以 node 启动 `packages/mcp/dist/index.js`，将 `CARTOERA_DATA` 设为含 pack.json 的目录，`CARTOERA_OUTPUT` 设为输出目录。建议使用绝对路径。客户端先调用 `list_capabilities`，再调用 `list_polities`、`resolve_place`、`validate_spec` 和 `render_map`。最后两项接收解析后的 spec 对象。render_map 的 format 默认为 svg，png 返回服务器生成的文件路径与诊断。客户端不能指定路径。
- Core 使用 `new InMemoryDataProvider(pack)`。异步 `prepareMap(spec, provider, registry?)` 返回各格要素、数据与注册表快照，`renderMap` 完成绘制。已有数据时可同步 `renderMapSvg(spec, pack, registry?)`。warnings 返回字符串，原对象请从 warningDetails 读取。
- 一幅只取一片政治边界。无精确年份时 strict 抛错，snap 选最近年，同距取较早年。比较网格按请求年筛选 when。位置查询保留请求年。双语默认简中和英文，languages 可指定两种不同语言。names 中 period 有效期使用含首尾的年份对或左闭右开的日期对。现代译名带限定词。内置区域包主要收录现代地名，示例中的古名由作者给出。
- 四种底图共用离线晕渲，按预设切换图层和强度。region-label 沿轴线标字，不填充。路线按投影曲线绘制，文字沿锚点切线排版，空间不足时移到附近。调色板按角色和 ID 分配，全格复用。现有 GeoJSON 包不提供共享弧邻接关系。

## 扩展样例

```ts
import { createRegistry, renderMap } from "@cartoera/core"
const registry = createRegistry()
const base = registry.require("arrow", "trade")
registry.register({
  type: "arrow", id: "studio/caravan", api: 1, version: "1.0.0",
  value: { ...base, width: 3, dash: [4, 3] }
})
// 在箭头的 style.preset 中引用 studio/caravan
const result = await renderMap(spec, provider, registry)
```

同一接口可注册 theme、basemap、pin、pattern。传入完整描述符，使用 require 获取可复制的内置值。重复 ID 或修改冻结快照会抛错。
