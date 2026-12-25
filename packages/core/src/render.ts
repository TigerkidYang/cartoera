import { validateSpec, type CartoEraSpec } from "./spec.js";
import { getTheme } from "./themes.js";

export interface RenderDiagnostics {
  requestedYears: number[];
  resolvedYears: number[];
  dataSources: string[];
  warnings: string[];
}

export interface RenderResult {
  svg: string;
  width: number;
  height: number;
  diagnostics: RenderDiagnostics;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Renders a CartoEraSpec into a deterministic SVG document.
 * v0.0 scaffold: validates spec, applies editorial theme, and emits structured diagnostics.
 * Full D3-geo + TopoJSON basemap projection is scheduled for v0.1.
 */
export function renderMapSvg(spec: CartoEraSpec): RenderResult {
  const validation = validateSpec(spec);
  if (!validation.valid) {
    const details = validation.issues.map((i) => `${i.path || "spec"}: ${i.message}`).join("; ");
    throw new Error(`Invalid CartoEraSpec: ${details}`);
  }

  const theme = getTheme(spec.theme);
  const width = spec.size?.width ?? 1200;
  const height = spec.size?.height ?? 800;
  const years = spec.years ?? [spec.year as number];
  const title = spec.title ?? `Historical Map (${years.join(", ")})`;
  const attribution = `CartoEra v0.1-dev · Borders: pending basemap pack (${years.join(" / ")})`;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `  <rect width="100%" height="100%" fill="${theme.colors.ocean}" />`,
    `  <rect x="32" y="32" width="${width - 64}" height="${height - 64}" rx="4" fill="${theme.colors.land}" stroke="${theme.colors.border}" stroke-width="1" />`,
    `  <text x="64" y="92" fill="${theme.colors.textPrimary}" font-family="${escapeXml(theme.typography.titleFont)}" font-size="32" font-weight="600">${escapeXml(title)}</text>`,
    spec.subtitle
      ? `  <text x="64" y="124" fill="${theme.colors.textSecondary}" font-family="${escapeXml(theme.typography.labelFont)}" font-size="16">${escapeXml(spec.subtitle)}</text>`
      : "",
    `  <text x="${width - 56}" y="${height - 48}" text-anchor="end" fill="${theme.colors.attribution}" font-family="${escapeXml(theme.typography.monoFont)}" font-size="12">${escapeXml(attribution)}</text>`,
    `</svg>`
  ]
    .filter(Boolean)
    .join("\n");

  return {
    svg,
    width,
    height,
    diagnostics: {
      requestedYears: years,
      resolvedYears: years,
      dataSources: [],
      warnings: ["Basemap TopoJSON data pack is not yet loaded; rendered placeholder frame."]
    }
  };
}
