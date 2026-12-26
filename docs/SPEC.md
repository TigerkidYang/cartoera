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

## Full-bleed layout

The map fills the viewport. Single maps show a title card when supplied, a legend for matched highlights, a local scale bar where measurable and a source credit. Each overlay can be switched off independently. For a bare map use

```yaml
layout: {title: false, legend: false, scaleBar: false, attribution: false, yearBadge: false}
```

Legacy legend values `auto` and `outside` use the floating legend. `off` is equivalent to false. Notes are stored in the SVG description. Comparison panels share a projection with two SVG units between panels. They show a year and optional `panelTitles` entry by default, plus a source credit for snapped years. Enable `scaleBar` or `attribution` explicitly to show them in every panel. Keep source credits alongside published maps when hiding attribution.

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

Use `when` to restrict a feature to requested panel years. Run `node packages/cli/dist/index.js validate examples/serbia-1913.yaml` after building. Validation checks the spec. Render with the intended pack to check data coverage and layout.
