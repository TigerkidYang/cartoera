import {
  geoNaturalEarth1,
  geoConicEqualArea,
  geoAzimuthalEqualArea,
  geoStream,
  geoBounds,
  geoPath,
  type GeoProjection,
} from "d3-geo";
import type { Feature } from "geojson";
import type { BBox, LonLat } from "./spec.js";
import { decode, encode } from "fast-png";
import type { MapDataset } from "./atlas.js";

// Pack geometries are immutable snapshots. Keep only recent viewport results,
// with weak geometry keys so unloading a year also releases its paths.
type Projected = { d: string; area?: number };
const views = new Map<string, WeakMap<Feature["geometry"], Projected>>();
const spherical = new WeakMap<
  Feature["geometry"],
  ReturnType<typeof geoBounds>
>();

function outsideConic(f: Feature, p: GeoProjection, w: number, h: number) {
  if (!("parallels" in p) || !f.geometry) return false;
  let box = spherical.get(f.geometry);
  if (!box) {
    box = geoBounds(f);
    spherical.set(f.geometry, box);
  }
  const [[west, south], [east, north]] = box;
  const center = -p.rotate()[0];
  // Within 90 degrees of the central meridian, conic parallels have
  // monotone x and a single y extremum at the meridian. Meridians are
  // straight. Leave wrapped extents and the far hemisphere to D3.
  if (!(west <= east && west > center - 90 && east < center + 90)) return false;
  const longitudes = [west, east];
  if (west < center && east > center) longitudes.push(center);
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const lon of longitudes) {
    for (const lat of [south, north]) {
      const [x, y] = p([lon, lat])!;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return right < -1 || bottom < -1 || left > w + 1 || top > h + 1;
}

export function projectedPaths(
  bounds: BBox,
  w: number,
  h: number,
  margin: number,
  projection: GeoProjection,
) {
  const key = [...bounds, w, h, margin].join(",");
  const cache = views.get(key) ?? new WeakMap<Feature["geometry"], Projected>();
  views.delete(key);
  views.set(key, cache);
  if (views.size > 8) views.delete(views.keys().next().value!);
  const path = geoPath(projection);
  function project(f: Feature) {
    if (!f.geometry) return { d: "", area: 0 };
    let result = cache.get(f.geometry);
    if (!result) {
      // D3 clips to the fitted viewport. Empty paths are exact visibility
      // results even at the antimeridian or outside the requested bbox.
      const d = outsideConic(f, projection, w, h) ? "" : (path(f) ?? "");
      result = { d, area: d ? undefined : 0 };
      cache.set(f.geometry, result);
    }
    return result;
  }
  return {
    draw: (f: Feature) => project(f).d,
    area: (f: Feature) => (project(f).area ??= path.area(f)),
  };
}

// Find the widest unoccupied circular interval. A full-world bbox has
// interchangeable edges, while regional extents retain their requested cut.
export function worldBounds(bounds: BBox, points: LonLat[], routes: LonLat[][], features: Feature[]): BBox {
  const [west, south, east, north] = bounds;
  if (east - west !== 360) return bounds;
  const intervals: LonLat[] = [];
  function add(a: number, b: number) {
    if (a > b) intervals.push([a, 180], [-180, b]);
    else intervals.push([a,b]);
  }
  for (const [x,y] of points) if (y >= south && y <= north) add(x,x);
  for (const object of [...features, ...routes.map(coordinates =>
    ({ type: "LineString" as const, coordinates }))]) {
    const [[a,b],[c,d]] = geoBounds(object);
    if (b <= north && d >= south) add(a,c);
  }
  if (!intervals.length) return bounds;
  intervals.sort((a,b) => a[0]-b[0]);
  let end = intervals[0][0], gap = 0, seam = west;
  for (const [a,b] of [...intervals, [end+360,end+360]]) {
    if (a - end > gap) {
      gap = a - end;
      seam = (a + end) / 2;
    }
    end = Math.max(end,b);
  }
  if (seam > 0) seam -= 360;
  return [seam,south,seam+360,north];
}

// D3 resamples great circles and cuts unavoidable seam crossings into
// independent subpaths before the screen-space arrow styling step.
export function worldRoute(projection: GeoProjection, coordinates: LonLat[]) {
  const parts: LonLat[][] = [];
  geoStream({ type: "LineString", coordinates }, projection.stream({
    polygonStart() {}, polygonEnd() {}, lineEnd() {},
    lineStart() { parts.push([]); },
    point(x,y) { parts.at(-1)!.push([x,y]); },
  }));
  return parts.filter(part => part.length > 1);
}

export function projectionFor([a, b, c, d]: BBox) {
  if (c < a) c += 360;
  const lon = (a + c) / 2,
    lat = (b + d) / 2,
    span = d - b;
  if (c - a >= 300 && Math.abs(lat) < 60) return geoNaturalEarth1().rotate([-lon, 0]);
  if (Math.abs(lat) < 60 && c - a > 1.4 * span)
    return geoConicEqualArea()
      .rotate([-lon, 0])
      .center([0, lat])
      .parallels([b + span / 6, d - span / 6]);
  return geoAzimuthalEqualArea().rotate([-lon, -lat]);
}

export function fitMap(bounds: BBox, w: number, h: number, m: number) {
  const [a, b, east, d] = bounds,
    c = east < a ? east + 360 : east,
    coordinates: LonLat[] = [];
  if (!(a < c && b < d && m >= 0 && 2 * m < Math.min(w, h)))
    throw Error("Invalid extent or padding");
  for (let k = 0; k <= 180; k++) {
    const x = a + ((c - a) * k) / 180,
      y = b + ((d - b) * k) / 180;
    coordinates.push([a, y], [c, y], [x, b], [x, d]);
  }
  return projectionFor(bounds)
    .fitExtent(
      [
        [m, m],
        [w - m, h - m],
      ],
      { type: "MultiPoint", coordinates },
    )
    .clipExtent([
      [0, 0],
      [w, h],
    ]);
}

const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function unpack(s: string) {
  const bytes = new Uint8Array(
    Math.floor((s.replace(/=+$/, "").length * 3) / 4),
  );
  let n = 0,
    bits = 0,
    j = 0;
  for (const ch of s) {
    n = (n << 6) | alphabet.indexOf(ch);
    bits += 6;
    if (bits >= 8) bytes[j++] = n >> (bits -= 8);
  }
  return bytes;
}
function pack(data: Uint8Array) {
  let s = "";
  for (let i = 0; i < data.length; i += 3) {
    const v = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    s +=
      alphabet[v >> 18] +
      alphabet[(v >> 12) & 63] +
      (i + 1 < data.length ? alphabet[(v >> 6) & 63] : "=") +
      (i + 2 < data.length ? alphabet[v & 63] : "=");
  }
  return s;
}

// Inverse-map pixel centers into the global 30 pixels/degree source grid.
export function relief(
  shade: NonNullable<MapDataset["shade"]>,
  p: GeoProjection,
  w: number,
  h: number,
) {
  const { width, height, data } = decode(unpack(shade.png)),
    [ox, oy] = shade.origin;
  const W = Math.ceil(w),
    H = Math.ceil(h),
    pixels = new Uint8Array(W * H * 2);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const pos = p.invert!([i + 0.5, j + 0.5]);
      if (!pos) continue;
      const x = (pos[0] + 180) * 30 - ox - 0.5,
        y = (90 - pos[1]) * 30 - oy - 0.5;
      if (!(x >= 0 && y >= 0 && x < width - 1 && y < height - 1)) continue;
      const u = Math.floor(x),
        v = Math.floor(y),
        t = x - u,
        r = y - v,
        k = v * width + u;
      const sample = (q: number) => data[q] * (1 - t) + data[q + 1] * t;
      const delta = sample(k) * (1 - r) + sample(k + width) * r - 181;
      const index = (j * W + i) * 2;
      pixels[index] = delta > 0 ? 255 : 0;
      pixels[index + 1] = Math.min(
        125,
        Math.abs(delta) * (delta > 0 ? 2 : 1.15),
      );
    }
  return pack(
    encode({ width: W, height: H, data: pixels, channels: 2, depth: 8 }),
  );
}

