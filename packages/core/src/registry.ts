import { z } from "zod";
import { THEMES, type CartoEraTheme } from "./themes.js";
const unit = z.number().min(0).max(1),
  pos = z.number().positive();
export const reliefSchema = z.strictObject({
  enabled: z.boolean(),
  intensity: unit,
});
export const gridSchema = z.strictObject({
  enabled: z.boolean(),
  step: z.number().min(0.25).max(180),
});
const physical = z.strictObject({
  relief: reliefSchema,
  graticule: gridSchema,
  rivers: z.boolean(),
  lakes: z.boolean(),
  coastline: z.boolean(),
});
const base = (intensity: number, water = true, grid = false) => ({
  relief: { enabled: intensity > 0, intensity: intensity || 0.22 },
  graticule: { enabled: grid, step: 5 },
  rivers: water,
  lakes: water,
  coastline: true,
});
export const BASEMAPS = {
  "physical-atlas": base(0.22),
  "clean-minimal": base(0, false),
  "terrain-heavy": base(0.55),
  "monochrome-print": base(0.3, true, true),
};
const symbol = z.strictObject({
  tier: z.literal([1, 2, 3]),
  path: z
    .string()
    .max(3000)
    .regex(/^[Mm][MmZzHhVvLlCcSsQqTtAaEe0-9., +\-]+$/),
  solid: z.boolean(),
});
const pin = (tier: 1 | 2 | 3, path: string, solid = false) => ({
  tier,
  path,
  solid,
});
const circle = (r: number) =>
  "M-" +
  r +
  " 0a" +
  r +
  " " +
  r +
  " 0 1 0 " +
  2 * r +
  " 0a" +
  r +
  " " +
  r +
  " 0 1 0 -" +
  2 * r +
  " 0Z";
