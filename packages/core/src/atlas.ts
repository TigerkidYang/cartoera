import { planChrome, measure, rect } from "./chrome.js";
import { geoGraticule, geoPath } from "d3-geo";
import type { Feature } from "geojson";
import { worldBounds, worldRoute, projectedPaths, fitMap, Grid, pole, relief } from "./geography.js";
import { polityFeatures, nearestYear, borderSource, physicalSource } from "./data.js";
import type { BBox, CartoEraSpec, LonLat } from "./spec.js";
import { defaultRegistry } from "./registry.js";
import { denseOffsets, panelLayers } from "./labels.js";
import { marker, zoneSvg, routeSvg } from "./primitives.js";
import { escapeXml as xml } from "./xml.js";
import type { RenderResult } from "./render.js";

export interface MapDataset {
  polityAliasSource?: string;
  polityAliasesByYear?: Record<number, Record<string, string[]>>;
  polityAliases?: Record<string, string[]>;
  source?: string;
  basemapSource?: string;
  land: Feature[];
  bbox?: import("./spec.js").BBox;
  shade?: { origin: LonLat; png: string };
  places?: import("./data.js").PlaceRecord[];
  events?: import("./data.js").EventRecord[];
  rivers?: Feature[];
  lakes?: Feature[];
  polities: Record<number, Feature[]>;
}
export function renderAtlas(
  spec: CartoEraSpec,
  data: MapDataset,
  registry = defaultRegistry,
  panels?: ReturnType<typeof panelLayers>[],
): RenderResult {
  const theme = registry.require("theme", spec.theme ?? "editorial-atlas"),
    { colors, tokens } = theme,
    ink = colors.textPrimary,
    paper = colors.paper,
    red = tokens.zone;
  const L = spec.layers ?? {},
    b = spec.basemap ?? {},
    base = registry.require("basemap", b.preset ?? "physical-atlas");
  const reliefConfig =
    typeof b.relief === "object"
      ? { ...base.relief, ...b.relief }
      : {
          ...base.relief,
          enabled: b.relief ?? L.terrain ?? base.relief.enabled,
        };
  const gridConfig =
    typeof b.graticule === "object"
      ? { ...base.graticule, ...b.graticule }
      : {
          ...base.graticule,
          enabled:
            b.graticule ??
            (L.graticule !== undefined
              ? !!L.graticule
              : base.graticule.enabled),
        };
  const rivers = b.rivers ?? L.rivers ?? L.terrain ?? base.rivers,
    lakes = b.lakes ?? base.lakes,
    coast = b.coastline ?? base.coastline;
  // Leave room for ascenders, descenders and the halo on both baselines.
  const leading = (size: number) => 1.4 * size;
  const textRadius = (size: number, count: number) =>
    (size + (count - 1) * leading(size)) / 2 + 5;
  const text = (
    x: number,
    y: number,
    s: string,
    size = 16,
    c = ink,
    weight = 400,
    anchor = "start",
    halo = false,
  ) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${xml(c)}" text-anchor="${anchor}" ${halo ? `stroke="${paper}" stroke-opacity="${tokens.halo.opacity}" stroke-width="${tokens.halo.width}" stroke-linejoin="round" paint-order="stroke"` : ""}>${s
      .split("\n")
      .map((row, j) =>
        j
          ? `<tspan x="${x}" dy="${leading(size)}" font-size="${size * tokens.scale.secondaryText}">${xml(row)}</tspan>`
          : xml(row),
      )
      .join("")}</text>`;
  const width = spec.size?.width ?? 1200,
    height = spec.size?.height ?? 800;
  const years = spec.years ?? [spec.year!],
    multi = years.length > 1;
  const warnings: RenderResult["diagnostics"]["warningDetails"] = [];
  const resolved = years.map((year) => {
    const actual = nearestYear(data, year);
    if (year !== actual && spec.timePolicy === "strict")
      throw Error("No exact borders for " + year);
    if (year !== actual)
      warnings.push({
        code: "time-snap",
        year,
        message: "Borders: " + year + " → " + actual,
      });
    return actual;
  });
  const columns = Math.min(
    years.length,
    spec.layout?.columns ?? Math.ceil(Math.sqrt(years.length)),
  );
  const rows = Math.ceil(years.length / columns);
  const gap = 2;
  const cw = (width - gap * (columns - 1)) / columns;
  const ch = (height - gap * (rows - 1)) / rows;
  const layout = spec.layout ?? {};
  const slots = new Map<string, number>(),
    used = new Set<number>();
  const all = L.highlight ?? [];
  for (const a of all)
    if (a.paletteSlot !== undefined) {
      slots.set(a.polity, a.paletteSlot);
      used.add(a.paletteSlot);
    }
  const role = (a: (typeof all)[number]) => a.role ?? a.emphasis ?? "primary";
  const rank = (a: (typeof all)[number]) =>
    Object.keys(tokens.roleStart).indexOf(role(a));
  for (const a of [...all].sort(
    (a, b) => rank(a) - rank(b) || (a.polity < b.polity ? -1 : 1),
  )) {
    if (slots.has(a.polity)) continue;
    const n = colors.accentPalette.length;
    let k = tokens.roleStart[role(a)] % n;
    for (let i = 0; i < n && used.has(k); i++) k = (k + 1) % n;
    slots.set(a.polity, k);
    used.add(k);
  }
  for (const [name, on, available] of [
    ["relief", reliefConfig.enabled && reliefConfig.intensity, data.shade],
    ["lakes", lakes, data.lakes],
    ["rivers", rivers, data.rivers],
  ] as const)
    if (on && !available && (spec.basemap || spec.specVersion))
      warnings.push({
        code: "layer-unavailable",
        path: "/basemap/" + name,
        message: name + " unavailable",
      });
  let bbox = spec.region.bbox;
  if (!bbox) {
    const names = spec.region.fit!;
    const features = names.flatMap((name) => {
      const matches = resolved.map(y => polityFeatures(data, y, name));
      const hits = matches.flatMap(m => m.features);
      const ambiguous = matches.flatMap(m => m.ambiguous);
      if (ambiguous.length)
        warnings.push({ code: "ambiguous-polity", message: [name, ...ambiguous].join(", ") });
      else if (!hits.length) warnings.push({ code: "missing-polity", message: name });
      return hits;
    });
    if (!features.length) throw Error("No matching region.fit features");
    const [[a, b], [c, d]] = geoPath().bounds({
      type: "FeatureCollection",
      features,
    });
    bbox = [a, b, c, d];
  }
  const content = years.map((year, i) => {
    const slice = data.polities[resolved[i]],
      {
        highlight: focus,
        pins,
        zones,
        arrows,
      } = panels?.[i] ?? panelLayers(spec, year, data);
    const groups = focus.map(a => a.match.features);
    const accent = (j: number) =>
      focus[j].style?.fill ??
      focus[j].color ??
      (role(focus[j]) === "context"
        ? colors.backgroundPolity
        : colors.accentPalette[slots.get(focus[j].polity)!]);
    const legend = focus.flatMap((a, j) =>
      groups[j].length ? [{ name: (a.label || a.polity).replaceAll("\n", " / "), j }] : [],
    );
    return { slice, focus, pins, zones, arrows, groups, accent, legend };
  });
  const world = bbox[2] - bbox[0] === 360;
  if (world) bbox = worldBounds(bbox,
    content.flatMap(panel => panel.pins.flatMap(p => p.coords ? [p.coords] : [])),
    content.flatMap(panel => [
      ...panel.arrows.flatMap(a => a.points.every(Boolean) ? [a.points as LonLat[]] : []),
      ...panel.zones.map(z => z.polygon),
    ]),
    content.flatMap(panel => panel.groups.flat()));
  const chrome = planChrome(spec, registry, cw, ch, content, resolved);
  const { w, h } = chrome;
  const pad = spec.region.padding ?? (spec.region.bbox ? 0.02 : 0.15);
  const margin =
    Math.min(w, h) * (typeof pad === "string" ? parseFloat(pad) / 100 : pad);
  const projection = fitMap(bbox, w, h, margin);
  if (
    data.bbox &&
    (spec.region.bbox ?? bbox).some((v, k) => (k < 2 ? v < data.bbox![k] : v > data.bbox![k]))
  )
    warnings.push({
      code: "low-coverage",
      message: "Requested extent exceeds pack bounds",
    });
  const raster =
    reliefConfig.enabled && reliefConfig.intensity && data.shade
      ? relief(data.shade, projection, w, h)
      : null;
  const projected = projectedPaths(bbox, w, h, margin, projection);
  const draw = (
    f: Feature,
    fill: string,
    stroke = "none",
    size = 0,
    opacity = 1,
    dash = "",
  ) =>
    `<path d="${projected.draw(f)}" fill="${xml(fill)}" stroke="${xml(stroke)}" stroke-width="${size}" opacity="${opacity}" stroke-dasharray="${dash || "none"}"/>`;
  const land = data.land.map(projected.draw).join("");
  const svg = [
    `<svg data-chrome="${chrome.id}" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Microsoft YaHei, SimHei, Noto Sans CJK SC, Segoe UI, Arial, Nirmala UI, ${xml(theme.typography.labelFont)}"><defs><clipPath id="frame">${rect(0, 0, w, h, "white")}</clipPath><clipPath id="land"><path d="${land}"/></clipPath>${raster ? `<image id="relief" width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${raster}"/>` : ""}</defs>`,
    rect(0, 0, width, height, paper),
  ];
  years.forEach((year, i) => {
    const { slice, focus, pins, zones, arrows, groups, accent } = content[i];
    const selected = new Set(groups.flat());
    svg.push(
      `<g transform="translate(${(i % columns) * (cw + gap)} ${Math.floor(i / columns) * (ch + gap) + chrome.top})"><g clip-path="url(#frame)">`,
      rect(0, 0, w, h, colors.ocean),
    );
    svg.push(`<path d="${land}" fill="${colors.land}"/>`);
    const warn = (code: (typeof warnings)[number]["code"], message: string) =>
      warnings.push({ code, year, message });
    const landArea = data.land.reduce((n, f) => n + projected.area(f), 0);
    if (
      !landArea ||
      slice.reduce((n, f) => n + projected.area(f), 0) < 0.5 * landArea
    )
      warn("low-coverage", "Border area below half of visible land");
    for (const f of slice)
      if (!selected.has(f))
        svg.push(draw(f, colors.backgroundPolity, "none", 0, 0.52));
    groups.forEach((g, j) => {
      const alternatives = focus[j].match.ambiguous;
      if (alternatives.length) warn("ambiguous-polity", [focus[j].polity, ...alternatives].join(", "));
      else if (!g.length) warn("missing-polity", focus[j].polity);
      for (const f of g)
        svg.push(
          draw(
            f,
            accent(j),
            "none",
            0,
            focus[j].style?.opacity ??
              (role(focus[j]) === "primary" ? 0.64 : 0.47),
          ),
        );
    });
    if (raster)
      svg.push(
        `<use xlink:href="#relief" clip-path="url(#land)" opacity="${Math.min(1, reliefConfig.intensity * tokens.relief.gain)}"/>`,
      );
    if (gridConfig.enabled) {
      const grid = L.graticule || 0.13,
        step = gridConfig.step;
      svg.push(
        `<path d="${geoPath(projection)(geoGraticule().step([step, step])())}" stroke="${ink}" stroke-width="${tokens.stroke.grid}" opacity="${grid}" fill="none"/>`,
      );
    }
    zones.forEach((z, k) =>
      svg.push(
        zoneSvg(
          z,
          "z" + i + "_" + k,
          z.polygon.map((p) => projection(p)!),
          registry,
          theme,
        ),
      ),
    );
    if (lakes)
      for (const f of data.lakes ?? [])
        svg.push(draw(f, colors.ocean, colors.river, 0.6));
    if (rivers)
      for (const f of data.rivers ?? [])
        svg.push(
          draw(
            f,
            "none",
            colors.river,
            tokens.stroke.river * (f.properties?.rank <= 3 ? 2 : 1.2),
            0.85,
          ),
        );
    if (coast)
      svg.push(
        `<path d="${land}" stroke="${colors.river}" stroke-width="${tokens.stroke.coast}" fill="none"/>`,
      );
    for (const f of slice) {
      const j = selected.has(f) ? groups.findIndex((g) => g.includes(f)) : -1;
      const precision = f.properties?.precision;
      const dash =
        precision === "disputed"
          ? "6 2 1 2"
          : year !== resolved[i] || precision !== "exact"
            ? "5 3"
            : "";
      svg.push(
        draw(
          f,
          "none",
          j < 0 ? colors.border : colors.outline,
          j < 0
            ? tokens.stroke.border
            : (focus[j].style?.borderWidth ?? (multi ? 0.95 : 1.45)),
          1,
          dash,
        ),
      );
    }
    const boxes = new Grid(),
      labels: string[] = [];
    const dense = pins.length >= 20;
    const center: LonLat = [0, 0];
    function label(
      [x, y]: LonLat,
      s: string,
      size: number,
      color: string,
      centered = false,
      angle = 0,
      own?: BBox,
      radius = 0,
    ) {
      size = Math.max(size, s.includes("\n") ? 10 / tokens.scale.secondaryText : 10);
      const rows = s.split("\n"),
        len = Math.max(...rows.map((row) => measure(row, size)));
      const rad = (angle * Math.PI) / 180,
        cos = Math.abs(Math.cos(rad)),
        sin = Math.abs(Math.sin(rad)),
        yRadius = textRadius(size, rows.length);
      const half = (len / 2) * cos + yRadius * sin,
        dy = yRadius * cos + (len / 2) * sin;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, -1],
        [0, 1],
        [1, -1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ];
      if (dense) {
        for (const a of [-1, 1])
          for (const b of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75])
            dirs.push([a, b], [b, a]);
        // Prefer callouts pointing away from the cluster, reducing line crossings.
        const outward = ([u, v]: number[]) =>
          ((x - center[0]) * u + (y - center[1]) * v) / Math.hypot(u, v);
        dirs.sort((a, b) => outward(b) - outward(a));
      }
      if (centered) dirs.unshift([0, 0]);
      for (const gap of dense ? denseOffsets : [tokens.space.labelPad, 24, 42]) {
        for (const [a, b] of dirs) {
          const cx = x + a * (half + gap),
            cy = y + b * (dy + gap);
          const left = cx - half,
            right = cx + half,
            top = cy - dy,
            bottom = cy + dy;
          if (
            left < 4 ||
            top < 4 ||
            right > w - 4 ||
            bottom > h - 4 ||
            boxes.intersects([left, top, right, bottom])
          )
            continue;
          if (dense && gap > 16) {
            const endX = Math.max(left, Math.min(x, right));
            const endY = Math.max(top, Math.min(y, bottom));
            const distance = Math.hypot(endX-x, endY-y);
            if (distance <= radius || distance > 72) continue;
            const sx = x + (endX-x)*radius/distance, sy = y + (endY-y)*radius/distance;
            if (!boxes.reserveLeader([sx, sy], [endX, endY], own)) continue;
            labels.unshift(`<path data-leader="true" d="M${sx},${sy} L${endX},${endY}" fill="none" stroke="${xml(color)}" stroke-width="0.8" opacity="0.55"/>`);
          }
          boxes.push([left, top, right, bottom]);
          labels.push(
            angle
              ? `<g transform="translate(${cx} ${cy}) rotate(${angle})">${text(0, size * 0.35 - (rows.length - 1) * leading(size) / 2, s, size, color, 700, "middle", true)}</g>`
              : text(
                  cx,
                  cy + size * 0.35 - (rows.length - 1) * leading(size) / 2,
                  s,
                  size,
                  color,
                  700,
                  "middle",
                  true,
                ),
          );
          return;
        }
      }
      warn("hidden-label", s);
    }
    const span = bbox![2] - bbox![0];
    const outside = chrome.paint(i, projection, (span < 0 ? span + 360 : span) < 180,
      { text, ink, paper, labels, boxes, data, hide: (name) => warn("hidden-label", name) });
    if (spec.compass ?? spec.layout?.compass ?? spec.layout?.northArrow) {
      const x = w - 36,
        y = 54,
        coord = projection.invert!([x, y]);
      if (coord) {
        const q = projection([coord[0], coord[1] + 0.001])!;
        boxes.push([w - 70, 0, w, 94]);
        labels.push(
          `<g transform="translate(${x} ${y}) rotate(${(Math.atan2(q[0] - x, y - q[1]) * 180) / Math.PI})">${text(0, -23, "N", 14, ink, 700, "middle", true)}<path d="M0 -17L9 17L0 10L-9 17Z" fill="${ink}" stroke="${paper}"/></g>`,
        );
      }
    }
    const marks = pins
      .filter((p) => p.coords)
      .map((p) => ({
        pin: p,
        pt: projection(p.coords!)!,
        ...marker(p, registry, theme),
      }))
      .sort((a, b) => a.tier - b.tier);
    const symbols = new Map<LonLat, BBox>();
    for (const p of pins) if (!p.coords) warn("missing-place", p.name);
    for (const {
      pt,
      size,
    } of marks) {
      const [x, y] = pt;
      center[0] += x / marks.length;
      center[1] += y / marks.length;
      const r = size * 0.6 + (dense ? 2 : 0);
      const box: BBox = [x - r, y - r, x + r, y + r];
      symbols.set(pt, box);
      boxes.pushSymbol(box, size * 0.55);
    }
    const radius = ([x, y]: LonLat) =>
      Math.max(
        0,
        ...marks.map((m) =>
          Math.hypot(m.pt[0] - x, m.pt[1] - y) < 0.1 ? m.size * 0.6 : 0,
        ),
      );
    const captions: (() => void)[] = [];
    arrows.forEach((a, k) => {
      if (a.points.some((p) => !p)) {
        warnings.push({
          code: "missing-place",
          year,
          path: "/layers/arrows/" + k,
          message: "Missing route node",
        });
        return;
      }
      const points = a.points as LonLat[];
      const parts = world ? worldRoute(projection, points) : [points.map(p => projection(p)!)];
      const results = parts.map((part, index) =>
        routeSvg(a, part, radius, registry, theme, world, index === parts.length - 1));
      const visible = results.filter(r => !r.issue);
      const result = visible.sort((a,b) => b.line.length - a.line.length)[0];
      if (!result) {
        warn(results[0]?.issue ?? "route-too-short", "Route " + k);
        return;
      }
      for (const part of visible) {
        svg.push(part.svg);
        for (const [x, y] of part.line)
          boxes.push([x - 4, y - 4, x + 4, y + 4]);
      }
      if (a.label)
        captions.push(() => {
          const [x, y] = result.anchor,
            angle = result.angle + (Math.abs(result.angle) > 90 ? 180 : 0),
            rad = (angle * Math.PI) / 180;
          const size = tokens.type.route,
            half = measure(a.label, size) / 2,
            dy = textRadius(size, a.label.split("\n").length);
          const u =
              Math.abs(Math.cos(rad)) * half + Math.abs(Math.sin(rad)) * dy,
            v = Math.abs(Math.sin(rad)) * half + Math.abs(Math.cos(rad)) * dy;
          for (const side of [-1, 1]) {
            const gap = side * (result.offset + v + 6),
              cx = x - gap * Math.sin(rad),
              cy = y + gap * Math.cos(rad);
            if (
              cx - u < 0 ||
              cx + u > w ||
              cy - v < 0 ||
              cy + v > h ||
              boxes.intersects([cx - u, cy - v, cx + u, cy + v])
            )
              continue;
            boxes.push([cx - u, cy - v, cx + u, cy + v]);
            labels.push(
              `<g transform="translate(${cx} ${cy}) rotate(${angle})">${text(0, a.label.includes("\n") ? -size * 0.35 : 5, a.label, size, result.color, 700, "middle", true)}</g>`,
            );
            return;
          }
          label(result.anchor, a.label, size, result.color);
        });
    });
    for (const {
      pin,
      pt,
      svg: shape,
      size,
      tier,
    } of marks) {
      const [x, y] = pt;
      if (x < 0 || x > w || y < 0 || y > h) {
        warn("clipped-label", pin.name);
        continue;
      }
      svg.push(`<g transform="translate(${x} ${y})">${shape}</g>`);
      const [dx, dy] = pin.style?.offset ?? [0, 0];
      if (pin.label)
        label(
          [x + dx, y + dy],
          pin.label,
          (dense ? (pins.length > 50 ? 11 : 13) : tokens.type.place) + [0, 2, 0, -2][tier],
          pin.color ?? ink,
          !!pin.style?.offset,
          0,
          symbols.get(pt),
          pin.style?.offset ? 0 : size * 0.55,
        );
    }
    captions.forEach((draw) => draw());
    for (const z of zones)
      if (z.label) {
        const points = z.polygon.map((p) => projection(p)!);
        const last = points.at(-1)!;
        const angle =
          z.kind === "region-label"
            ? (Math.atan2(last[1] - points[0][1], last[0] - points[0][0]) *
                180) /
              Math.PI
            : 0;
        label(
          [0, 1].map(
            (j) => points.reduce((sum, p) => sum + p[j], 0) / points.length,
          ) as LonLat,
          z.label,
          (typeof z.style === "object" ? z.style.size : undefined) ??
            tokens.type.region,
          (typeof z.style === "object" ? z.style.color : undefined) ??
            z.color ??
            red,
          true,
          Math.abs(angle) > 90 ? angle + 180 : angle,
        );
      }
    focus.forEach((a, j) => {
      if (!groups[j].length) return;
      if (!groups[j].some((f) => projected.area(f) > 0)) {
        warn("clipped-label", a.label ?? a.polity);
        return;
      }
      const name = a.label || a.polity;
      for (const size of multi ? [15, 13] : [tokens.type.polity, 17, 14]) {
        const rows = name.split("\n"),
          half = Math.max(...rows.map((row) => measure(row, size))) / 2,
          dy = textRadius(size, rows.length);
        const pt = pole(
          groups[j],
          projection,
          ([x, y]) =>
            x > half + 5 &&
            x < w - half - 5 &&
            y > dy + 5 &&
            y < h - dy - 5 &&
            !boxes.intersects([x - half, y - dy, x + half, y + dy]),
        );
        if (pt) {
          label(pt, name, size, ink, true);
          return;
        }
      }
      warn("hidden-label", name);
    });
    svg.push(...labels, "</g>", ...outside, "</g>");
  });
  const sources = [...new Set(resolved.map((y) => borderSource(data, y)))];
  const note = spec.note ?? layout.notes?.join(" · ");
  if (note) svg.push(`<desc>${xml(note)}</desc>`);
  svg.push("</svg>");
  return {
    svg: svg.join("\n"),
    width,
    height,
    diagnostics: {
      requestedYears: years,
      resolvedYears: resolved,
      dataSources: [...sources, physicalSource(data)],
      warnings: warnings.map((w) => w.message),
      warningDetails: warnings.map((w) => ({
        severity: "warning" as const,
        path:
          w.code === "time-snap"
            ? multi
              ? "/years/" + years.indexOf(w.year!)
              : "/year"
            : "/layers",
        ...w,
      })),
    },
  };
}