// Closed segments include endpoint contact and collinear overlap.
type Segment = [LonLat, LonLat];
function crosses([a,b]: Segment, [c,d]: Segment) {
  const side = (p: LonLat, q: LonLat, r: LonLat) =>
    (q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0]);
  return [0,1].every(i => Math.max(a[i],b[i]) >= Math.min(c[i],d[i])
    && Math.max(c[i],d[i]) >= Math.min(a[i],b[i]))
    && side(a,b,c)*side(a,b,d) <= 0 && side(c,d,a)*side(c,d,b) <= 0;
}

function hitsBox(line: Segment, [l,t,r,b]: BBox) {
  const [[x,y]] = line;
  return (x >= l && x <= r && y >= t && y <= b)
    || crosses(line, [[l,t],[r,t]]) || crosses(line, [[r,t],[r,b]])
    || crosses(line, [[r,b],[l,b]]) || crosses(line, [[l,b],[l,t]]);
}

export class Grid {
  private leaders: Segment[] = [];

  private symbols = new Map<BBox, number>();

  pushSymbol(box: BBox, radius: number) {
    this.symbols.set(box, radius);
    this.push(box);
  }

  reserveLeader(start: LonLat, end: LonLat, own?: BBox) {
    const [x,y] = start, [u,v] = end;
    const line: Segment = [start, end];
    if (Math.hypot(x-u, y-v) > 72 || this.leaders.some(other => crosses(line, other)))
      return false;
    const blocked = (box: BBox) => {
      if (box === own) return false;
      const radius = this.symbols.get(box);
      if (!radius) return hitsBox(line, box);
      // Project the circular symbol center onto the closed segment.
      const dx = u-x, dy = v-y;
      const cx = (box[0]+box[2])/2-x, cy = (box[1]+box[3])/2-y;
      const t = Math.max(0, Math.min(1, (cx*dx+cy*dy)/(dx*dx+dy*dy || 1)));
      return Math.hypot(cx-t*dx, cy-t*dy) <= radius;
    };
    for (const key of this.keys([Math.min(x,u), Math.min(y,v), Math.max(x,u), Math.max(y,v)]))
      if (this.cells.get(key)?.some(blocked)) return false;
    this.leaders.push(line);
    return true;
  }

