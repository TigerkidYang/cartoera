#!/usr/bin/env node
import { THEMES, type CartoEraSpec, renderMapSvg } from "@cartoera/core";

/**
 * Planned MCP tool definitions for CartoEra (v0.1):
 * - list_polities(year, region?): Anti-hallucination polity lookup for a given year.
 * - resolve_place(name, year?): Historical & modern gazetteer resolution.
 * - render_map(spec): Deterministic SVG/PNG generation with layout diagnostics.
 */
export const MCP_TOOL_CATALOG = [
  {
    name: "list_polities",
    description: "List known historical polities available in the basemap for a target year (with honest time-snapping metadata)."
  },
  {
    name: "resolve_place",
    description: "Resolve a historical or modern place name to coordinates and era-appropriate names."
  },
  {
    name: "render_map",
    description: "Render a declarative CartoEraSpec into publication-grade SVG/PNG with layout self-check diagnostics."
  }
] as const;

export function getServerCapabilities() {
  return {
    name: "@cartoera/mcp",
    version: "0.1.0",
    themes: Object.keys(THEMES),
    tools: MCP_TOOL_CATALOG,
    renderPreview: (spec: CartoEraSpec) => renderMapSvg(spec)
  };
}
