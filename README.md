# CartoEra — Historical Map as Code

A deterministic, publication-grade historical map engine for humans and AI agents.

[![License MIT](https://img.shields.io/badge/license-MIT-246454)](LICENSE)
![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-246454)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

[Quickstart](#quickstart) · [Map spec](docs/SPEC.md) · [Reproduce the gallery](examples/framework-showcase/README.md) · [Data survey](docs/DATA_SURVEY.md)

[![Tang China and the Western Regions in 750, with English labels over dark relief](docs/assets/hero-tang-750-dark.png)](examples/showcase-en/tang-750-dark.yaml)

**Tang China, 750** · [View the YAML](examples/showcase-en/tang-750-dark.yaml) · [Full resolution](docs/assets/hero-tang-750-dark.png)

## Why CartoEra?

Ask an agent to map Serbia in 1913. It can query the available polities, select `Kingdom of Serbia` and write a short YAML or JSON spec. You can review the date, the places and every annotation before the map is drawn.

CartoEra reads geographic data from a local pack, fits the projection, places labels around obstacles and renders editable SVG or high-resolution PNG. The language model interprets historical intent. The engine draws the boundaries from source geometry. You can change the theme or compare years without redrawing a border or running desktop GIS.

When a year is missing, CartoEra shows which year it used. Choose `timePolicy: strict` to require an exact slice. A source can still be incomplete or contested. Review its coverage before publishing.

## Gallery

**Serbia & Yugoslavia, 1878–1995** · Compare four years at a common scale. The 1995 shading follows Cliopatria’s Serbia-Montenegro record and includes parts of Bosnia and Herzegovina. [YAML source](examples/showcase-en/serbia-evolution.yaml)

![A sequence of maps showing changes in Serbia and neighboring territories](docs/assets/hero-serbia-evolution.png)

**Napoleon’s campaign, 1812** · Follow the schematic advance from Warsaw through Smolensk to Moscow. [YAML source](examples/showcase-en/napoleon-1812.yaml)

![Napoleon’s 1812 campaign with annotated routes and geographic context](docs/assets/hero-napoleon-1812.png)

**Cartographic primitives** · Explore 10 markers, 8 routes and 4 zone styles arranged for illustration over 1812 Europe. [YAML source](examples/showcase-en/primitives-gallery.yaml)

![Reference sheet for point symbols, route styles and zone treatments](docs/assets/hero-primitives-gallery.png)

## Minimal YAML example

Save this as `map.yaml`. Coordinates are longitude first.

```yaml
specVersion: "0.2"
title: Serbia and its neighbors in 1913
year: 1913
locale: en
theme: editorial-atlas
region:
  bbox: [16, 40, 25, 47]
basemap:
  preset: physical-atlas
layers:
  highlight:
    - {polity: Kingdom of Serbia, label: Serbia}
    - {polity: Austria-Hungary, role: secondary}
  pins:
    - {name: Belgrade, coords: [20.45, 44.81], kind: capital}
```

The [full YAML](examples/serbia-1913.yaml) and [equivalent JSON](examples/serbia-1913.json) add two places and a schematic route.

## Six reusable framework units

1. **Basemaps** control physical layers independently of color and typography. Choose `physical-atlas`, `clean-minimal`, `terrain-heavy` or `monochrome-print`.
2. **Time and geography** resolve polities and places against a pack. Author-supplied points, routes and estimates stay separate from lookup results.
3. **Names** fall back from explicit labels to period names, qualified modern equivalents and available originals. Use one language or a bilingual pair.
4. **Primitives** include 10 pin symbols, 8 route styles and 4 zone presets for disputed, sphere, occupied and region-label. The last sets text along an axis without a fill.
5. **Design tokens** coordinate color, type and strokes across `editorial-atlas`, `editorial-brief` and `dark-presentation`.
6. **Registry and diagnostics** let you register reusable styles and inspect structured warnings about missing features, time selection and layout.

Read the [architecture](docs/ARCHITECTURE.md) or explore the [framework design](docs/FRAMEWORK_DESIGN.md).

## Quickstart

### CLI

Use Node.js 20 or newer, pnpm and Python 3.10+ for the offline pack builder. The commands below build the workspace and prepare a regional pack for 1913.

```sh
git clone https://github.com/TigerkidYang/cartoera.git
cd cartoera
pnpm install
pnpm build
python -m pip install "shapely>=2.1" Pillow
python data/scripts/build-pack.py --years 1913,1919 --bbox 4,33,37,54 --out data/cache/lecture
```

The first build downloads source files. Subsequent builds reuse the local cache. The `cartoera` CLI runs directly from the checkout with Node.

```sh
node packages/cli/dist/index.js list-presets
node packages/cli/dist/index.js list-polities --year 1913 --data data/cache/lecture
node packages/cli/dist/index.js render examples/serbia-1913.yaml --data data/cache/lecture -o serbia.svg
node packages/cli/dist/index.js render examples/serbia-1913.json --data data/cache/lecture -o serbia.png --scale 2
```

Substitute `map.yaml` to render the minimal example. See [building data packs](data/README.md) for additional years and regions.

### MCP server

Add `@cartoera/mcp` to an agent that supports local stdio servers. Replace all three paths with absolute paths on the host.

```json
{
  "mcpServers": {
    "cartoera": {
      "command": "node",
      "args": ["/path/to/cartoera/packages/mcp/dist/index.js"],
      "env": {
        "CARTOERA_DATA": "/path/to/cartoera/data/cache/lecture",
        "CARTOERA_OUTPUT": "/path/to/cartoera/output"
      }
    }
  }
}
```

After `pnpm build`, run `node --test packages/mcp/tools.test.mjs` for a stdio smoke test.
It checks discovery, validation without data and recovery when a pack appears in the configured directory.

Try asking your agent to **list the polities in the 1913 pack, find Belgrade and render Serbia with its neighbors**. The agent can call `list_capabilities`, `list_polities` and `resolve_place`, then pass a parsed spec to `validate_spec` and `render_map`.

## Historical lookups

Build an [enriched pack](data/README.md) and run the CLI from the repository root.

~~~sh
python data/scripts/build-pack.py --years 117,750,1450,1917 --bbox=-10,20,125,62 --out data/cache/enriched-test
node packages/cli/dist/index.js resolve-place Istanbul --year 1450 --data data/cache/enriched-test
node packages/cli/dist/index.js list-events --year 1917 --window 5 --bbox 10,40,20,50 --data data/cache/enriched-test
~~~

With `CARTOERA_DATA` pointing to that directory, call MCP `resolve_place` with `{"name":"Istanbul","year":1450}` for Constantinople or `list_events` with `{"year":1917,"windowYears":5,"region":[10,40,20,50]}`. Inspect candidates before choosing coordinates for an ambiguous place. [Query semantics](docs/SPEC.md#historical-queries) cover dates and missing records.

## Data sources and licensing

| Source | Role | Terms |
| --- | --- | --- |
| [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) | Historical polity geometry selected by year, clipped and simplified for regional packs | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit the creators, link the license and identify changes. |
| [Natural Earth](https://www.naturalearthdata.com/) | Modern land, rivers, lakes and shaded relief | [Public domain](https://www.naturalearthdata.com/about/terms-of-use/) |
| [GeoNames](https://www.geonames.org/) | Filtered cities and aliases | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Pleiades contributors](https://pleiades.stoa.org/downloads) | Joined classical sites and name evidence | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [The War Atlas](https://github.com/Purcell-Analytics/war_atlas_data) | Filtered and reformatted battle records | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [CartoEra curated names](data/curated/historical-names.json) | Multilingual labels and dated preferences | MIT |
| Planned thematic packs | OpenHistoricalMap and regional collections | Review each source and feature before redistribution. |
| Planned bring-your-own data | Local CHGIS and CShapes adapters | Obtain the original data separately and follow its use and redistribution restrictions. |

The [data survey](docs/DATA_SURVEY.md) records coverage probes and licensing constraints. Modern rivers and coastlines provide geographic context. Historical courses require separate evidence.

## Monorepo and roadmap

| Directory | Responsibility |
| --- | --- |
| [packages/core](packages/core/) | Isomorphic TypeScript validation, data access, projection and SVG |
| [packages/cli](packages/cli/) | Local queries, validation and SVG/PNG export |
| [packages/mcp](packages/mcp/) | Agent tools over stdio |
| [apps/web](apps/web/) | Planned static playground |
| [data](data/) | Offline pack builder |
| [examples](examples/) | Runnable specs and multilingual fixtures |
| [docs](docs/) | Architecture, research and design |

**Framework v0.2** ships local rendering, comparison panels, multilingual labels and reusable styles. Next priorities include the static editor, richer dated gazetteers and independently licensed packs. See the [technology plan](docs/TECH_STACK.md) for proposals and benchmarks.

Before contributing, read [AGENTS.md](AGENTS.md) and run `pnpm build`, `pnpm typecheck` and `pnpm test`.

## License

CartoEra code is available under the [MIT License](LICENSE). Geographic data retains its source terms.
