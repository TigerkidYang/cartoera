# CartoEra map specification

Use YAML or JSON to describe a single map or a comparison grid. New maps should set `specVersion: "0.2"` and supply a data pack when rendering. Unversioned v0.1 input remains supported. See the [minimal example](../README.md#minimal-yaml-example), [current validator](../packages/core/src/spec.ts) and [showcase](../examples/framework-showcase/README.md).

## Top-level fields

|Field|Type|Meaning|
|---|---|---|
|title, subtitle, note|string|Optional heading, context and note|
|year|integer|Single year. Use negative years for BCE, e.g. -221. Zero is invalid|
|years|integer array|Comparison in input order, e.g. [1830, 1878, 1913, 1919]. Choose exactly one of year and years|
|region|RegionSpec|Required extent using fit or bbox|
|theme|string|Defaults to editorial-atlas. Also editorial-brief and dark-presentation|
|size|object|Positive integer width and height in pixels, default 1200 × 800|
|timePolicy|string|snap to nearest available year or require strict matching|
|locale, languages|string, pair|en, zh-Hans, zh-Hant or bilingual mode with two distinct languages|
|basemap|object|Select a preset and override relief, rivers, lakes, coastline or graticule|
|layout|object|Control columns, legend, scale bar, north arrow and notes|
|layers|LayersSpec|Optional physical and narrative features|

## Map chrome

Choose a preset with `layout.chrome`. The default is `full-bleed`. The canvas keeps its requested size. Outside bands reduce the projected map area only when they contain content.

|Preset|Title|Legend|Other marks|
|---|---|---|---|
|full-bleed|floating-pill at top-left|floating-card at bottom-left|Local scale and credit at bottom-right|
|bare|Hidden|Hidden|Scale, credit and comparison badges hidden|
|academic-journal|academic-cartouche at bottom-right|academic-box stacked above the title|Hairline frame, bottom-left scale and credit below|
|editorial-plate|caption-below|Horizontal compact-inline below the caption|Credit below and bottom-right scale|

```yaml
title: Trade across the Adriatic
layout:
  chrome: academic-journal
  title: { placement: outside-top, style: minimal-text }
  legend: { placement: outside-bottom, orientation: horizontal, style: borderless }
  scaleBar: { placement: bottom-left }
  attribution: { placement: outside-bottom }
```

Each overlay accepts a boolean or an object with optional `visible` and `placement`. A boolean changes visibility only. Objects inherit omitted fields from the preset. Use `visible: true` to restore a hidden overlay. All four accept `top-left`, `top-right`, `bottom-left` and `bottom-right`. Marks sharing a corner stack inward.

|Field|Additional placements|Other options|
|---|---|---|
|layout.title|outside-top, outside-bottom|style selects floating-pill, minimal-text, academic-cartouche or caption-below|
|layout.legend|outside-bottom, outside-right|style selects floating-card, compact-inline, academic-box or borderless. orientation selects vertical or horizontal|
|layout.scaleBar|None|Shown where a local distance can be measured|
|layout.attribution|outside-bottom|Source and reference year|

Title text and subtitle come from the root fields. Legends include matched highlights and reuse their colors. Horizontal entries wrap to fit. Legacy legend values `auto` and `outside` retain the preset placement and `off` hides the legend. Notes go in the SVG description. Use `list-presets` or MCP `list_capabilities` to discover IDs. Hosts can [register custom styles](FRAMEWORK_DESIGN.md#65-layout-slots-and-collisions) with `createRegistry()`.

Comparison panels share a projection with two SVG units between panels. They show a year and optional `panelTitles` entry by default, plus a source credit for snapped years. Enable `scaleBar` or `attribution` explicitly to show them in every panel. Keep source credits alongside published maps when hiding attribution.

## Region

Use exact polity names from list-polities to fit the view.

```yaml
region:
  fit: ["Kingdom of Serbia", "Austria-Hungary", "Kingdom of Montenegro"]
  padding: "15%"
```

Alternatively specify [west, south, east, north] in decimal degrees.

```yaml
region:
  bbox: [15.0, 40.0, 26.0, 48.0]
```

## Layers

- **terrain** toggles shading and major rivers in legacy maps and defaults to true. Prefer basemap controls for v0.2.
- **highlight** selects polities by name. Use roles for emphasis and leave surrounding states subdued.
- **pins** mark cities, battles, treaties and religious sites. Supply [longitude, latitude] coordinates or a lookup name.
- **arrows** connect endpoints with optional waypoints, curvature and labels. Use semantic kinds such as migration or trade. Legacy solid and dashed styles remain available.
- **zones** show estimated or disputed polygons with hatching or dashed edges. Use region-label for text along an axis.

### Panel filters

Set either `year` or `years` at the top level. On entries in `layers.pins`, `layers.arrows`, `layers.zones` and `layers.highlight`, use an array of nonzero integer years such as `when: [1913]` or `when: [1913, 1919]`. Matching uses the requested panel year even when borders snap to a nearby year. Omit `when` for all panels or use `when: []` for none.

Only a highlight also accepts a scalar `year: 1913`. If both filters are present, both must match. Pins, arrows and zones reject `year`.

### Arrows with waypoints

This example draws an illustrative route from Venice to Corfu in the 1913 panel. The arrow visits each `[longitude, latitude]` pair in order before reaching `to`.

```yaml
specVersion: "0.2"
years: [1913, 1919]
region:
  bbox: [11, 38, 22, 47]
layers:
  arrows:
    - kind: "maritime"
      when: [1913]
      from: [12.33, 45.44]
      waypoints: [[14.5, 43.5], [17.8, 41.5], [19.1, 40.2]]
      to: [19.92, 39.62]
```

Run `node packages/cli/dist/index.js validate examples/serbia-1913.yaml` after building. Validation checks the spec. Render with the intended pack to check data coverage and layout.

## Historical queries

These provider calls are separate from map specs. See [pack preparation and attribution](../data/README.md#historical-data-and-attribution) for GeoNames (CC BY 4.0), Pleiades (CC BY 3.0), CartoEra names (MIT) and The War Atlas (CC BY 4.0).

- `resolvePlace(name, year?)`, CLI `resolve-place <name> [--year <year>] --data <dir>`, MCP `resolve_place` with `name` and optional `year`. Lookup ignores case, surrounding whitespace, Latin combining accents and common apostrophes. IDs rank first, followed by active names, primary or localized labels, other named entries and aliases. An active period label takes priority for display. Integer `fromYear` and `toYear` are inclusive. Undated aliases alone provide no evidence of historical usage.
- Success returns `{query, found: true, place}` with longitude-first `coords`, `source`, and optional `historicalName` and `localizedNames`. A miss returns `found: false` with `missingReason: "missing"`. Equal top matches return `missingReason: "Ambiguous place name"` and `candidates` ordered by descending population then name, ID and coordinates. Retry with a selected ID.
- `listEvents(year, region?, windowYears = 5)`, CLI `list-events --year <year> [--window <n>] [--bbox west,south,east,north] --data <dir>`, MCP `list_events` with `year`, optional `region` and `windowYears`. Region is an inclusive WGS84 array [west, south, east, north]. The nonnegative integer window counts years in both directions, skipping year zero. Zero selects the target year alone.
- The result contains `requestedYear`, `windowYears` and `events` sorted by absolute year distance, name and ID. Each event has `id`, `name`, `year`, `war` (slug), `coords`, `precision` and `source`. Queries never snap to border slices. Empty results can reflect missing coverage, including legacy packs without events.