  private cells = new Map<string, BBox[]>();
  private *keys([l, t, r, b]: BBox) {
    for (let x = Math.floor(l / 32); x <= Math.floor(r / 32); x++)
      for (let y = Math.floor(t / 32); y <= Math.floor(b / 32); y++)
        yield x + "," + y;
  }
  push(box: BBox) {
    for (const key of this.keys(box)) {
      let rows = this.cells.get(key);
      if (!rows) this.cells.set(key, (rows = []));
      rows.push(box);
    }
  }
  intersects(box: BBox) {
    if (this.leaders.some(line => hitsBox(line, box))) return true;
    const [x, y, u, v] = box;
    for (const key of this.keys(box))
      if (
        this.cells
          .get(key)
          ?.some(([l, t, r, b]) => l < u && r > x && t < v && b > y)
      )
        return true;
    return false;
  }
}

// Branch and bound on signed distance to projected rings, including holes.
export function pole(
  features: Feature[],
  p: GeoProjection,
  free: (pt: LonLat) => boolean,
) {
  let best = 0,
    result: LonLat | undefined;
  for (const f of features) {
    const rings: LonLat[][] = [];
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    const stream = p.stream({
      polygonStart() {},
      polygonEnd() {},
      lineStart() {
        rings.push([]);
      },
      lineEnd() {},
      point(x, y) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
        rings.at(-1)!.push([x, y]);
      },
    });
    geoStream(f, stream);
    if (!(r > l && b > t)) continue;
    function cell(x: number, y: number, h: number) {
      let inside = false,
        min = Infinity;
      for (const ring of rings) {
        if (!ring.length) continue;
        let [a, b] = ring.at(-1)!;
        for (const [u, v] of ring) {
          if (v > y !== b > y && x < ((a - u) * (y - v)) / (b - v) + u)
            inside = !inside;
          const dx = u - a,
            dy = v - b;
          const s = Math.max(
            0,
            Math.min(
              1,
              ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1),
            ),
          );
          min = Math.min(min, (x - a - s * dx) ** 2 + (y - b - s * dy) ** 2);
          a = u;
          b = v;
        }
      }
      const distance = Math.sqrt(min) * (inside ? 1 : -1);
      if (distance > best && free([x, y])) {
        best = distance;
        result = [x, y];
      }
      return { x, y, h, max: distance + h * Math.SQRT2 };
    }
    const queue = [cell((l + r) / 2, (t + b) / 2, Math.max(r - l, b - t) / 2)];
    for (let n = 0; queue.length && n < 1500; n++) {
      const q = queue.pop()!;
      if (q.max <= best + 1 || q.h < 2) continue;
      const h = q.h / 2;
      for (const x of [q.x - h, q.x + h])
        for (const y of [q.y - h, q.y + h]) {
          const next = cell(x, y, h);
          if (next.max > best + 1) queue.push(next);
        }
      queue.sort((a, b) => a.max - b.max);
    }
  }
  return result;
}
