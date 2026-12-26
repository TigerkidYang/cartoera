import { z } from "zod";
import {
  arrowSchema,
  chromeSchema,
  cornerSchema,
  defaultRegistry,
  reliefSchema,
  gridSchema,
} from "./registry.js";
export type CornerPlacement = z.infer<typeof cornerSchema>;
export type TitleLayoutSpec = Partial<z.infer<typeof chromeSchema.shape.title>>;
export type LegendLayoutSpec = Partial<
  z.infer<typeof chromeSchema.shape.legend>
>;
export type ThemeId =
  "editorial-atlas" | "editorial-brief" | "dark-presentation";
export type LonLat = [number, number];
export type BBox = [number, number, number, number];
const id = z
    .string()
    .min(1)
    .refine((v) => v.trim() === v),
  str = z.string(),
  color = str.regex(/^#[0-9a-f]{6}$/i);
const year = z.int().refine((y) => y !== 0),
  lon = z.number().min(-180).max(180),
  lat = z.number().min(-90).max(90);
const point = z.tuple([lon, lat]),
  size = z.number().positive().max(200),
  unit = z.number().min(0).max(1);
const lang = z.enum(["zh-Hans", "zh-Hant", "en"]);
const label = z.union([str, z.partialRecord(lang, str)]);
const feature = {
  id: id.optional(),
  when: z.array(year).optional(),
  label: label.optional(),
  color: color.optional(),
};
const endpoint = z.union([
  id,
  point,
  z.strictObject({ pin: id }),
  z.strictObject({ name: id }),
  z.strictObject({ place: id }),
]);
const pin = z
  .strictObject({
    ...feature,
    name: id.optional(),
    place: id.optional(),
    coords: point.optional(),
    role: id.optional(),
    kind: id.optional(),
    tier: z.literal([1, 2, 3]).optional(),
    style: z
      .strictObject({
        symbol: id,
        size,
        fill: color,
        offset: z.tuple([z.number(), z.number()]),
      })
      .partial()
      .optional(),
  })
  .refine(
    (p) => (p.coords ? !p.place : !!(p.place || p.name)),
    "Provide coordinates or place",
  );
const arrow = z.strictObject({
  ...feature,
  from: endpoint,
  to: endpoint,
  waypoints: z.array(endpoint).optional(),
  kind: id.optional(),
  curvature: z.number().min(-2).max(2).optional(),
  style: z
    .union([
      z.enum(["dashed", "solid"]),
      arrowSchema.extend({ preset: id, color }).partial(),
    ])
    .optional(),
});
const zone = z
  .strictObject({
    ...feature,
    kind: id.optional(),
    polygon: z.array(point).min(3).optional(),
    axis: z.array(point).min(2).optional(),
    style: z
      .union([
        z.enum(["hatched", "dashed"]),
        z.strictObject({ pattern: id, color, opacity: unit, size }).partial(),
      ])
      .optional(),
  })
  .refine(
    (v) =>
      v.kind === "region-label"
        ? !!(v.label && (v.axis || v.polygon))
        : !!v.polygon,
    "Missing polygon or label axis",
  );
const highlight = z.strictObject({
  ...feature,
  polity: z.string().trim().min(1),
  year: year.optional(),
  role: z
    .enum(["primary", "secondary", "ally", "rival", "vassal", "context"])
    .optional(),
  emphasis: z.enum(["primary", "secondary"]).optional(),
  paletteSlot: z.int().nonnegative().optional(),
  style: z
    .strictObject({ fill: color, opacity: unit, borderWidth: size })
    .partial()
    .optional(),
});
const bool = z.boolean();
const schema = z
  .strictObject({
    specVersion: z.literal("0.2"),
    title: str,
    subtitle: str,
    note: str,
    panelTitles: z.array(str),
    year,
    years: z.array(year).min(1).max(36),
    theme: id,
    timePolicy: z.enum(["snap", "strict"]),
    locale: z.union([lang, z.literal("bilingual")]),
    languages: z.tuple([lang, lang]),
    compass: bool,
    size: z.strictObject({
      width: z.int().positive().max(8192),
      height: z.int().positive().max(8192),
    }),
    basemap: z
      .strictObject({
        preset: id,
        relief: z.union([bool, reliefSchema.partial()]),
        rivers: bool,
        lakes: bool,
        coastline: bool,
        graticule: z.union([bool, gridSchema.partial()]),
      })
      .partial(),
    layout: z
      .strictObject({
        mode: z.enum(["single", "comparison"]),
        columns: z.int().positive(),
        chrome: id,
        title: z.union([bool, chromeSchema.shape.title.partial()]),
        attribution: z.union([bool, chromeSchema.shape.attribution.partial()]),
        legend: z.union([
          bool,
          chromeSchema.shape.legend.partial(),
          z.enum(["auto", "outside", "off"]),
        ]),
        scaleBar: z.union([bool, chromeSchema.shape.scaleBar.partial()]),
        northArrow: bool,
        compass: bool,
        yearBadge: bool,
        notes: z.array(str),
      })
      .partial(),
    layers: z
      .strictObject({
        terrain: bool,
        graticule: z.union([unit, z.literal(false)]),
        rivers: bool,
        highlight: z.array(highlight),
        pins: z.array(pin),
        arrows: z.array(arrow),
        zones: z.array(zone),
      })
      .partial(),
  })
  .partial()
  .extend({
    region: z
      .strictObject({
        bbox: z
          .tuple([lon, lat, lon, lat])
          .refine(([a, b, c, d]) => a !== c && a - c !== 360 && b < d),
        fit: z.array(z.string().trim().min(1)).min(1),
        padding: z.union([
          unit.lt(0.5),
          str.regex(/^\d+(\.\d+)?%$/).refine((s) => parseFloat(s) < 50),
        ]),
      })
      .partial()
      .refine((r) => !!r.bbox !== !!r.fit),
  });
export type CartoEraSpec = z.infer<typeof schema>;
export type SpecV2 = CartoEraSpec & { specVersion: "0.2" };
export type RegionSpec = CartoEraSpec["region"];
export type LayersSpec = NonNullable<CartoEraSpec["layers"]>;
export type MapPin = z.infer<typeof pin>;
export type MapArrow = z.infer<typeof arrow>;
export type ApproximateZone = z.infer<typeof zone>;
export type HighlightPolity = z.infer<typeof highlight>;
export type PinRole = string;
export interface ValidationIssue {
  path: string;
  message: string;
}
export function validateSpec(input: unknown, r = defaultRegistry) {
  const result = schema.safeParse(input);
  if (!result.success)
    return {
      valid: false,
      issues: result.error.issues.map((i) => ({
        path: "/" + i.path.join("/"),
        message: i.message,
      })),
    };
  const s = result.data,
    l = s.layers,
    issues: ValidationIssue[] = [];
  const issue = (path: string, message: string) =>
    issues.push({ path, message });
  if (s.layout?.mode === "single" && (s.years?.length ?? 0) > 1)
    issue("/layout/mode", "Multiple years require comparison mode");
  if (
    (s.year !== undefined) === !!s.years ||
    new Set(s.years).size !== (s.years?.length ?? 0)
  )
    issue("/year", "Expected one year or distinct years");
  if (
    s.languages &&
    (s.locale !== "bilingual" || s.languages[0] === s.languages[1])
  )
    issue("/languages", "Expected two different languages in bilingual mode");
  const check = (
    type: Parameters<typeof r.get>[0],
    name: string | undefined,
    path: string,
  ) => {
    if (name && !r.get(type, name)) issue(path, "Unknown " + type + " " + name);
  };
  const layout = s.layout;
  check("chrome", layout?.chrome, "/layout/chrome");
  const preset = r.get("chrome", layout?.chrome ?? "full-bleed")?.value;
  for (const key of ["title", "legend"] as const) {
    const option = layout?.[key];
    const style = typeof option === "object" ? option.style : undefined;
    check(
      key === "title" ? "titleStyle" : "legendStyle",
      style ?? preset?.[key].style,
      "/layout/" + key + "/style",
    );
  }
  check("theme", s.theme, "/theme");
  check("basemap", s.basemap?.preset, "/basemap/preset");
  const ids = new Set<string>();
  l?.pins?.forEach((p, i) => {
    if (p.id && ids.has(p.id)) issue("/layers/pins/" + i, "Duplicate pin ID");
    if (p.id) ids.add(p.id);
    check(
      "pin",
      p.kind ?? (p.role === "landmark" ? undefined : p.role),
      "/layers/pins/" + i + "/kind",
    );
    check("pin", p.style?.symbol, "/layers/pins/" + i + "/style/symbol");
  });
  l?.arrows?.forEach((a, i) => {
    if (s.specVersion && Math.abs(a.curvature ?? 0) > 0.5)
      issue(
        "/layers/arrows/" + i + "/curvature",
        "Expected curvature in [-0.5,0.5]",
      );
    check("arrow", a.kind, "/layers/arrows/" + i + "/kind");
    if (typeof a.style === "object")
      check("arrow", a.style.preset, "/layers/arrows/" + i + "/style/preset");
  });
  l?.zones?.forEach((a, i) => {
    check("pattern", a.kind, "/layers/zones/" + i + "/kind");
    if (typeof a.style === "object")
      check(
        "pattern",
        a.style.pattern,
        "/layers/zones/" + i + "/style/pattern",
      );
  });
  const count =
    r.get("theme", s.theme ?? "editorial-atlas")?.value.colors.accentPalette
      .length ?? 0;
  l?.highlight?.forEach((a, i) => {
    if ((a.paletteSlot ?? 0) >= count)
      issue(
        "/layers/highlight/" + i + "/paletteSlot",
        "Palette slot out of range",
      );
  });
  return { valid: !issues.length, issues };
}
