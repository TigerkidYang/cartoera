import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { InMemoryDataProvider, type MapDataset } from "@cartoera/core";
import { Resvg } from "@resvg/resvg-js";

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));

// Enumerable getters keep nearest-year selection independent of which
// slices have been read. Replace each getter only after a successful read.
function lazy(target: object, key: string, file: string) {
  Object.defineProperty(target, key, {
    enumerable: true,
    configurable: true,
    get() {
      const value = read(file);
      Object.defineProperty(target, key, { value, enumerable: true });
      return value;
    },
  });
}

export function loadPack(path: string) {
  const file = path.endsWith(".json") ? path : join(path, "pack.json");
  const dir = dirname(file);
  const manifest = join(dir, "manifest.json");
  const selected =
    path.endsWith(".json") || existsSync(file) || !existsSync(manifest)
      ? file
      : manifest;
  const pack = read(selected);
  if (pack.polities || basename(selected) !== "manifest.json")
    return new InMemoryDataProvider(pack);
  const { format, years, metadata } = pack;
  if (
    format !== "cartoera-split-v1" ||
    !Array.isArray(years) ||
    !years.every(Number.isSafeInteger)
  )
    throw Error("Invalid split pack");
  const data: MapDataset = { ...metadata, polities: {} };
  for (const year of years)
    lazy(data.polities, String(year), join(dir, "polities", year + ".json"));
  for (const key of ["land", "lakes", "rivers", "shade", "places", "events"])
    lazy(data, key, join(dir, key + ".json"));
  return new InMemoryDataProvider(data);
}

const require = createRequire(import.meta.url);
const files = [
  "msyh.ttc", "msyhbd.ttc", "simhei.ttf",
  "segoeui.ttf", "arial.ttf", "Nirmala.ttf", "Nirmala.ttc",
]
  .map((file) => join(process.env.WINDIR ?? "C:/Windows", "Fonts", file))
  .filter((file) => existsSync(file));
export const font = {
  fontFiles: files,
  loadSystemFonts: !files.length,
  defaultFontFamily: files.length ? "Microsoft YaHei" : "Noto Sans CJK SC",
};

// Only the WASM binding accepts in-memory fonts in resvg 2.6.
async function bufferedRenderer() {
  const wasm = await import("@resvg/resvg-wasm");
  await wasm.initWasm(
    readFileSync(require.resolve("@resvg/resvg-wasm/index_bg.wasm")),
  );
  const options = {
    fontBuffers: files.map((file) => readFileSync(file)),
    loadSystemFonts: false,
    defaultFontFamily: font.defaultFontFamily,
  };
  return (svg: string, value: number) => {
    const renderer = new wasm.Resvg(svg, {
      fitTo: { mode: "zoom", value },
      font: options,
    });
    try {
      const image = renderer.render();
      try {
        return {
          width: image.width,
          height: image.height,
          bytes: image.asPng(),
        };
      } finally {
        image.free();
      }
    } finally {
      renderer.free();
    }
  };
}
let buffered: ReturnType<typeof bufferedRenderer> | undefined;
export async function renderPng(
  svg: string,
  value = 2,
  systemFallback = false,
) {
  const atlas = svg.includes('font-family="Microsoft YaHei, SimHei,');
  if (files.some(file => basename(file) === "msyh.ttc") && atlas)
    return (await (buffered ??= bufferedRenderer()))(svg, value);
  const image = new Resvg(svg, {
    fitTo: { mode: "zoom", value },
    font: systemFallback ? { defaultFontFamily: "Microsoft YaHei" } : font,
  }).render();
  return { width: image.width, height: image.height, bytes: image.asPng() };
}
