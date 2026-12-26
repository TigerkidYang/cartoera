import { gzipSync } from "node:zlib";
import {
  InMemoryDataProvider,
  renderMapSvg,
} from "../../packages/core/dist/index.js";
import { png, maps, inspect } from "./layout.mjs";

export async function sample(fn) {
  const ms = [];
  for (let i = 0; i < 24; i++) {
    const start = performance.now();
    await fn(maps[i % maps.length]);
    ms.push(Number((performance.now() - start).toFixed(5)));
  }
  const sorted = ms.toSorted((a, b) => a - b);
  const percentile = (p) => sorted[Math.ceil(p * ms.length) - 1];
  return { p50: percentile(0.5), p95: percentile(0.95), ms };
}

export async function measure(raw) {
  const timings = {};
  console.log("Measuring fresh pack parses");
  timings.load = await sample(() => {
    new InMemoryDataProvider(JSON.parse(raw));
  });
  const data = JSON.parse(raw);
  const db = new InMemoryDataProvider(data);
  const names = ["Rome", "长安", "Constantinople", "Vienna", "Moscow", "Peć"];
  await db.resolvePlace("Rome", 117);
  timings.listPolities = await sample((s) =>
    db.listPolities(s.year, s.region.bbox),
  );
  timings.resolvePlace = await sample((s) =>
    db.resolvePlace(names[maps.indexOf(s)], s.year),
  );
  timings.listEvents = await sample((s) =>
    db.listEvents(s.year, s.region.bbox),
  );
  console.log("Checking layout and repeat renders");
  const layout = maps.map((s) => inspect(s, data));
  console.log("Timing SVG and PNG");
  const svgs = new Map();
  timings.renderMapSvg = await sample((s) =>
    svgs.set(s, renderMapSvg(s, data).svg),
  );
  timings.png2x = await sample((s) => png(svgs.get(s)));
  return {
    timings,
    layout,
    bytes: Buffer.byteLength(raw),
    gzipBytes: gzipSync(raw).length,
  };
}
