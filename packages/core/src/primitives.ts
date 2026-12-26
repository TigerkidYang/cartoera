import type { LonLat, MapArrow, MapPin, ApproximateZone } from "./spec.js";
import type { CartoEraTheme } from "./themes.js";
import { ARROWS, type CartoEraRegistry } from "./registry.js";
import { escapeXml as xml } from "./xml.js";
export function marker(pin: MapPin, r: CartoEraRegistry, t: CartoEraTheme) {
  const kind =
    pin.style?.symbol ??
    pin.kind ??
    (pin.role === "landmark" ? "city" : pin.role) ??
    "city";
  const def = r.require("pin", kind),
    tier = pin.tier ?? def.tier;
  const size = pin.style?.size ?? [0, 12, 9, 6][tier] * t.tokens.scale.pin;
  const color = xml(pin.style?.fill ?? pin.color ?? t.tokens.pin);
  return {
    tier,
    size,
    svg: `<g data-symbol="${kind}" transform="scale(${size / 20})"><circle r="11" fill="${t.colors.paper}"/><path d="${def.path}" fill-rule="evenodd" fill="${def.solid ? color : "none"}" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${def.solid ? 0.55 : t.tokens.stroke.pin}"/></g>`,
  };
}
export function zoneSvg(
  z: ApproximateZone,
  id: string,
  points: LonLat[],
  r: CartoEraRegistry,
  t: CartoEraTheme,
) {
  const style = typeof z.style === "object" ? z.style : {},
    kind = z.kind ?? "occupied";
  const p = r.require("pattern", style.pattern ?? kind),
    c = xml(style.color ?? z.color ?? t.tokens.zone);
  const n = p.pitch * t.tokens.scale.pattern;
  if (kind === "region-label") return "";
  const body =
    p.motif === "dot"
      ? `<circle cx="${n / 2}" cy="${n / 2}" r="${p.width}" fill="${c}"/>`
      : `<path d="M0 0V${n}M${n} 0V${n}${p.motif === "cross" ? "M0 0H" + n + "M0 " + n + "H" + n : ""}" stroke="${c}" stroke-width="${p.width}"/>`;
  return `<defs><pattern id="${id}" width="${n}" height="${n}" patternUnits="userSpaceOnUse" patternTransform="rotate(${p.angle})">${body}</pattern></defs><polygon data-zone="${kind}" points="${points.join(" ")}" fill="${z.style === "dashed" ? "none" : "url(#" + id + ")"}" fill-opacity="${style.opacity ?? 0.68}" stroke="${c}" stroke-width="2" stroke-dasharray="${p.dash.join(" ")}"/>`;
}
const dist = (a: LonLat, b: LonLat) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a: LonLat, b: LonLat, f: number): LonLat => [
  a[0] + (b[0] - a[0]) * f,
  a[1] + (b[1] - a[1]) * f,
];
export function routeSvg(
  a: MapArrow,
  points: LonLat[],
  radius: (pt: LonLat) => number,
  r: CartoEraRegistry,
  t: CartoEraTheme,
  geodesic = false,
  terminal = true,
) {
  const style = typeof a.style === "object" ? a.style : {},
    kind = a.kind ?? "campaign";
  const def = r.require("arrow", style.preset ?? kind);
  const s = { ...def, ...style },
    width = style.width ?? def.width * t.tokens.scale.arrow;
  const color =
    style.color ??
    a.color ??
    t.tokens.routes[Math.max(0, Object.keys(ARROWS).indexOf(kind))];
  const c = xml(color),
    bend = geodesic ? 0 : a.curvature ?? s.curvature;
  // Flatten each quadratic before measuring length so gaps work across short legs.
  const path = [points[0]],
    lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i],
      m = mix(p, q, 0.5);
    m[0] -= (q[1] - p[1]) * bend;
    m[1] += (q[0] - p[0]) * bend;
    const n = Math.min(2048, Math.ceil(dist(p, q) / 3));
    for (let j = 1; j <= n; j++) {
      const f = j / n,
        u = mix(mix(p, m, f), mix(m, q, f), f);
      lengths.push(lengths.at(-1)! + dist(path.at(-1)!, u));
      path.push(u);
    }
  }
  const start = radius(path[0]) + s.gap,
    end = lengths.at(-1)! - radius(path.at(-1)!) - s.gap;
  if (end - start < width * 1.5)
    return {
      issue: lengths.at(-1)! ? "route-too-short" : "route-zero-length",
    } as const;
  function at(d: number) {
    let lo = 0,
      hi = lengths.length - 1;
    while (hi - lo > 1) {
      const k = (lo + hi) >> 1;
      if (lengths[k] < d) lo = k;
      else hi = k;
    }
    return mix(
      path[lo],
      path[hi],
      (d - lengths[lo]) / (lengths[hi] - lengths[lo]),
    );
  }
  const head = !terminal ? "none" : kind === "blocked" ? "bar" : s.head;
  const len = Math.min(Math.max(9, 3 * width), (end - start) * 0.55);
  const stop = end - (["triangle", "broad"].includes(head) ? len * 0.75 : 0);
  const line = [
    at(start),
    ...path.filter((_, i) => lengths[i] > start && lengths[i] < stop),
    at(stop),
  ];
  const angle = (d: number) => {
    const p = at(d - 0.1),
      q = at(d);
    return (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
  };
  const d = "M" + line.join("L");
  let svg = `<g data-route="${kind}" stroke="${c}" fill="none" stroke-linejoin="round"><path d="${d}" stroke="${t.colors.paper}" stroke-width="${width + 3}" opacity=".7"/>`;
  if (s.decoration === "taper") {
    const side = (sign: number) =>
      line.map(([x, y], i) => {
        const q = line[i + 1] ?? line[i],
          p = line[i - 1] ?? line[i],
          v =
            (sign * width * (0.1 + (0.5 * i) / line.length)) /
            (dist(q, p) || 1);
        return [x - (q[1] - p[1]) * v, y + (q[0] - p[0]) * v];
      });
    svg += `<polygon points="${side(1).concat(side(-1).reverse()).join(" ")}" fill="${c}"/>`;
  } else
    svg += `<path d="${d}" stroke-width="${width}" stroke-dasharray="${a.style === "dashed" ? "6 4" : s.dash.join(" ") || "none"}"/>`;
  if (s.decoration === "ties")
    for (let j = start + 2; j < stop && j < start + 30000; j += 6)
      svg += `<path transform="translate(${at(j)}) rotate(${angle(j)})" d="M0 -4V4" stroke-width="1.6"/>`;
  const half = head === "broad" ? len * 0.75 : len * 0.52;
  const shape =
    head === "bar"
      ? "M0 -9V9"
      : `M-${len} -${half}L0 0L-${len} ${half}${head === "open" ? "" : "Z"}`;
  if (head !== "none")
    svg += `<path transform="translate(${at(end)}) rotate(${angle(end)})" d="${shape}" fill="${head === "open" || head === "bar" ? "none" : c}" stroke-width="${head === "bar" ? width : head === "open" ? 2 : 1}"/>`;
  const mid = start + s.labelAt * (end - start);
  return {
    svg: svg + "</g>",
    line,
    color,
    anchor: at(mid),
    angle: angle(Math.max(0.1, mid)),
    offset: s.labelOffset,
  };
}
