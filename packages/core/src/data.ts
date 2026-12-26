import type { BBox, LonLat } from "./spec.js";

export interface PolityRecord {
  id: string;
  name: string;
  localizedNames?: Record<string, string>;
  year: number;
  source: string;
}

export interface NameEntry {
  lang: string;
  text: string;
  usage: "period" | "modern" | "original";
  valid?: [number | string, number | string];
  preferred?: boolean;
}
export interface PlaceRecord {
  id?: string;
  names?: NameEntry[];
  localizedNames?: Record<string, string>;
  name: string;
  historicalName?: string;
  coords: LonLat;
  source: string;
}

export interface PolityQueryResult {
  requestedYear: number;
  resolvedYear: number;
  snapped: boolean;
  source: string;
  polities: PolityRecord[];
}

export interface PlaceResolutionResult {
  query: string;
  found: boolean;
  place?: PlaceRecord;
  missingReason?: string;
}

/**
 * Abstraction for historical basemap and gazetteer providers.
 * Separates deterministic querying from user/AI-injected geometry.
 */
export interface HistoricalDataProvider {
  listPolities(year: number, region?: BBox): Promise<PolityQueryResult>;
  resolvePlace(name: string, year?: number): Promise<PlaceResolutionResult>;
}
import type { MapDataset } from "./atlas.js";
import { geoIdentity, geoPath } from "d3-geo";

// The v0.1 builder bundled Natural Earth places, relief and Cliopatria.
function legacyPack(data: MapDataset) {
  return (
    data.shade &&
    data.bbox &&
    data.places?.[0]?.source === "Natural Earth 50m (modern)"
  );
}
export function borderSource(data: MapDataset, year: number): string {
  return (
    data.source ??
    data.polities[year]?.find((f) => typeof f.properties?.source === "string")
      ?.properties?.source ??
    (legacyPack(data) ? "Cliopatria" : "unspecified")
  );
}
export function physicalSource(data: MapDataset): string {
  return (
    data.basemapSource ??
    (legacyPack(data) ? "Natural Earth 50m (Public Domain)" : "unspecified")
  );
}
const serial = (y: number) => (y < 0 ? y + 1 : y);
export function nearestYear(data: MapDataset, year: number) {
  const dates = Object.keys(data.polities)
    .map(Number)
    .sort((a, b) => a - b);
  if (!dates.length) throw Error("No border slices");
  const selected = dates.reduce((a, b) =>
    Math.abs(serial(b) - serial(year)) < Math.abs(serial(a) - serial(year))
      ? b
      : a,
  );
  const sources = new Set(
    data.polities[selected].map((f) => f.properties?.source).filter(Boolean),
  );
  if (sources.size > 1) throw Error("Mixed political sources for " + selected);
  return selected;
}

export class InMemoryDataProvider implements HistoricalDataProvider {
  constructor(private readonly data: MapDataset) {}
  async loadDataset() {
    return this.data;
  }
  async listPolities(requestedYear: number, region?: BBox) {
    const resolvedYear = nearestYear(this.data, requestedYear),
      source = borderSource(this.data, resolvedYear);
    const path =
      region &&
      geoPath(
        geoIdentity().clipExtent([
          [region[0], region[1]],
          [region[2], region[3]],
        ]),
      );
    const names = new Set<string>();
    for (const f of this.data.polities[resolvedYear])
      if (f.properties?.Name && (!path || path.area(f) > 0))
        names.add(f.properties.Name);
    return {
      requestedYear,
      resolvedYear,
      snapped: requestedYear !== resolvedYear,
      source,
      polities: [...names]
        .sort()
        .map((name) => ({ name, id: name, source, year: resolvedYear })),
    };
  }
  async resolvePlace(
    query: string,
    year?: number,
  ): Promise<PlaceResolutionResult> {
    const key = query.trim().toLowerCase();
    const hits = this.data.places?.filter(
      (p) =>
        [
          p.id,
          p.name,
          p.historicalName,
          ...(p.names ?? []).map((n) => n.text),
          ...Object.values(p.localizedNames ?? {}),
        ].some((n) => n?.toLowerCase() === key) &&
        (year === undefined ||
          ((p.fromYear ?? -Infinity) <= year &&
            year <= (p.toYear ?? Infinity))),
    );
    return hits?.length === 1
      ? { query, found: true, place: hits[0] }
      : {
          query,
          found: false,
          missingReason: hits?.length ? "ambiguous" : "missing",
        };
  }
}
