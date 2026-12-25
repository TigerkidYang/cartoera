import type { BBox, LonLat } from "./spec.js";

export interface PolityRecord {
  id: string;
  name: string;
  localizedNames?: Record<string, string>;
  year: number;
  source: string;
}

export interface PlaceRecord {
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
