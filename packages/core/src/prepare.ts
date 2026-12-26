import { validateSpec, type CartoEraSpec } from "./spec.js";
import {
  type HistoricalDataProvider,
  type PlaceRecord,
  nearestYear,
} from "./data.js";
import type { MapDataset } from "./atlas.js";
import { defaultRegistry } from "./registry.js";
import { renderAtlas } from "./atlas.js";
export interface MapProvider extends HistoricalDataProvider {
  loadDataset(): Promise<MapDataset>;
}
import { panelLayers } from "./labels.js";
export { displayName } from "./labels.js";
export async function prepareMap(
  spec: CartoEraSpec,
  provider: MapProvider | MapDataset,
  registry = defaultRegistry,
) {
  const snapshot = registry.freeze();
  const result = validateSpec(spec, snapshot);
  if (!result.valid) throw Error(JSON.stringify(result.issues));
  const data =
    "loadDataset" in provider ? await provider.loadDataset() : provider;
  const panels = [];
  for (const year of spec.years ?? [spec.year!]) {
    const resolved = nearestYear(data, year);
    if (spec.timePolicy === "strict" && year !== resolved)
      throw Error("No exact borders for " + year);
    const lookup = new Map<string, PlaceRecord | undefined>();
    if ("resolvePlace" in provider) {
      const keys = new Set<string>();
      for (const p of spec.layers?.pins ?? [])
        if (!p.coords) keys.add(p.place ?? p.name!);
      for (const a of spec.layers?.arrows ?? [])
        for (const v of [a.from, ...(a.waypoints ?? []), a.to]) {
          if (typeof v === "string") keys.add(v);
          else if (!Array.isArray(v) && !("pin" in v))
            keys.add("name" in v ? v.name : v.place);
        }
      for (const key of keys) {
        const hit = await provider.resolvePlace(key, year);
        lookup.set(key, hit.found ? hit.place : undefined);
      }
    }
    panels.push(panelLayers(spec, year, data, lookup));
  }
  return { spec, data, registry: snapshot, panels };
}
export async function renderMap(...args: Parameters<typeof prepareMap>) {
  const plan = await prepareMap(...args);
  return renderAtlas(plan.spec, plan.data, plan.registry, plan.panels);
}
