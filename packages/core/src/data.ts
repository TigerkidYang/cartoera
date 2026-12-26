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
  source?: string;
  fromYear?: number;
  toYear?: number;
}
export interface PlaceRecord {
  id?: string;
  fromYear?: number;
  toYear?: number;
  population?: number;
  countryCode?: string;
  alternateNames?: string[];
  classicalSites?: {
    id: string;
    name: string;
    coords: LonLat;
    fromYear?: number;
    toYear?: number;
  }[];
  names?: NameEntry[];
  localizedNames?: Record<string, string>;
  name: string;
  historicalName?: string;
  coords: LonLat;
  source: string;
}

export interface EventRecord {
  id: string;
  name: string;
  year: number;
  war: string;
  coords: LonLat;
  precision: string;
  source: string;
}

export interface EventQueryResult {
  requestedYear: number;
  windowYears: number;
  events: EventRecord[];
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
  candidates?: PlaceRecord[];
  missingReason?: string;
}

/**
 * Abstraction for historical basemap and gazetteer providers.
 * Separates deterministic querying from user/AI-injected geometry.
 */
export interface HistoricalDataProvider {
  listPolities(year: number, region?: BBox): Promise<PolityQueryResult>;
  listEvents(
    year: number,
    region?: BBox,
    windowYears?: number,
  ): Promise<EventQueryResult>;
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

function normalizeName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .replace(/['’ʼ]/g, "")
    .normalize("NFC");
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function activeName(n: NameEntry, year: number) {
  if (!n.valid)
    return (
      (n.fromYear !== undefined || n.toYear !== undefined) &&
      (n.fromYear ?? -Infinity) <= year &&
      year <= (n.toYear ?? Infinity)
    );
  const [start, end] = n.valid;
  const first = parseInt(String(start));
  return (
    (first < year ||
      (first === year &&
        (typeof start === "number" || start.endsWith("-01-01")))) &&
    (typeof end === "number" ? year <= end : year < parseInt(end))
  );
}

function atYear(place: PlaceRecord, key: string, year?: number): PlaceRecord {
  if (year === undefined) return place;
  const active = place.names
    ?.filter((n) => n.usage !== "modern" && activeName(n, year))
    .sort(
      (a, b) =>
        Number(!!b.preferred) - Number(!!a.preferred) ||
        Number(b.usage === "period") - Number(a.usage === "period") ||
        compare(a.text, b.text),
    );
  if (!active?.length) return place;
  const localizedNames: Record<string, string> = {};
  for (const n of active) localizedNames[n.lang] ??= n.text;
  const matched = active.find((n) => normalizeName(n.text) === key);
  const period =
    active.find((n) => n.usage === "period" && n.lang === "en") ??
    active.find((n) => n.usage === "period");
  return {
    ...place,
    historicalName:
      period?.text ??
      place.historicalName ??
      matched?.text ??
      localizedNames.en ??
      active[0].text,
    localizedNames: { ...place.localizedNames, ...localizedNames },
  };
}

// The regional query uses planar coordinates. Scan polygon vertices directly
// to avoid creating a D3 stream and temporary arrays for each cold feature.
function planarBounds(feature: MapDataset["polities"][number][number]): BBox {
  const geometry = feature.geometry;
  if (geometry?.type !== "Polygon" && geometry?.type !== "MultiPolygon")
    return geoPath().bounds(feature).flat() as BBox;
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity;
  const polygons =
    geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const polygon of polygons)
    for (const ring of polygon)
      for (let i = 0; i < ring.length; i++) {
        const point = ring[i];
        west = Math.min(west, point[0]);
        south = Math.min(south, point[1]);
        east = Math.max(east, point[0]);
        north = Math.max(north, point[1]);
      }
  return [west, south, east, north];
}

export class InMemoryDataProvider implements HistoricalDataProvider {
  constructor(private readonly data: MapDataset) {}
  async loadDataset() {
    return this.data;
  }
  private readonly slices = new WeakMap<
    MapDataset["polities"][number],
    {
      bounds: BBox[];
      region?: BBox;
      names?: string[];
    }
  >();

  async listPolities(requestedYear: number, region?: BBox) {
    const resolvedYear = nearestYear(this.data, requestedYear),
      source = borderSource(this.data, resolvedYear);
    const features = this.data.polities[resolvedYear];
    let index = this.slices.get(features);
    if (!index) {
      index = { bounds: [] };
      this.slices.set(features, index);
    }
    const previous = index.region;
    const same = region
      ? previous && region.every((v, i) => v === previous[i])
      : !previous;
    if (!same || !index.names) {
      const path =
        region &&
        geoPath(
          geoIdentity().clipExtent([
            [region[0], region[1]],
            [region[2], region[3]],
          ]),
        );
      const names = new Set<string>();
      for (const [i, f] of features.entries()) {
        if (!f.properties?.Name) continue;
        if (region && path) {
          // Match geoIdentity's planar clipping, including holes and edge contacts.
          const [w, s, e, n] = (index.bounds[i] ??= planarBounds(f));
          if (
            e < region[0] ||
            n < region[1] ||
            w > region[2] ||
            s > region[3] ||
            !(path.area(f) > 0)
          )
            continue;
        }
        names.add(f.properties.Name);
      }
      index.names = [...names].sort();
      index.region = region && [...region];
    }
    return {
      requestedYear,
      resolvedYear,
      snapped: requestedYear !== resolvedYear,
      source,
      polities: index.names.map((name) => ({
        name,
        id: name,
        source,
        year: resolvedYear,
      })),
    };
  }
  async listEvents(
    requestedYear: number,
    region?: BBox,
    windowYears = 5,
  ): Promise<EventQueryResult> {
    if (!Number.isSafeInteger(requestedYear) || !requestedYear)
      throw Error("Expected nonzero integer year");
    if (!Number.isSafeInteger(windowYears) || windowYears < 0)
      throw Error("Expected nonnegative integer window");
    if (
      region &&
      (region.length !== 4 ||
        !region.every(Number.isFinite) ||
        region[0] < -180 ||
        region[2] > 180 ||
        region[1] < -90 ||
        region[3] > 90 ||
        region[0] > region[2] ||
        region[1] > region[3])
    )
      throw Error("Expected WGS84 bbox [minLon,minLat,maxLon,maxLat]");
    const distance = (e: EventRecord) =>
      Math.abs(serial(e.year) - serial(requestedYear));
    const events = (this.data.events ?? [])
      .filter((e) => {
        if (distance(e) > windowYears) return false;
        if (!region) return true;
        const [x, y] = e.coords;
        return (
          region[0] <= x && x <= region[2] && region[1] <= y && y <= region[3]
        );
      })
      .sort(
        (a, b) =>
          distance(a) - distance(b) ||
          compare(a.name, b.name) ||
          compare(a.id, b.id),
      );
    return { requestedYear, windowYears, events };
  }

  // Build once per provider. Only matched records need temporal filtering.
  private index?: Map<string, PlaceRecord[]>;
  private placeIndex() {
    if (this.index) return this.index;
    const index = new Map<string, PlaceRecord[]>();
    for (const p of this.data.places ?? []) {
      const aliases = [
        p.id,
        ...(p.classicalSites ?? []).map((site) => site.id),
        p.name,
        p.historicalName,
        ...Object.values(p.localizedNames ?? {}),
        ...(p.names ?? []).map((n) => n.text),
        ...(p.alternateNames ?? []),
      ];
      for (const alias of aliases) {
        if (!alias) continue;
        const key = normalizeName(alias);
        if (!key) continue;
        const entries = index.get(key);
        if (!entries) index.set(key, [p]);
        else if (entries.at(-1) !== p) entries.push(p);
      }
    }
    return (this.index = index);
  }

  async resolvePlace(
    query: string,
    year?: number,
  ): Promise<PlaceResolutionResult> {
    const key = normalizeName(query);
    let best = 0;
    const candidates: PlaceRecord[] = [];
    for (const p of this.placeIndex().get(key) ?? []) {
      if (
        year !== undefined &&
        (year < (p.fromYear ?? -Infinity) || year > (p.toYear ?? Infinity))
      )
        continue;
      const matches = (v?: string) => !!v && normalizeName(v) === key;
      const entries = p.names?.filter((n) => matches(n.text)) ?? [];
      const score =
        matches(p.id) || p.classicalSites?.some((site) => matches(site.id))
          ? 5
          : year !== undefined && entries.some((n) => activeName(n, year))
            ? 4
            : [
                  p.name,
                  p.historicalName,
                  ...Object.values(p.localizedNames ?? {}),
                ].some(matches)
              ? 3
              : entries.length
                ? 2
                : 1;
      if (score < best) continue;
      if (score > best) candidates.length = 0;
      best = score;
      candidates.push(atYear(p, key, year));
    }
    if (!best) return { query, found: false, missingReason: "missing" };
    if (candidates.length === 1)
      return { query, found: true, place: candidates[0] };
    candidates.sort(
      (a, b) =>
        (b.population ?? 0) - (a.population ?? 0) ||
        compare(a.name, b.name) ||
        compare(a.id ?? "", b.id ?? "") ||
        a.coords[0] - b.coords[0] ||
        a.coords[1] - b.coords[1],
    );
    return {
      query,
      found: false,
      missingReason: "Ambiguous place name",
      candidates,
    };
  }
}
