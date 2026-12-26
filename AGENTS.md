# CartoEra engineering contract

These rules apply to human contributors and AI agents, including Codex CLI, during development, research, testing and review.

## Identity and responsibilities

Use **CartoEra** exactly. It has no Chinese name. Never add a translated name, alias or subtitle in code, documentation, comments or UI.

**Historical Map as Code** brings the Mermaid approach to deterministic, publication-grade historical maps for creators and agents. A language model interprets historical intent and emits a declarative YAML or JSON spec only. The vector engine projects real open geographic data, composes the map, resolves collisions and draws the result.

## Architectural requirements

1. Keep `@cartoera/core` pure, isomorphic TypeScript using D3-geo, TopoJSON and SVG. Confine Node-specific dependencies such as fs, path and resvg to CLI, MCP or offline data scripts. The browser must run without a backend on free static hosting such as GitHub Pages or Cloudflare Pages.
2. Keep QGIS, GDAL, ogr2ogr and mapshaper in offline build steps under `data/`. Never require QGIS or a heavy native GIS runtime.
3. Separate queries from author additions. Resolve `list_polities(year, region?)` and `resolve_place(name, year?)` deterministically against real records. Report `missing` or `found: false` explicitly. When no exact slice exists, default to the nearest year and disclose reference date and source in results and on the map, for example `Borders: ~1880 (historical-basemaps)`. Accept custom pins, route arrows and estimated or disputed zones from authors or agents. Distinguish estimates from precise boundaries with dashes or hatching.
4. Preserve the restrained editorial-atlas, editorial-brief and dark-presentation themes. Avoid Mercator at high latitudes. Default to Natural Earth or select a regional equal-area projection such as Albers. Include subdued terrain, major waters and label collision avoidance by default. Provide structured layout diagnostics. The target interface is diagnostics.warnings. Preserve v0.2 string warnings and warningDetails during migration.

## Workspace boundaries

|Path|Owner and purpose|
|---|---|
|packages/core/|@cartoera/core — spec, themes, data contracts and D3-geo SVG rendering|
|packages/cli/|@cartoera/cli — local validation and SVG/PNG export|
|packages/mcp/|@cartoera/mcp — MCP server for agents|
|apps/web/|@cartoera/web — static playground without server rendering|
|data/|Offline acquisition and TopoJSON preprocessing. Ignore raw/ and cache/|
|examples/|Declarative map specs|
|docs/|Architecture, spec and design references|

## Development and acceptance

Use pnpm, Node.js >= 20, ESM and strict TypeScript (`strict: true`). Follow NodeNext conventions with .js extensions on internal imports.

Before completing any code change, run `pnpm build` and `pnpm typecheck` and ensure both pass. Run every available test script, including `pnpm test`, and ensure all pass.

Never commit data/raw/, data/cache/, dist/ or temporary output such as .codex-last-message.md.

## Supervisor reports

For delegated `codex exec` work, report in at most 15 lines using this structure.

```markdown
### Summary
- Describe the outcome in one or two sentences.
### Changed files
- List paths and their purpose.
### Verification
- pnpm build — PASS or FAIL
- pnpm typecheck — PASS or FAIL
- Other test commands — PASS or FAIL
### Risks and decisions
- List only decisions requiring supervisor input, or write None.
```
