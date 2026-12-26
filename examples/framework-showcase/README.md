# CartoEra v0.2 showcase

Run pnpm install and pnpm build from the repository root. Prepare world and lecture using the [pack guide](../../data/README.md). Examples 01 and 03 use world. Example 02 uses lecture. Coordinates in 03 arrange symbols for comparison and carry no historical claim. Install Microsoft YaHei or Noto Sans CJK SC for PNG export.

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

## Integration

- **CLI.** JSON, YAML and YML are supported. Duplicate YAML keys, aliases and unknown fields are rejected. v0.2 requires a data pack to render. Unversioned input retains a placeholder preview without a pack.
- **MCP.** Launch packages/mcp/dist/index.js with Node. Set CARTOERA_DATA to the directory containing pack.json and CARTOERA_OUTPUT to the output directory. Prefer absolute paths. Call list_capabilities, list_polities, resolve_place, validate_spec and render_map in order. The last two accept parsed spec objects. SVG is the default. PNG returns a server-generated path and diagnostics. Clients cannot choose paths.
- **Core.** Create `new InMemoryDataProvider(pack)`. Asynchronous `prepareMap(spec, provider, registry?)` returns panel features and data and registry snapshots. Use renderMap to draw or call synchronous `renderMapSvg(spec, pack, registry?)` with local data. Read strings in warnings and structured objects in warningDetails.

## Reading the maps

Each panel uses one political slice. strict fails without an exact year. snap chooses the nearest year, preferring earlier ties. Comparison grids evaluate when against requested years. Place queries also retain the requested year.

Bilingual mode defaults to Simplified Chinese and English. languages can select two distinct languages. Period names accept inclusive year pairs or half-open date pairs. Modern translations carry qualifiers. The regional packs mainly contain modern names. Authors supplied historical names in these examples.

Four basemaps share offline relief and vary layers and intensity. region-label follows an axis without filling an area. Route labels follow the tangent at their anchor or move nearby when space runs out. Palette assignment uses roles and IDs consistently across panels. Current GeoJSON packs lack shared-arc adjacency.

## Register a custom route

```ts
import { createRegistry, renderMap } from "@cartoera/core"
const registry = createRegistry()
const base = registry.require("arrow", "trade")
registry.register({
  type: "arrow", id: "studio/caravan", api: 1, version: "1.0.0",
  value: { ...base, width: 3, dash: [4, 3] }
})
// Set the arrow style.preset to studio/caravan.
const result = await renderMap(spec, provider, registry)
```

The same API accepts theme, basemap, pin and pattern descriptors. Supply a complete descriptor and use require to copy a built-in value. Duplicate IDs and attempts to mutate frozen snapshots throw errors.
