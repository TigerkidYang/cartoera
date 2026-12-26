import { geoDistance, type GeoProjection } from "d3-geo";
import type { CartoEraSpec, LonLat, CornerPlacement } from "./spec.js";
import type { CartoEraRegistry } from "./registry.js";
import type { Grid } from "./geography.js";
import type { MapDataset } from "./atlas.js";
import { borderSource, physicalSource } from "./data.js";
import { escapeXml as xml } from "./xml.js";
export const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  extra = "",
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${extra}/>`;
export const measure = (s: string, size: number) =>
  Array.from(s).reduce(
    (n, ch) => n + (ch.charCodeAt(0) < 128 ? 0.67 : 1) * size,
    0,
  ) + 10;
const fit = (s: string, max: number, limit: number) =>
  Math.min(max, Math.max(1, limit) / Math.max(1, measure(s, 1) - 10));

type Panel = {
  legend: { name: string; j: number }[];
  accent: (j: number) => string;
};
type Surface = {
  ink: string;
  paper: string;
  labels: string[];
  boxes: Grid;
  data: MapDataset;
  hide: (label: string) => void;
  text: (
    x: number,
    y: number,
    s: string,
    size: number,
    c?: string,
    weight?: number,
    anchor?: string,
    halo?: boolean,
  ) => string;
};
type Placement =
  CornerPlacement | "outside-top" | "outside-bottom" | "outside-right";

function override<T extends { visible: boolean }>(
  base: T,
  option?: boolean | Partial<T>,
): T {
  return {
    ...base,
    ...(typeof option === "boolean" ? { visible: option } : option),
  };
}

export function resolveChrome(spec: CartoEraSpec, registry: CartoEraRegistry) {
  const l = spec.layout ?? {};
  const id = l.chrome ?? "full-bleed";
  const preset = registry.require("chrome", id);
  const legend =
    typeof l.legend === "string"
      ? l.legend === "off"
        ? false
        : undefined
      : l.legend;
  return {
    id,
    border: preset.border,
    title: override(preset.title, l.title),
    legend: override(preset.legend, legend),
    scale: override(preset.scaleBar, l.scaleBar),
    credit: override(preset.attribution, l.attribution),
  };
}

export function planChrome(
  spec: CartoEraSpec,
  registry: CartoEraRegistry,
  width: number,
  height: number,
  panels: Panel[],
  resolved: number[],
) {
  const { id, border, title, legend, scale, credit } = resolveChrome(
    spec,
    registry,
  );
  const ts = registry.require("titleStyle", title.style);
  const ls = registry.require("legendStyle", legend.style);
  const multi = panels.length > 1;
  const layout = spec.layout ?? {};
  const compass = spec.compass ?? layout.compass ?? layout.northArrow;
  const subtitle = multi ? "" : spec.subtitle;
  const titleHeight = (multi ? 34 : 40) + (subtitle ? 19 : 0);
  const rowHeight = Math.max(21, ls.fontSize + 7);
  const shared = new Map<string, { name: string; j: number; color: string }>();
  if (multi) {
    legend.placement = "outside-bottom";
    if (typeof layout.legend !== "object" || !layout.legend.orientation)
      legend.orientation = "horizontal";
    for (const panel of panels)
      for (const item of panel.legend) {
        const color = panel.accent(item.j);
        shared.set(JSON.stringify([item.name, color]), { ...item, color });
      }
  }
  const plans = panels.map(({ legend: items }, i) => {
    const year = spec.years?.[i] ?? spec.year!;
    const heading = multi
      ? (layout.yearBadge ?? title.visible)
        ? [year, spec.panelTitles?.[i]].join(" ").trim()
        : ""
      : title.visible
        ? spec.title
        : "";
    const showCredit =
      credit.visible &&
      (!multi || year !== resolved[i] || layout.attribution !== undefined);
    const entries = !legend.visible ? [] : multi
      ? (i === 0 ? [...shared.values()] : [])
      : items.map(item => ({ ...item, color: panels[i].accent(item.j) }));
    const right = legend.placement === "outside-right";
    const limit = right ? width * 0.4 : width;
    const size = entries.reduce(
      (n, item) => fit(item.name, n, limit - 68),
      ls.fontSize,
    );
    let x = 0,
      row = 0,
      span = 0;
    const samples = entries.map((item) => {
      const length = measure(item.name, size) + 30;
      if (x && (legend.orientation === "vertical" || x + length > limit - 28)) {
        row++;
        x = 0;
      }
      const sample = { ...item, x, row };
      x += length;
      span = Math.max(span, x);
      return sample;
    });
    const titleBand = heading ? titleHeight + 16 : 0;
    const reserved =
      (title.placement.startsWith("outside") ? titleBand : 0) +
      (showCredit && credit.placement === "outside-bottom" ? 24 : 0);
    const maxHeight =
      legend.placement === "outside-bottom"
        ? Math.min(height * 0.45, height - reserved - 48)
        : right
          ? height - reserved - 28
          : height - reserved - 104;
    const rows = Math.max(
      0,
      Math.min(
        entries.length ? row + 1 : 0,
        Math.floor((maxHeight - 12) / rowHeight),
      ),
    );
    const legendHeight = rows ? rows * rowHeight + 12 : 0;
    return {
      heading,
      year,
      showCredit,
      samples,
      size,
      rows,
      span,
      legendHeight,
      top: title.placement === "outside-top" ? titleBand : 0,
      bottom:
        (title.placement === "outside-bottom" ? titleBand : 0) +
        (legend.placement === "outside-bottom" && rows
          ? legendHeight + 16
          : 0) +
        (showCredit && credit.placement === "outside-bottom" ? 24 : 0),
      right: right && rows ? span + 28 : 0,
    };
  });
  // Use the largest band in each direction to preserve comparison scale.
  const top = Math.max(...plans.map((p) => p.top));
  const w = width - Math.max(...plans.map((p) => p.right));
  const h = height - top - Math.max(...plans.map((p) => p.bottom));
  if (w <= 0 || h <= 0) throw Error("Canvas too small for outside map bands");

  function paint(
    i: number,
    projection: GeoProjection,
    local: boolean,
    surface: Surface,
  ) {
    const { text, ink, paper, boxes, labels, hide, data } = surface;
    const {
      heading,
      year,
      showCredit,
      samples,
      size,
      rows,
      span,
      legendHeight,
    } = plans[i];
    const outside: string[] = [];
    const footer = showCredit && credit.placement.startsWith("bottom");
    const offsets = {
      "top-left": 14,
      "top-right": compass ? 100 : 14,
      "bottom-left": footer ? 26 : 14,
      "bottom-right": footer ? 26 : 14,
    };
    let below = h + 8;
    function place(
      kind: string,
      at: Placement,
      bw: number,
      bh: number,
      draw: (x: number, y: number) => string,
      style = "",
    ) {
      let x = 14,
        y = 0;
      const external = at.startsWith("outside");
      if (at === "outside-top") y = -top + 8;
      else if (at === "outside-bottom") {
        y = below;
        below += bh + 16;
      } else if (at === "outside-right") {
        x = w + 14;
        y = 14;
      } else {
        const bottom = at.startsWith("bottom");
        const inset = offsets[at];
        if (at.endsWith("right")) x = w - 14 - bw;
        y = bottom ? h - inset - bh : inset;
        if (
          y < 0 ||
          y + bh > h ||
          x < 0 ||
          x + bw > w ||
          boxes.intersects([x, y, x + bw, y + bh])
        ) {
          hide(kind);
          return;
        }
        offsets[at] += bh + 8;
        boxes.push([x, y, x + bw, y + bh]);
      }
      (external ? outside : labels).push(
        `<g data-overlay="${kind}" data-placement="${at}" data-bounds="${x} ${y} ${bw} ${bh}"${style ? ` data-${kind}-style="${style}"` : ""}>${draw(x, y)}</g>`,
      );
    }
    function card(
      x: number,
      y: number,
      bw: number,
      bh: number,
      s: { opacity: number; radius: number; stroke: number },
    ) {
      return s.opacity || s.stroke
        ? rect(
            x,
            y,
            bw,
            bh,
            paper,
            `rx="${s.radius}" fill-opacity="${s.opacity}" stroke="${ink}" stroke-width="${s.stroke}"`,
          )
        : "";
    }
    if (border)
      outside.push(
        rect(
          border / 2,
          border / 2,
          w - border,
          h - border,
          "none",
          `data-map-border="true" stroke="${ink}" stroke-width="${border}"`,
        ),
      );
    if (showCredit) {
      const actual = resolved[i],
        source = borderSource(data, actual);
      const date = year !== actual ? year + " → ~" + actual : year;
      const line = `Borders: ${date} (${source}${source === "Cliopatria" ? " CC BY 4.0" : ""}) · Basemap: ${physicalSource(data)}`;
      const at = credit.placement,
        external = at === "outside-bottom";
      const bottom = at.startsWith("bottom"),
        left = at.endsWith("left");
      const font = fit(line, 11, w - 24);
      const y = external ? height - top - 7 : bottom ? h - 7 : offsets[at] + 12;
      const x = left ? 12 : w - 12;
      if (!external) {
        if (!bottom) offsets[at] += 24;
        boxes.push([
          left ? 0 : x - measure(line, font),
          y - 14,
          left ? x + measure(line, font) : w,
          y + 7,
        ]);
      }
      (external ? outside : labels).push(
        `<g data-overlay="attribution" data-placement="${at}" opacity=".83">${text(x, y, line, font, ink, 400, left ? "start" : "end", true)}</g>`,
      );
    }
    if (heading) {
      const limit = w - (compass ? 110 : 52);
      const font = fit(heading, Math.min(ts.fontSize, multi ? 17 : 25), limit);
      const subSize = fit(subtitle ?? "", 13, limit);
      const titleWidth = (s: string, em: number) =>
        measure(s, em) - (s.match(/[a-z .']/g)?.length ?? 0) * em * 0.11;
      const bw =
        Math.max(
          titleWidth(heading, font),
          subtitle ? titleWidth(subtitle, subSize) : 0,
        ) + 12;
      place(
        "title",
        title.placement,
        bw,
        titleHeight,
        (x, y) =>
          card(x, y, bw, titleHeight, ts) +
          text(x + 11, y + (multi ? 23 : 27), heading, font, ink, ts.weight) +
          (subtitle ? text(x + 11, y + 46, subtitle, subSize) : ""),
        title.style,
      );
    }
    if (rows)
      place(
        "legend",
        legend.placement,
        span,
        legendHeight,
        (x, y) => {
          let svg = card(x, y, span, legendHeight, ls);
          for (const sample of samples) {
            if (sample.row >= rows) continue;
            const sy = y + 11 + sample.row * rowHeight;
            svg +=
              rect(
                x + 10 + sample.x,
                sy,
                11,
                11,
                xml(sample.color),
                'rx="2"',
              ) +
              text(
                x + 28 + sample.x,
                sy + Math.max(11, size - 3),
                sample.name,
                size,
              );
          }
          return svg;
        },
        legend.style,
      );
    for (const sample of samples)
      if (sample.row >= rows) hide("Legend: " + sample.name);
    if (scale.visible && (!multi || layout.scaleBar !== undefined) && local) {
      const at = scale.placement,
        left = at.endsWith("left");
      const inset =
        offsets[at] -
        (at.startsWith("bottom") && offsets[at] === (footer ? 26 : 14) ? 2 : 0);
      offsets[at] = inset;
      const bottom = at.startsWith("bottom") ? h - inset : inset + 37;
      const start: LonLat = [left ? 24 : w - 24, bottom - 12];
      const desired = (6371 * Math.min(100, w * 0.18)) / projection.scale();
      const unit = 10 ** Math.floor(Math.log10(desired));
      const km = Number(
        (
          [1, 2, 5, 10].reduce((a, b) =>
            Math.abs(a * unit - desired) < Math.abs(b * unit - desired) ? a : b,
          ) * unit
        ).toPrecision(3),
      );
      const inverse = projection.invert!;
      let lo = 0,
        hi = Math.min(w * 0.3, 180);
      for (let k = 0; k < 32; k++) {
        const mid = (lo + hi) / 2;
        if (
          6371 *
            geoDistance(
              inverse(start)!,
              inverse([start[0] + (left ? mid : -mid), start[1]])!,
            ) <
          km
        )
          lo = mid;
        else hi = mid;
      }

      if (hi < Math.min(w * 0.3, 180))
        place(
          "scaleBar",
          at,
          hi + 20,
          37,
          (x, y) =>
            rect(x, y, hi + 20, 37, paper, 'rx="5" fill-opacity=".85"') +
            text(x + 10 + hi / 2, y + 18, km + " km", 12, ink, 700, "middle") +
            `<path d="M${x + 10} ${y + 25}v5h${hi}v-5" fill="none" stroke="${ink}" stroke-width="2"/>`,
        );
    }
    return outside;
  }
  return { id, w, h, top, paint };
}
