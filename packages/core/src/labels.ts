import {
  type CartoEraSpec,
  type MapPin,
  type LonLat,
  type LayersSpec,
} from "./spec.js";
import { type NameEntry, type PlaceRecord, activeName, nearestYear, polityFeatures } from "./data.js";
import type { MapDataset } from "./atlas.js";
// Search progressively wider callout rings only on crowded panels.
export const denseOffsets = Array.from({ length: 34 }, (_, i) => 10 + 9 * i);

export function displayName(
  spec: CartoEraSpec,
  year: number,
  label: MapPin["label"],
  original: string,
  names: NameEntry[] = [],
  modern: Record<string, string> = {},
) {
  if (typeof label === "string") return label;
  const langs =
    spec.locale === "bilingual"
      ? (spec.languages ?? (["zh-Hans", "en"] as const))
      : ([spec.locale ?? "en"] as const);
  const active = (n: NameEntry) => activeName(n, year);
  const sorted = names
    .slice()
    .sort(
      (a, b) =>
        Number(!!b.preferred) - Number(!!a.preferred) ||
        (a.text < b.text ? -1 : 1),
    );
  const rows = langs.map((lang) => {
    const match = sorted.filter((n) => n.lang === lang && n.text.trim());
    const period = match.find((n) => n.usage === "period" && active(n));
    const current =
      match.find((n) => n.usage === "modern")?.text ?? modern[lang];
    return (
      label?.[lang] ??
      period?.text ??
      (current
        ? (lang === "en"
            ? "modern: "
            : lang === "zh-Hant"
              ? "今稱 "
              : "今称 ") + current
        : (sorted.find((n) => n.usage === "original" && active(n))?.text ??
          original))
    );
  });
  return [...new Set(rows.filter(Boolean))].join("\n");
}
export function panelLayers(
  spec: CartoEraSpec,
  year: number,
  data: MapDataset,
  lookup: Map<string, PlaceRecord | undefined> = new Map(),
) {
  const l = spec.layers ?? {},
    active = (p: { when?: number[] }) => !p.when || p.when.includes(year);
  // Resolve all literal keys together instead of scanning the gazetteer per pin.
  const pending = new Set<string>();
  for (const pin of l.pins ?? [])
    if (active(pin) && !pin.coords) pending.add(pin.place ?? pin.name ?? pin.id ?? "");
  for (const arrow of l.arrows ?? [])
    if (active(arrow))
      for (const v of [arrow.from, ...(arrow.waypoints ?? []), arrow.to])
        if (typeof v === "string") pending.add(v);
        else if (!Array.isArray(v) && !("pin" in v))
          pending.add("name" in v ? v.name : v.place);
  for (const key of lookup.keys()) pending.delete(key);
  const hits = new Map<string, PlaceRecord | undefined>();
  if (pending.size)
    for (const p of data.places ?? []) {
      if ((p.fromYear ?? -Infinity) > year || (p.toYear ?? Infinity) < year) continue;
      const remember = (key: string) => {
        if (pending.has(key)) hits.set(key, hits.has(key) ? undefined : p);
      };
      remember(p.name);
      if (p.id !== undefined && p.id !== p.name) remember(p.id);
      if (p.historicalName !== undefined && p.historicalName !== p.name &&
          p.historicalName !== p.id) remember(p.historicalName);
    }
  function place(key: string) {
    if (lookup.has(key)) return lookup.get(key);
    return hits.get(key);
  }
  const pins = (l.pins ?? []).filter(active).map((p) => {
    const key = p.place ?? p.name ?? p.id ?? "",
      record = p.coords ? undefined : place(key);
    return {
      ...p,
      name: key,
      coords: p.coords ?? record?.coords,
      label: displayName(
        spec,
        year,
        p.label,
        record?.historicalName ?? record?.name ?? p.name ?? "",
        record?.names,
        record?.localizedNames ??
          (record?.source?.includes("(modern)") ? { en: record.name } : {}),
      ),
    };
  });
  const locate = (
    v: NonNullable<LayersSpec["arrows"]>[number]["from"],
  ): LonLat | undefined => {
    if (Array.isArray(v)) return v;
    if (typeof v === "object" && "pin" in v)
      return pins.find((p) => p.id === v.pin)?.coords;
    if (typeof v === "string") {
      const byId = pins.find((p) => p.id === v);
      if (byId) return byId.coords;
      const matches = pins.filter((p) => p.name === v);
      if (matches.length)
        return matches.length === 1 ? matches[0].coords : undefined;
    }
    return place(typeof v === "string" ? v : "name" in v ? v.name : v.place)
      ?.coords;
  };
  const resolved = nearestYear(data, year);
  const highlight = (l.highlight ?? [])
    .filter(active)
    .filter((a) => a.year === undefined || a.year === year)
    .map((a) => {
      const match = polityFeatures(data, resolved, a.polity);
      const props = match.features[0]?.properties;
      return {
        ...a,
        match,
        label: displayName(
          spec,
          year,
          a.label,
          props?.Name ?? a.polity,
          props?.names,
          props?.localizedNames,
        ),
      };
    });
  const arrows = (l.arrows ?? [])
    .filter(active)
    .map((a) => ({
      ...a,
      label: displayName(spec, year, a.label, ""),
      points: [a.from, ...(a.waypoints ?? []), a.to].map(locate),
    }));
  const zones = (l.zones ?? [])
    .filter(active)
    .map((z) => ({
      ...z,
      label: displayName(spec, year, z.label, ""),
      polygon: z.axis ?? z.polygon!,
    }));
  return { pins, highlight, arrows, zones };
}
