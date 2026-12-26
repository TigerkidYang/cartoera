# CartoEra framework design

**Design proposal based on `main@4eee1c0`.** Interfaces and YAML describe target contracts. Section 9 records the migration plan. See the [showcase guide](../examples/framework-showcase/README.md) for shipped v0.2 behavior. Treat demo/* IDs and slice years as fixtures only.

Separate reviewable facts, replaceable visual recipes and per-map inputs. A query yields a lockable slice reference. Compilation produces a drawing plan with evidence and layout. A theme may reflow labels but must preserve dates, identities, route nodes and evidence grades.

## 1. Design precedents

|System|Mechanism|Application and limits|
| --- | --- | --- |
|Grammar of Graphics [ggplot2 layer](https://ggplot2.tidyverse.org/reference/layer.html), Vega-Lite [Mark](https://vega.github.io/vega-lite/docs/mark.html) and [Config](https://vega.github.io/vega-lite/docs/config.html)|Layers separate data, mappings and geometry and inherit global mappings. Marks expand from types to objects. Config supplies shared defaults|Use kind: retreat to select stroke, head and legend together. Override width alone. Avoid duplicated parameters and factual inference through encoding|
|MapLibre [Layers](https://maplibre.org/maplibre-style-spec/layers/), [Expressions](https://maplibre.org/maplibre-style-spec/expressions/), [Sprite](https://maplibre.org/maplibre-style-spec/sprite/)|Ordered layers share sources. Symbol layout places text and icons, paint styles them and icon-image resolves named sprites|Derive faces, edges and labels from one topology. Compile symbol IDs to SVG defs. Limit expressions to get, match and coalesce semantics. Protect evidence order|
|Mermaid [Flowchart](https://mermaid.js.org/syntax/flowchart.html) and [Theming](https://mermaid.js.org/config/theming.html)|Separate node IDs from text, reuse classDef and derive base colors with themeVariables|Reference stable pin IDs and pass tokens only. Avoid edge indices and agent-authored CSS|
|QGIS [raster](https://docs.qgis.org/latest/en/docs/user_manual/working_with_raster/raster_properties.html) and [vector rendering](https://docs.qgis.org/latest/en/docs/user_manual/working_with_vector/vector_properties.html), [CartoCSS](https://cartocss.readthedocs.io/en/latest/styling_concepts.html)|Configurable hillshade lighting, categorized, graduated and rule-based styling, zoom groups|Fix lighting offline and blend at runtime. Separate city type and tier. Use output scale independently of zoom and desktop project files|
|[Axis Maps visual hierarchy](https://www.axismaps.com/guide/visual-hierarchy) and [Natural Earth scales](https://www.naturalearthdata.com/downloads/)|Contrast directs attention. Data comes at 1:110m, 1:50m and 1:10m|Prioritize subjects, events and key names over subdued relief. Simplify shared arcs together to prevent cracks. Scale cannot establish historical accuracy|

MapLibre might use `["coalesce",["get","name:zh-Hans"],["get","name:zh"],["get","name"]]`. Sources may omit these keys. Empty strings differ from null. Trim whitespace, normalize language keys and filter by validity. Modern tiles cannot authenticate historical names.

### Five design principles

1. **Expose defaults.** Agents specify entities and relations. The compiler can explain every default and its origin.
2. **Preserve identity, time and evidence.** Use IDs for references and names for display. Keep gaps visible and track author additions separately.
3. **Define precedence.** Basemaps select content, themes set visual scales and styles specify drawing rules. Give each override one resolution order.
4. **Version extensions.** Validate descriptors, reject scripts in instances and version new geometry capabilities explicitly.
5. **Make output auditable.** Pin dependencies, sort stably and standardize font metrics. Provide paths and fixes to machines. Always expose provenance and uncertainty to readers.

## 2. Framework boundaries and ownership

```text
Build in data/    Sources → review → topology → detail levels and name index → versioned static packs
                             ↓ Host selects and loads
Web / CLI / MCP   YAML or JSON → Spec                 Built-ins + extensions → frozen snapshot
                                  ↓
@cartoera/core    Read version → normalize → validate references ← snapshot
                                  ↓
                  Query → lock slice → fetch geometry and names ─┐
                  Inject → validate geometry and sources ────────┴→ facts per panel
                                  ↓
                  Project and select detail → recipes and tokens → layout → RenderPlan → SVG
                  All stages → diagnostics and source notes
Host              Display or save SVG, export PNG via CLI, return revision suggestions via MCP
```

|Domain|Built-ins|Packs|Spec|
| --- | --- | --- | --- |
|Basemap|Layer order, projection, LOD, four presets|Presets and physical data|Preset, switches, thresholds, paleocoast references|
|Data|Query protocol, snap order, topology decoding|Slices, indices, sources and licenses|Dates, extent, source preference, locks|
|Language|Fallback, bilingual layout, qualifiers|Dated names, translations, font metrics|locale, languages, label|
|Primitives|Area, point, line and zone semantics and geometry|Symbols, route recipes, patterns|Objects, endpoints, waypoints and estimates|
|Style|Token schema, three themes and evidence safeguards|Themes and constrained vector descriptors|theme, paletteSlot, style|
|Layout|Slots, collision handling, comparison grid|Spacing, type sizes and future slot templates|Title, legend position and columns|
|Diagnostics|Codes, severity, paths, provenance|Coverage, precision and credits|Editable fields. Factual warnings remain mandatory|

Hosts parse YAML and manage networking, caches, files and fonts. Core receives plain values and an injected asynchronous provider. After queries, `compile(resolved, snapshot, metrics) → RenderPlan` and `emitSvg(plan) → string` are pure synchronous functions. Plans hold panel projections, clips, ordered marks, text boxes, legend samples and evidence references. Legends reuse resolved map styles. Never serialize providers, functions or environment paths.

## 3. Unit 1 — Basemaps and physical geography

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

|Preset|Land, sea, coast|Relief and intensity|Max river rank|Lakes, graticule|
| --- | --- | --- | --- | --- |
|physical-atlas (default)|All|hillshade 0.22|2|On, off|
|clean-minimal|All|Off|Off|Off, off|
|terrain-heavy|All|hypsometric 0.55|4|On, off|
|monochrome-print|Land, coast|contour 0.30|2|On, on|

```yaml
theme: dark-presentation
basemap:
  preset: physical-atlas
  relief: { type: contour, intensity: 0.32 }
  rivers: { enabled: true, maxRank: 3 }
  paleoCoastline: { pack: demo/coasts, slice: c1, mode: overlay }
```

Presets store complete Physical values. Keep clip masks even when fills are off. monochrome-print selects printable layers. The theme provides grayscale. Normalize positive river ranks with 1 most important and retain rank ≤ maxRank. Multiply intensity [0,1] by theme gain and omit zero marks. Use offline tonal surfaces, elevation bands and attributed contours. Never decode DEMs at runtime. Skip optional missing assets with LAYER_UNAVAILABLE and fail on missing explicitly requested paleocoasts.

**Stack from bottom to top.** Sea → land → relief → graticule → polity fills → zone patterns → rivers and lakes → coast → boundaries → routes → pins → labels → furniture. Overlay paleocoasts above modern shores with distinct strokes and dated keys. Replacement requires complete contemporary masks and updates coastline and clipping only. Preserve polity geometry. Date and flag conflicting modern waters.

**Scale.** Fit coarse extents first. At center resolution ≥10, ≥2 or below 2 km/px select 110m, 50m or 10m respectively (million denominators). Record actual fallback detail without interpolation. Simplify shared arcs once offline and retain junctions. Default to Natural Earth globally, Albers tuned to center and latitude span regionally and polar Lambert equal-area at the poles. Exclude high-latitude Mercator. Unwrap around viewport center before splitting and projecting antimeridian crossings.


## 4. Unit 2 — Time, data and boundaries

Use [RFC 7946](https://www.rfc-editor.org/rfc/rfc7946) WGS84 decimal degrees, longitude first, finite within ±180 and ±90. South must precede north. West greater than east crosses the antimeridian. Decode TopoJSON transforms first. Use the proleptic Gregorian calendar with -1 followed by 1. Add one to negative years internally for astronomical leap and distance arithmetic without JS Date. Dates use optional minus and at least four year digits, e.g. `"-0221-03-01"`. Record original calendar, conversion basis and precision.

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
  valid?: [string, string]  // Evidence-backed half-open date interval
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

### One selector for queries and rendering

1. Resolve each request independently in author order. Reject duplicates, zero, fractional years and invalid dates. Filter capabilities, coverage and resources. sources is an ordered pack allowlist defaulting to the frozen registry order. Use one complete political layer per panel. Never silently splice years. For fit, search each candidate name index before verifying extent. Return coverage if none covers it.
2. Match years to annual slices, days to daily slices, or either to a validity interval covering the whole request. Annual data cannot prove a day. Measure closest day distance between intervals, treating years as full intervals. Overlaps score 0 but retain precision mismatches. strict keeps matches only. Default snap orders by match first, day distance, source rank, earlier reference date and slice ID by code point. preferSource moves source rank first and snaps within source.
3. For 1913 with [A,B], A offering 1900 and B offering 1912, snap picks B, preferSource picks A and strict reports missing. Even a 1913 annual B slice requires a downgrade for "1913-06-01". Never interpolate borders.
4. Return actual selection and set snapped on mismatch. Display request beside `Borders: ~1912 (B)` per panel. Remove the tilde for matches. Record version, license, credit and spatial precision independently of temporal precision. Omit resolvedYear without borders. Fail explicit political maps and allow point or line maps with a missing-border note.
5. Group locks by request and capability. Check version, content ID, coverage and policy. Return lockMismatch without reselection. load accepts selected assets only. Check format, object IDs and arc indices before decoding. Gazetteers record independent selections at the requested date.

**Query → Spec → Render.** Retain MCP list_polities(year, region?) and resolve_place(name, year?) and add Query objects. Undated lookup establishes index matches only. Return ambiguous candidates with sources. Write stable pack-qualified IDs into highlight, fit or place and four selection lock fields into locks. Recheck IDs through the same selector. Return found:false on misses. Keep injected coordinate pins and estimated zones out of subsequent indices.

```yaml
date: "1913-06-01"
timePolicy: snap
locks:
  - { at: "1913-06-01", capability: borders, pack: demo/atlas, version: "1.0.0", slice: y1912, contentId: fixture12 }
region: { fit: [demo/atlas/p1] }
```

## 5. Unit 3 — Multilingual and historical names

```ts
type Lang = string  // Validate BCP 47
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
      label: { zh-Hant: "\u8C9D\u723E\u683C\u52D2" }
```

Default to en with initial zh-Hans, zh-Hant and en support. Validate [BCP 47](https://www.rfc-editor.org/rfc/rfc5646) at runtime. Reserve bilingual as a mode requiring two distinct languages since TS string cannot exclude it. Associate names by entity ID. Search aliases and never join on display text.

|Rank|Resolve independently per language|Constraints|
| --- | --- | --- |
|1|Explicit label string replaces the block, dictionary replaces matching lines|Record author provenance without upgrading evidence|
|2|period valid throughout request, exact language before same-script parent|Use requested date. Require a validity interval|
|3|modern translation for the same entity|Qualify as modern alongside contemporary original when available, e.g. Original (modern X)|
|4|Available original, contemporary first, flag unknown date|Exclude known anachronisms as contemporary evidence. Hide and report NAME_MISSING if empty|

Break ties by preferred flag, source order and text code points. Warn with conflicting candidates. Never infer identity by proximity or convert scripts without evidence. Place primary above secondary at 0.8× primary size. Deduplicate identical text and share a collision box. Try theme font metrics in order, then report GLYPH_MISSING. Move whole blocks and keep modern qualifiers. Report featureId, requested and actual languages and basis for every fallback.

## 6. Unit 4 — Cartographic primitives and styles

### 6.1 Polities and boundaries

```ts
type Role = "primary" | "secondary" | "ally" | "rival" | "vassal" | "context"
type Color = string // Instances accept #RRGGBB only
interface Feature {
  id?: Id
  label?: Label
  note?: string
  when?: number[]  // Filter comparison panels by requested year
}
interface Highlight extends Feature {
  polity: Id
  role?: Role
  paletteSlot?: number
  style?: { fill?: Color, opacity?: number, borderWidth?: number }
}
```

primary emphasizes the subject, secondary adds lesser emphasis, ally harmonizes, rival contrasts, vassal uses a small lightness shift and context stays neutral. Highlights default to primary and other features to context. Roles describe narrative emphasis only.

Union IDs across panels. Reserve explicit zero-based slots first. Sort by role order and ID, cycling from the preferred slot past colors used by neighbors sharing positive-length arcs. Warn on explicit conflicts and fail out-of-range slots. On exhaustion add distinguishing patterns and PALETTE_EXHAUSTED. Lock each ID across panels. Explicit fill overrides both map and legend.

Draw each shared edge once using the most conservative grade from both sides and segment metadata. Use solid for exact, 5/3 dashes for approximate and 6/2/1/2 dash-dot with pattern for disputed. Warn and treat unknown as approximate. Snapping requires at least dashed uncertainty when dates differ. Preserve original grade and downgrade reason. Reject solid or zero-width overrides that erase evidence.

### 6.2 Cities and events

```ts
type PinKind = "capital" | "major-city" | "city" | "town" | "battle"
  | "treaty" | "religious" | "port" | "ruin" | "pass"
type Pin = Feature & ({ place: Id, coords?: never } | { coords: LonLat, place?: never }) & {
  kind?: PinKind
  tier?: 1 | 2 | 3
  style?: { symbol?: Id, size?: number, fill?: Color, offset?: [number, number] }
}
```

|Registry key|Silhouette|Default tier|
| --- | --- | --- |
|capital / major-city|Filled double ring / filled single ring|1 / 1|
|city / town|Solid circle / small open circle|2 / 3|
|battle / treaty|Crossed strokes / square seal|1 / 2|
|religious / port|Neutral diamond / anchor|2 / 2|
|ruin / pass|Broken square / facing slopes|3 / 2|

Default to city. Tiers 1, 2, 3 use diameters 12, 9, 6 SVG units and priorities 300, 200, 100. Use style.size or base diameter times theme multiplier. Offset labels only. Referenced IDs must be explicit and unique within a panel. Coordinates alone establish no historical presence.

```yaml
layers:
  highlight:
    - { polity: demo/atlas/p1, role: primary, paletteSlot: 0 }
    - { polity: demo/atlas/p2, role: ally, style: { opacity: 0.6 } }
  pins:
    - { id: a, coords: [20.45, 44.81], kind: capital, label: Belgrade }
    - { id: b, place: demo/gazetteer/b, kind: port, tier: 1 }
```


### 6.3 Routes and arrows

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

Initial registry values use viewBox units for width, dash array, gap beyond the symbol edge and label offset. Solid means an empty array. labelAt defaults to 0.5.

|kind|Width / dash|Head and decoration|Curvature|Gap / offset|
| --- | --- | --- | --- | --- |
|campaign (default)|3 / solid|triangle|0.12|4 / 6|
| retreat | 2 / 6,4 | open | -0.12 | 4 / 5 |
|migration|4 / solid|broad|0.18|5 / 7|
| trade | 2 / 2,3 | open | 0.08 | 3 / 5 |
| maritime | 2 / 8,3,2,3 | open | 0.20 | 4 / 5 |
|blocked|3 / solid|bar before obstruction|0.05|8 / 6|
|expansion|6 / solid|broad, widening taper|0.10|6 / 8|
|rail|1.5 / solid|none, ties every 6 units|0|3 / 5|

```yaml
layers:
  pins:
    - { id: origin, coords: [12, 42], kind: port }
  arrows:
    - from: { pin: origin }
      to: { name: Alexandria }
      waypoints: [[16, 36], [23, 34]]
      kind: maritime
      label: Illustrative sea route
      style: { curvature: 0.08, labelAt: 0.6 }
```

1. Resolve from, waypoints and to in order. Disambiguate bare names with resolvePlace. Skip the entire route with an error on any failure. No automatic routing. Maritime paths may cross land and rail styling proves no railway. Identify schematic routes in the legend.
2. Split antimeridian crossings before projection. For P and Q use midpoint plus `curvature × rotate90(Q−P)` as quadratic Bezier control, with screen y downward and curvature in [-0.5,0.5]. Zero gives a polyline. Merge consecutive duplicates and report ROUTE_ZERO_LENGTH if all coincide.
3. Trim symbol radius, halo and gap by arc length. Place the tangent-aligned tip at the trimmed end with default length 3× width. End blocked routes before the obstacle at to with a perpendicular bar. Omit heads at clipped endpoints. Shrink short heads to 1.5× width before reporting ROUTE_TOO_SHORT. Never reverse direction.
4. Interpret labelAt in [0,1] along the longest continuous visible segment. Try the requested fraction, 0.35, 0.65 and offsets on both sides. Reverse only the SVG textPath baseline for readability. Try a leader before LABEL_COLLISION. Recheck semantic constraints after recipe resolution, especially blocked endpoints.

### 6.4 Zones and patterns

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

|kind|Default pattern, angle/spacing/width|Outline|
| --- | --- | --- |
|disputed|cross-45, cross 45/8/1|Dash-dot|
|sphere|sparse-dot, dot 0/9/1.5|Long dash|
|occupied|diagonal, stripe 45/6/1|Short dash|
|region-label|None, text along axis|No polygon or administrative claim|

```yaml
layers:
  zones:
    - kind: sphere
      polygon: [[10, 40], [12, 40], [11, 42], [10, 40]]
      label: Estimated extent
      style: { pattern: diagonal }
    - kind: region-label
      axis: [[19.1, 45.4], [20.8, 45.5]]
      label: Vojvodina Plain
```

Require three distinct vertices, closure, positive absolute area and no self-intersection after unwrapping. Limit v0.2 to one exterior ring. Register local `<pattern patternUnits="userSpaceOnUse">` definitions deduplicated by panel, recipe and color. Spacing must exceed stroke width. Keep nonsolid outlines and legends for estimates. region-label reuses route baselines for elongated areas such as the Hexi Corridor.

### 6.5 Layout slots and collisions

Chrome is a registry recipe for title, legend, scale, attribution and border width. `layout.chrome` selects `full-bleed` by default. Other built-ins are `bare`, `academic-journal` and `editorial-plate`. The [specification](SPEC.md#map-chrome) lists defaults and overrides. The registry exposes `chromePresets`, `titleStyles` and `legendStyles` through `list()`, `listPresets()` and `listCapabilities()`.

Use `layout.title` and `layout.legend` to override individual fields. All four corners stack inward. Titles also support `outside-top` and `outside-bottom`. Legends support `outside-bottom` and `outside-right`. Attribution can join the bottom band. The planner measures headings, matched legend rows and credits before fitting the projection. Comparison cells use the largest required band on each side to keep a common scale. The renderer clips geography to that frame, reserves inside boxes for label avoidance and emits external marks outside the clip.

Title recipes include `floating-pill`, `minimal-text`, `academic-cartouche` and `caption-below`. Legend recipes include `floating-card`, `compact-inline`, `academic-box` and `borderless`. Both use theme ink and paper with numeric opacity, radius, stroke width and font size. Title recipes also set weight. Orientation belongs to the legend layout.

```ts
import { createRegistry, renderMapSvg } from "@cartoera/core";

const registry = createRegistry();
registry.register({
  type: "titleStyle", id: "lab/heading", version: "1", api: 1,
  value: { ...registry.require("titleStyle", "minimal-text"), weight: 700 },
});
registry.register({
  type: "legendStyle", id: "lab/key", version: "1", api: 1,
  value: { ...registry.require("legendStyle", "academic-box"), stroke: 0.5 },
});
const base = registry.require("chrome", "academic-journal");
registry.register({
  type: "chrome", id: "lab/figure", version: "1", api: 1,
  value: {
    ...base,
    title: { ...base.title, style: "lab/heading", placement: "outside-top" },
    legend: { ...base.legend, style: "lab/key", placement: "outside-right" },
  },
});
const figure = renderMapSvg(
  { ...spec, layout: { ...spec.layout, chrome: "lab/figure" } },
  dataset, registry.freeze(),
);
```

Registration validates and freezes a copy of each recipe. Map validation checks the selected IDs against the supplied snapshot. Custom IDs are local to that registry. The SVG identifies the selected preset with `data-chrome` and visible styles with `data-title-style` and `data-legend-style`.

## 7. Unit 5 — Themes and design tokens

Required structure after merging follows. Semantic presets reference rendering tokens by key. Use registered font IDs and positive SVG units for sizes, distances and strokes. Spacing may be zero. Opacity and blend coefficients lie in [0,1].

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

**Resolution order.** Parent → child → semantic recipe reads tokens → explicit style.preset or symbol/pattern → instance style → evidence and readability checks. Merge objects recursively, replace arrays and inherit omissions. Reject null, unknown keys, cycles and unresolved references. Apply multipliers before absolute overrides. Check slots, glyph coverage, strictly increasing elevation breaks and contrast against actual backgrounds. Test light and dark separately. Isolate terrain blending. Precompose ramps against the specified background and report degraded output when blending is unavailable.

This JSON assumes a locked parent in the same snapshot. TypeScript packages export equivalent constants only.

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

|Goal|Parent|Key adjustments|
| --- | --- | --- |
|Parchment|editorial-atlas|Warm paper, brown ink, serif type and subtle multiply|
|Economist-style briefing|editorial-brief|Off-white, red primary slot, compact sans scale and lower relief gain|
|Dark presentation|dark-presentation|Deep ocean, light text, dark halos, screen blending and larger symbols|
|Monochrome academic print|editorial-atlas|Discrete grayscale palettes and ramps, heavier hairlines, wider patterns and print basemap|

Reuse existing marks. Paper noise algorithms, projections and complex text shapers require new capability contracts. Themes cannot execute code.


## 8. Unit 6 — Registry and agent contract

### 8.1 Register once and compile against snapshots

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

- Reserve short built-in names. Third parties use publisher/name. Allow one exact version per type and ID per snapshot. Declare dependency versions. Check API major, dependency graph, data manifests and asset scope before atomic registration. Match data id/version to the enclosing descriptor for provider binding.
- Deep-copy and freeze per job, exporting versions by type/id. Prohibit global hot mutation. Accept only SVG path d values passing grammar and numeric budgets in SymbolDef. Reject arbitrary XML, scripts, links and events. Escape text. Reference registered styles explicitly without creating undeclared historical semantics.
- Publish strict JSON Schema by specVersion with extra properties disabled. Agents read snapshot IDs, semantic enums, coverage and capabilities before Query. Return UNSUPPORTED_CAPABILITY for unimplemented fields and same-type candidates for unknown IDs. Never silently substitute packs. Require unique YAML keys and JSON-compatible values.
- Default canvas 1200 × 800 with positive integer dimensions. Accept padding [0,0.5) or equivalent percentages, default 15%. Require exactly one of fit and bbox. Derive keys from explicit IDs or normalized paths. Avoid randomness, wall time and locale sorting.

### 8.2 Two ways to describe one map

Both target inputs use the same host snapshot and author-supplied points and schematic routes. They make no historical shipping claim. The first uses 15 lines.

```yaml
specVersion: "0.2"
title: Adriatic ports
year: 1913
locale: en
region:
  bbox: [11, 40, 20, 47]
layers:
  pins:
    - { id: a, coords: [12.34, 45.44], kind: port, label: Venice }
    - { id: b, coords: [18.09, 42.65], kind: port, label: Dubrovnik }
  arrows:
    - from: { pin: a }
      to: { pin: b }
      kind: maritime
      label: Illustrative sea route
```

```yaml
specVersion: "0.2"
title: Adriatic ports
year: 1913
locale: en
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
      label: Venice
      style: { size: 14, offset: [-12, -9] }
    - id: b
      coords: [18.09, 42.65]
      kind: port
      label: Dubrovnik
      style: { size: 12, offset: [12, 8] }
  arrows:
    - from: { pin: a }
      to: { pin: b }
      kind: maritime
      label: Illustrative sea route
      style:
        color: "#245c82"
        width: 2.6
        dash: [9, 3, 2, 3]
        curvature: 0.16
        gap: 6
        labelAt: 0.58
        labelOffset: 8
```

Compare resolved dates, bbox, pin coordinates, endpoint links, kind and label in regressions. Allow screen paths and layout to change. Actual path corrections require author waypoints and factual review.

### 8.3 Review, refinement and final output

```ts
interface Issue {
  code: string
  severity: "warning" | "error"
  path: string  // JSON Pointer into original input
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

1. **Review.** Validate, resolve and preview. Mark partial previews with errors as drafts. PLACE_AMBIGUOUS at /layers/arrows/0/to/name returns real candidates without selecting the first. TIME_SNAPPED returns panel selection and survives title edits.
2. **Refine.** For LABEL_COLLISION try /layers/pins/1/style/offset = [12,8]. Create missing style parents only for existing targets. Recompile with data and semantics locked. Compare collisions, missing items and facts. Accept only layout improvements without new errors or changed facts. Return control on repeated state or two rounds without improvement.
3. **Finalize.** Require no errors, visible mandatory items and sources matching locks. Keep snap, modern equivalent and injection notices. Save normalized Spec, snapshot manifest, font and metric versions, engine version and diagnostics. Assign stable defs IDs, round coordinates to 0.001 and compare SVG bytes. Test cross-backend font rasterization separately.

## 9. Migration from the design baseline to v0.2

The [Spec](./SPEC.md) and [architecture](./ARCHITECTURE.md) describe the direction. This historical plan distinguishes the initial implementation from the full target contracts above.

|Baseline|Initial v0.2 plan|Compatibility and future work|
| --- | --- | --- |
|[spec.ts](../packages/core/src/spec.ts) has a three-value ThemeId and basic year and region checks|Retain CartoEraSpec. Add SpecV2, routing, strict schema and normalization. Start with one year, bbox/fit, semantic primitives and limited style|Gate date and years grids by capability. Preserve old types and require new validation for final output|
|[themes.ts](../packages/core/src/themes.ts) has colors, typography, THEMES and getTheme fallback|Map three themes to Tokens with sizes, halos and multipliers. Register six asset types starting with built-ins and frozen snapshots|Keep THEMES and getTheme. Require exact IDs on new paths. Later add JSON packs, metrics and print checks|
|[data.ts](../packages/core/src/data.ts) exposes two HistoricalDataProvider Promise queries without geometry loading|Add manifests, annual selector, three policies, locks, geometry and provenance. Verify query/render agreement with a real static pack and dated monolingual fallback|Adapt new results to legacy annual shape. Old providers support queries only. Fail missing geometry. Extend dates, bilingual names, paleocoasts and detail levels|
|[render.ts](../packages/core/src/render.ts) has synchronous renderMapSvg frames and text, copied resolvedYears and string warnings|Add async prepareMap and synchronous compile and emitSvg. Start with one projection, major waters, light relief, polygons, edges, tiered pins, routes, patterns, collision handling, legend and factual footnotes|Keep placeholder signature and disclose behavior. Proposed renderMapV2 returns structured results. Extend heads, ties, curved text and grids|
|[index.ts](../packages/core/src/index.ts) re-exports four modules|Export new entries explicitly, namespace colliding draft types and use .js imports|Share schema and versions across CLI, MCP and static Web. Keep Node exports in hosts|

### Compatibility and delivery order

- Route unversioned input through legacy handling. Use the [existing example](../examples/serbia-1913.yaml) as a fixture. Map terrain to relief.enabled and rivers.enabled with explicit rivers first. Map emphasis to role and color to fill or stroke. Use name as default label with coords, otherwise query. Preserve landmark symbols without reclassifying ruins.
- Match old arrow strings to unique pins before gazetteer lookup. Convert solid/dashed to [] or [6,4] and retain curvature. Keep unclassified arrows neutral without assuming campaigns. Preserve estimated zones and original hatching or dashes without inferring disputes. Neutral compatibility values remain internal.
- Freeze versions and fixture snapshots before static data and selector, then compilation and SVG, then hosts. Consider placeholder deprecation only after explicit async migration. Preserve RenderDiagnostics.warnings element types.
- Core uses strict TypeScript, D3-geo, TopoJSON and SVG without fs/path, DOM, system font access or resvg. Confine QGIS, GDAL and mapshaper to offline data/ work. Static pages require no backend.

### Acceptance matrix

|Fixture|Assertions|
| --- | --- |
|-1 → 1, leap days, ties, stale locks|No year zero, reject invalid dates, stable sorting and no silent source switching|
|Homonyms, missing names, modern translations, renaming|Traceable candidates, qualified modern names and unchanged lookup after injection|
|Three themes × four presets, neighbors and disputed arcs|Stable facts, one stroke per arc and persistent disputes|
|Eight routes, short paths, antimeridian and dense bilingual text|Clear endpoints, no world-spanning joins or obstacle crossings, paths for glyph and collision warnings|
|Missing data, legacy examples and identical Web/CLI/MCP locks|No invented sources, stable old shapes and identical plans and SVG with matching metrics and engine|

Enable each test with its capability and assert explicit rejection beforehand. Run pnpm build, pnpm typecheck and existing tests. Review two decisions first — one coherent political layer per panel and a transition period with both async and legacy sync APIs.

