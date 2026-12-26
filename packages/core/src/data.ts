import type { BBox, LonLat } from "./spec.js";

export interface PolityRecord {
  aliases?: string[];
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
  missingReason?: string;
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
  listPolities(year: number, region?: BBox, query?: string): Promise<PolityQueryResult>;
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
    .replace(/['’ʼ‘ʻ＇]/gu, "")
    .replace(/[\p{Pd}\s]+/gu, " ")
    .trim()
    .normalize("NFC");
}

function aliasesFor(data: MapDataset, name: string, year?: number) {
  const aliases = (year !== undefined ? data.polityAliasesByYear?.[year]?.[name] : undefined)
    ?? data.polityAliases?.[name];
  return Array.isArray(aliases) ? aliases : [];
}

function polityStem(value: string) {
  return value
    .replace(/^(?:first|second|third|fourth|fifth) /, "")
    .replace(/^(?:grand duchy|kingdom|empire|republic|principality|duchy|sultanate|khanate|caliphate|confederation|commonwealth|federation) of (?:the )?/, "")
    .replace(/ (?:dynasty|empire|kingdom|republic|sultanate|khanate|caliphate|confederation|principality|duchy|federation|alliance)$/, "")
    .replace(/(?<=\p{Script=Han})(?:王朝|帝国|帝國|王国|王國|共和国|共和國|朝)$/u, "");
}

// Canonical matches take priority. Never break ties by polygon order.
export function resolvePolity(data: MapDataset, names: Iterable<string>, query: string, year?: number) {
  const key = normalizeName(query);
  const active = [...new Set(names)];
  const exact = active.filter(name => normalizeName(name) === key);
  if (exact.length || !key) return exact.sort();
  const stem = polityStem(key);
  return active.filter(name => [name, ...aliasesFor(data, name, year)].some(value => {
    const normalized = normalizeName(value);
    return normalized === key || polityStem(normalized) === stem;
  })).sort();
}

export function polityFeatures(data: MapDataset, year: number, query: string) {
  const slice = data.polities[year];
  const ids = slice.filter((f) => f.id != null && String(f.id) === query.trim());
  const matches = resolvePolity(data, new Set(slice.map((f) => f.properties?.Name).filter(Boolean)), query, year);
  const features = ids.length ? ids : matches.length === 1
    ? slice.filter((f) => f.properties?.Name === matches[0]) : [];
  return { features, ambiguous: !features.length && matches.length > 1 ? matches : [] };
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
        Number(b.lang === "la") - Number(a.lang === "la") ||
        Number(b.text === place.name && !place.classicalSites) -
          Number(a.text === place.name && !place.classicalSites) ||
        Number(b.text !== place.name) - Number(a.text !== place.name) ||
        (b.fromYear ?? -Infinity) - (a.fromYear ?? -Infinity) ||
        Number(b.lang !== "und") - Number(a.lang !== "und") ||
        a.text.length - b.text.length ||
        compare(a.text, b.text),
    );
  if (!active?.length) return place;
  const localizedNames: Record<string, string> = {};
  for (const n of active) localizedNames[n.lang] ??= n.text;
  const matched = active.find((n) => normalizeName(n.text) === key);
  const period =
    active.find((n) => n.usage === "period" && n.lang === "en") ??
    active.find((n) => n.usage === "period" && n.preferred);
  return {
    ...place,
    historicalName:
      period?.text ??
      place.historicalName ??
      (matched?.usage === "period" ? matched.text : undefined) ??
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

  async listPolities(requestedYear: number, region?: BBox, query?: string): Promise<PolityQueryResult> {
    if (region && region[0] > region[2]) {
      const [w, s, e, n] = region;
      const left = await this.listPolities(requestedYear, [w, s, 180, n]);
      const right = await this.listPolities(requestedYear, [-180, s, e, n]);
      const names = new Set([...left.polities, ...right.polities].map(p => p.name));
      return this.polityResult(left, [...names].sort(), query);
    }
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
    return this.polityResult({ requestedYear, resolvedYear, snapped: requestedYear !== resolvedYear, source }, index.names, query);
  }

  private polityResult(info: Omit<PolityQueryResult, "polities">, names: string[], query?: string) {
    const { source, resolvedYear } = info;
    const selected = query === undefined ? names : resolvePolity(this.data, names, query, resolvedYear);
    return {
      ...info,
      ...(query !== undefined && selected.length !== 1 ?
        { missingReason: selected.length ? "Ambiguous polity name" : "missing" } : {}),
      polities: selected.map((name) => ({
        ...(aliasesFor(this.data, name, resolvedYear).length ? { aliases: [...aliasesFor(this.data, name, resolvedYear)] } : {}),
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
      const canonical = [p.name, p.historicalName, ...Object.values(p.localizedNames ?? {})].some(matches);
      const linked = p.classicalSites?.find(site => matches(site.id));
      if (linked && year !== undefined &&
          (year < (linked.fromYear ?? -Infinity) || year > (linked.toYear ?? Infinity))) continue;
      const siteActive = year !== undefined && p.classicalSites?.some(site =>
        (site.fromYear ?? -Infinity) <= year && year <= (site.toYear ?? Infinity));
      // Past period names remain identity evidence even outside their display
      // window. Only atYear selects a label for the requested date.
      const named = entries.some(n => n.usage === "period" ||
        (year !== undefined && activeName(n, year)));
      // Preserve competing canonical homonyms. A dated site link disambiguates
      // modern cities when only one has evidence in the requested period.
      const classical = year !== undefined && entries.some(n =>
        (n.lang === "la" || n.lang === "grc") && activeName(n, year));
      const score =
        matches(p.id) || linked
          ? 5
          : (canonical && siteActive) || classical
            ? 4
            : canonical || named
              ? 3
              : entries.some(n => n.preferred) ? 2 : 1;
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
