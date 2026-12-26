# CartoEra architecture

CartoEra gives historical maps a reviewable source file. Authors and language models describe what to show. A deterministic engine handles geographic projection, composition, label placement and SVG output.

## Three layers

```text
CLI / MCP / planned static playground
    │ parsed YAML or JSON and a data provider
    ▼
@cartoera/core
    validate spec → resolve facts → fit projection → place labels → SVG + diagnostics
                         ▲
    local pack.json ─────┘
    Cliopatria boundaries + Natural Earth geography + optional extensions
```

Hosts own I/O. The CLI and MCP server can rasterize SVG through resvg. The planned browser client runs the same pure TypeScript core on static hosting. No backend or desktop GIS installation is required for rendering.

The [offline builder](../data/README.md) clips GeoJSON and prepares relief. The [technology plan](TECH_STACK.md) describes future TopoJSON compression and shared arcs. QGIS, GDAL and mapshaper belong exclusively to offline preprocessing.

## Query before adding features

- `list_polities(year, region?)` supplies source names and IDs. Use the returned period name even when a modern name is more familiar.
- `resolve_place(name, year?)` looks up coordinates and available name evidence. Ambiguous or missing results require review. The current base pack contains mostly modern names.
- Each panel selects one political slice. Default snapping uses the nearest available year and chooses the earlier year on ties. Report the requested and resolved years and print the source on the map, for example `Borders: ~1920 (historical-basemaps)`. Strict mode rejects missing years.

Authors can add coordinates for capitals, battles or religious sites, curved or dashed routes for migrations, trade and campaigns, and polygons for estimated influence or disputed territory. Hatching and dashed outlines distinguish estimates from precise boundaries. These additions never populate the lookup index.

## Review before export

Inspect layout warnings, missing entities, coverage and time selection alongside the SVG. v0.2 exposes string warnings and structured `warningDetails`. An agent can adjust label offsets or canvas size and render again while keeping dates and geographic inputs fixed.

Consult the [data survey](DATA_SURVEY.md) before selecting extensions. OHM, Pleiades and local CHGIS or CShapes imports have different coverage and distribution requirements.
