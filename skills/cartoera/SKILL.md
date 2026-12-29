---
name: cartoera
description: Create historical maps with CartoEra MCP. Use for dated borders, polity comparisons, place names, battle locations and SVG or PNG maps grounded in a local data pack.
---

# CartoEra

1. Call `list_capabilities` before choosing a theme, preset or symbol. Use supported values only.
2. Query the evidence. Call `list_polities` with `year`, optional `region` and optional `query`. Call `resolve_place` with `name` and `year`, and `list_events` with `year`, `region` and `windowYears` for battles. Use negative years for BCE and skip year zero. Check candidates, precision, source and resolved year. Disclose nearest-year substitutions. Treat `missing`, `found: false` and empty results as gaps in coverage. Ask for clarification if the location remains ambiguous.
3. Write minimal YAML using returned polity names. For example, after confirming Kingdom of Serbia in 1913, use

   ```yaml
   specVersion: "0.2"
   year: 1913
   region: {bbox: [16, 40, 25, 47]}
   layers:
     highlight:
       - {polity: Kingdom of Serbia}
   ```

   Use longitude before latitude. Reserve `layers.pins`, `layers.arrows` and `layers.zones` for supported narrative overlays or gaps with independently supplied evidence. Never invent boundaries, coordinates or routes. Mark disputed or estimated zones with hatching or dashes.
4. Parse YAML to an object, check it with `validate_spec`, then call `render_map` with that object as `spec` and `format` set to `svg` or `png`. The default pack downloads on first data access.
5. Inspect `diagnostics.warnings`. Correct missing highlights, clipped content and collisions, then render again. Deliver the SVG or PNG path with remaining caveats, source credits and actual border dates.
