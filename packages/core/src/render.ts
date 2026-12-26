import { resolveChrome } from "./chrome.js";
import { escapeXml } from "./xml.js";
import { renderAtlas, type MapDataset } from "./atlas.js";
import { validateSpec, type CartoEraSpec } from "./spec.js";
import { defaultRegistry } from "./registry.js";

export interface RenderDiagnostics {
  requestedYears: number[];
  resolvedYears: number[];
  dataSources: string[];
  warnings: string[];
  warningDetails: {
    path?: string;
    severity?: "warning";
    code:
      | "time-snap"
      | "layer-unavailable"
      | "route-too-short"
      | "route-zero-length"
      | "ambiguous-polity"
      | "missing-polity"
      | "hidden-label"
      | "clipped-label"
      | "low-coverage"
      | "missing-place"
      | "missing-pack";
    message: string;
    year?: number;
  }[];
}

export interface RenderResult {
  svg: string;
  width: number;
  height: number;
  diagnostics: RenderDiagnostics;
}

export function renderMapSvg(
  spec: CartoEraSpec,
  dataset?: MapDataset,
  registry = defaultRegistry,
): RenderResult {
  registry = registry.freeze();
  const validation = validateSpec(spec, registry);
  if (!validation.valid) {
    const details = validation.issues
      .map((i) => `${i.path || "spec"}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid CartoEraSpec: ${details}`);
  }

  if (dataset) return renderAtlas(spec, dataset, registry);
  const theme = registry.require("theme", spec.theme ?? "editorial-atlas");
  const width = spec.size?.width ?? 1200;
  const height = spec.size?.height ?? 800;
  const years = spec.years ?? [spec.year as number];
  const chrome = resolveChrome(spec, registry);
  const title = chrome.title.visible ? spec.title : undefined;
  const attribution = `CartoEra v0.2 · Borders: pending basemap pack (${years.join(" / ")})`;

  const svg = [
    `<svg data-chrome="${chrome.id}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `  <rect width="100%" height="100%" fill="${theme.colors.ocean}" />`,
    title && `  <text x="18" y="35" fill="${theme.colors.textPrimary}" font-family="${escapeXml(theme.typography.titleFont)}" font-size="21" font-weight="600">${escapeXml(title)}</text>`,
    title && spec.subtitle
      ? `  <text x="18" y="56" fill="${theme.colors.textSecondary}" font-family="${escapeXml(theme.typography.labelFont)}" font-size="16">${escapeXml(spec.subtitle)}</text>`
      : "",
    chrome.credit.visible && `  <text x="${width - 12}" y="${height - 10}" text-anchor="end" fill="${theme.colors.attribution}" font-family="${escapeXml(theme.typography.monoFont)}" font-size="12">${escapeXml(attribution)}</text>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    svg,
    width,
    height,
    diagnostics: {
      requestedYears: years,
      resolvedYears: [],
      dataSources: [],
      warnings: ["No data pack loaded"],
      warningDetails: [
        { code: "missing-pack", message: "No data pack loaded" },
      ],
    },
  };
}