export const PINS = {
  capital: pin(1, circle(10) + circle(7) + circle(3), true),
  "major-city": pin(1, circle(8) + circle(5) + circle(4), true),
  city: pin(2, circle(7), true),
  town: pin(3, circle(8)),
  battle: pin(1, "M-7 -7L7 7M-7 7L7 -7"),
  treaty: pin(2, "M-7 -7H7V7H-7ZM-3 -3V3H3V-3Z", true),
  religious: pin(2, "M0 -9L7 0L0 9L-7 0Z"),
  port: pin(
    2,
    "M0 -4V9M-5 -2H5M-9 2Q-7 9 0 9Q7 9 9 2M-3 -7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  ),
  ruin: pin(3, "M-8 -2V-8H2M8 -2V8H-8V4"),
  pass: pin(2, "M-8 -8L-2 0L-8 8M8 -8L2 0L8 8"),
};
export const arrowSchema = z.strictObject({
  width: pos.max(50),
  dash: z.array(pos).max(16),
  head: z.enum(["triangle", "open", "broad", "bar", "none"]),
  curvature: z.number().min(-0.5).max(0.5),
  gap: z.number().nonnegative(),
  labelAt: unit,
  labelOffset: pos,
  decoration: z.enum(["none", "ties", "taper"]),
});
type Arrow = z.infer<typeof arrowSchema>;
const arrow = (
  width: number,
  dash: number[],
  head: Arrow["head"],
  curvature: number,
  gap: number,
  labelOffset: number,
  decoration: Arrow["decoration"] = "none",
) => ({
  width,
  dash,
  head,
  curvature,
  gap,
  labelOffset,
  labelAt: 0.5,
  decoration,
});
export const ARROWS = {
  campaign: arrow(3, [], "triangle", 0.12, 4, 6),
  retreat: arrow(2, [6, 4], "open", -0.12, 4, 5),
  migration: arrow(4, [], "broad", 0.18, 5, 7),
  trade: arrow(2, [2, 3], "open", 0.08, 3, 5),
  maritime: arrow(2, [8, 3, 2, 3], "open", 0.2, 4, 5),
  blocked: arrow(3, [], "bar", 0.05, 8, 6),
  expansion: arrow(6, [], "broad", 0.1, 6, 8, "taper"),
  rail: arrow(1.5, [], "none", 0, 3, 5, "ties"),
};
const pattern = z
  .strictObject({
    motif: z.enum(["cross", "dot", "stripe", "none"]),
    pitch: pos.min(2),
    width: pos,
    angle: z.number(),
    dash: z.array(pos).nonempty(),
  })
  .refine((v) => v.pitch > v.width);
export const ZONES = {
  disputed: {
    motif: "cross",
    pitch: 8,
    width: 1,
    angle: 45,
    dash: [6, 2, 1, 2],
  },
  sphere: { motif: "dot", pitch: 9, width: 1.6, angle: 0, dash: [10, 5] },
  occupied: { motif: "stripe", pitch: 6, width: 1.3, angle: 45, dash: [4, 3] },
  "region-label": { motif: "none", pitch: 8, width: 1, angle: 0, dash: [1] },
} satisfies Record<string, z.infer<typeof pattern>>;
export const cornerSchema = z.enum([
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
]);
const assetId = z.string().regex(/^[-\w]+(?:\/[-\w]+)?$/);
const overlay = z.strictObject({
  visible: z.boolean(),
  placement: cornerSchema,
});
const title = overlay.extend({
  placement: z.enum([...cornerSchema.options, "outside-top", "outside-bottom"]),
  style: assetId,
});
const legend = overlay.extend({
  placement: z.enum([
    ...cornerSchema.options,
    "outside-bottom",
    "outside-right",
  ]),
  style: assetId,
  orientation: z.enum(["vertical", "horizontal"]),
});
const attribution = overlay.extend({
  placement: z.enum([...cornerSchema.options, "outside-bottom"]),
});
export const chromeSchema = z.strictObject({
  title,
  legend,
  scaleBar: overlay,
  attribution,
  border: z.number().min(0).max(10),
});
const titleStyle = z.strictObject({
  opacity: unit,
  radius: z.number().nonnegative(),
  stroke: z.number().nonnegative(),
  fontSize: pos.max(48),
  weight: z.int().min(100).max(900),
});
const legendStyle = titleStyle.omit({ weight: true });
const floating = { opacity: 0.85, radius: 5, stroke: 0 };
const plain = { opacity: 0, radius: 0, stroke: 0 };
const academic = { opacity: 1, radius: 0, stroke: 0.8 };
export const TITLE_STYLES = {
  "floating-pill": { ...floating, fontSize: 21, weight: 700 },
  "minimal-text": { ...plain, fontSize: 19, weight: 600 },
  "academic-cartouche": { ...academic, fontSize: 18, weight: 600 },
  "caption-below": { ...plain, fontSize: 16, weight: 500 },
};
export const LEGEND_STYLES = {
  "floating-card": { ...floating, fontSize: 14 },
  "compact-inline": { ...plain, fontSize: 13 },
  "academic-box": { ...academic, fontSize: 13 },
  borderless: { ...plain, fontSize: 14 },
};
const full = {
  title: { visible: true, placement: "top-left", style: "floating-pill" },
  legend: {
    visible: true,
    placement: "bottom-left",
    style: "floating-card",
    orientation: "vertical",
  },
  scaleBar: { visible: true, placement: "bottom-right" },
  attribution: { visible: true, placement: "bottom-right" },
  border: 0,
} as const;
export const CHROME_PRESETS = {
  "full-bleed": full,
  bare: {
    ...full,
    title: { ...full.title, visible: false },
    legend: { ...full.legend, visible: false },
    scaleBar: { ...full.scaleBar, visible: false },
    attribution: { ...full.attribution, visible: false },
  },
  "academic-journal": {
    border: 0.8,
    title: {
      ...full.title,
      placement: "bottom-right",
      style: "academic-cartouche",
    },
    legend: {
      ...full.legend,
      placement: "bottom-right",
      style: "academic-box",
    },
    scaleBar: { ...full.scaleBar, placement: "bottom-left" },
    attribution: { ...full.attribution, placement: "outside-bottom" },
  },
  "editorial-plate": {
    ...full,
    title: {
      ...full.title,
      placement: "outside-bottom",
      style: "caption-below",
    },
    legend: {
      ...full.legend,
      placement: "outside-bottom",
      style: "compact-inline",
      orientation: "horizontal",
    },
    attribution: { ...full.attribution, placement: "outside-bottom" },
  },
} satisfies Record<string, z.infer<typeof chromeSchema>>;
const schemas = {
  basemap: physical,
  pin: symbol,
  arrow: arrowSchema,
  pattern,
  chrome: chromeSchema,
  titleStyle,
  legendStyle,
};
type Assets = { theme: CartoEraTheme } & {
  [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]>;
};
type Kind = keyof Assets;
type Entry<K extends Kind> = {
  type: K;
  id: string;
  version: string;
  api: 1;
  value: Assets[K];
};
function freeze<T>(v: T): T {
  if (v && typeof v === "object") {
    Object.values(v).forEach(freeze);
    Object.freeze(v);
  }
  return v;
}
export class CartoEraRegistry {
  private items = new Map<string, Entry<Kind>>();
  private locked = false;
  register<K extends Kind>(entry: Entry<K>) {
    const { type, id, api, version } = entry,
      key = type + ":" + id;
    if (
      this.locked ||
      this.items.has(key) ||
      api !== 1 ||
      !version ||
      !/^[-\w]+(?:\/[-\w]+)?$/.test(id)
    )
      throw Error("Invalid or duplicate asset " + key);
    const copy = JSON.parse(JSON.stringify(entry)) as Entry<K>;
    if (type !== "theme")
      schemas[type as keyof typeof schemas].parse(copy.value);
    else {
      const t = copy.value as CartoEraTheme;
      const hex = z.string().regex(/^#[a-f0-9]{6}$/i);
      const base = THEMES["editorial-atlas"];
      for (const key of Object.keys(
        base.colors,
      ) as (keyof CartoEraTheme["colors"])[]) {
        if (key === "accentPalette")
          z.array(hex).nonempty().parse(t.colors[key]);
        else hex.parse(t.colors[key]);
      }
      for (const key of Object.keys(
        base.typography,
      ) as (keyof CartoEraTheme["typography"])[])
        z.string().min(1).parse(t.typography[key]);
      const { tokens } = t;
      hex.parse(tokens.zone);
      hex.parse(tokens.pin);
      z.array(hex).length(8).parse(tokens.routes);
      for (const name of [
        "type",
        "scale",
        "space",
        "halo",
        "stroke",
        "relief",
        "roleStart",
      ] as const) {
        const values: Record<string, number> = tokens[name];
        for (const key of Object.keys(base.tokens[name])) {
          const rule =
            name === "roleStart"
              ? z.int().nonnegative()
              : name === "space" || key === "gain"
                ? z.number().nonnegative()
                : key === "opacity"
                  ? unit
                  : pos;
          rule.parse(values[key]);
        }
      }
    }
    this.items.set(key, freeze(copy));
  }
  get<K extends Kind>(type: K, id: string) {
    return this.items.get(type + ":" + id) as Entry<K> | undefined;
  }
  require<K extends Kind>(type: K, id: string) {
    const item = this.get(type, id);
    if (!item) throw Error("Unknown " + type + " " + id);
    return item.value;
  }
  list(): ReturnType<typeof listCapabilities>;
  list<K extends Kind>(type: K): Entry<K>[];
  list<K extends Kind>(type?: K) {
    if (type === undefined) return listCapabilities(this);
    return [...this.items.values()].filter(
      (e) => e.type === type,
    ) as Entry<K>[];
  }
  freeze() {
    const out = new CartoEraRegistry();
    out.items = new Map(this.items);
    out.locked = true;
    return out;
  }
}
export function createRegistry() {
  const r = new CartoEraRegistry();
  const add = <K extends Kind>(type: K, values: Record<string, Assets[K]>) => {
    for (const [id, value] of Object.entries(values))
      r.register({ type, id, value, api: 1, version: "0.2.0" });
  };
  add("theme", THEMES);
  add("basemap", BASEMAPS);
  add("pin", PINS);
  add("arrow", ARROWS);
  add("pattern", ZONES);
  add("chrome", CHROME_PRESETS);
  add("titleStyle", TITLE_STYLES);
  add("legendStyle", LEGEND_STYLES);
  return r;
}
export const defaultRegistry = createRegistry().freeze();
export function listCapabilities(r = defaultRegistry) {
  const ids = (type: Kind) => r.list(type).map((e) => e.id);
  return {
    themes: ids("theme"),
    basemaps: ids("basemap"),
    pins: ids("pin"),
    arrows: ids("arrow"),
    zones: ids("pattern"),
    chromePresets: ids("chrome"),
    titleStyles: ids("titleStyle"),
    legendStyles: ids("legendStyle"),
  };
}

export const listPresets = listCapabilities;
