import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { Resvg } from "@resvg/resvg-js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  type CartoEraSpec,
  type MapProvider,
  InMemoryDataProvider,
  renderMap,
  listCapabilities,
  validateSpec,
} from "@cartoera/core";
const yearDescription = "Requested year, negative for BCE. Year zero is invalid.";
const year = z.int().refine((n) => n !== 0).describe(yearDescription);
const spec = z.record(z.string(), z.unknown()).describe("Parsed CartoEra map spec object.");
const region = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .optional()
  .describe("WGS84 longitude-first bounding box [minLon, minLat, maxLon, maxLat] in degrees.");
const inputs = {
  list_capabilities: z.strictObject({}),
  list_polities: z.strictObject({
    year,
    region,
  }),
  list_events: z.strictObject({
    year,
    region,
    windowYears: z.int().nonnegative().default(5).describe("Inclusive years before and after the target year (default 5)."),
  }),
  resolve_place: z.strictObject({
    name: z.string().min(1).describe("Place name to look up in the pack."),
    year: year.optional().describe(yearDescription),
  }),
  validate_spec: z.strictObject({ spec }),
  render_map: z.strictObject({
    spec,
    format: z.enum(["svg", "png"]).default("svg").describe("Inline SVG (default) or PNG file on the server."),
  }),
};
export const MCP_TOOL_CATALOG = Object.entries(inputs).map(
  ([name, schema]) => ({
    name,
    inputSchema: z.toJSONSchema(schema, { io: "input", target: "draft-7" }),
  }),
);
type DataSource = MapProvider | string | undefined;

export function createTools(source: DataSource, output: string) {
  let pending: Promise<MapProvider> | undefined;
  async function load() {
    if (source && typeof source !== "string") return source;
    const dir = source || "data/cache/lecture";
    const path = join(dir, "pack.json");
    if (source) {
      try {
        return new InMemoryDataProvider(JSON.parse(await readFile(path, "utf8")));
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "ENOENT" && code !== "ENOTDIR") throw error;
      }
    }
    throw Error(
      (source ? `Missing ${path}. ` : "CARTOERA_DATA is unset. ") +
      "Build a pack from the repository root, for example: " +
      `python data/scripts/build-pack.py --years 1913,1919 --bbox 4,33,37,54 --out "${dir}"\n` +
      "Set CARTOERA_DATA to the output directory and restart only if the setting changes.",
    );
  }
  function db() {
    return (pending ??= load().catch((error) => {
      pending = undefined;
      throw error;
    }));
  }
  return async function call(name: string, args: unknown = {}) {
    switch (name) {
      case "list_capabilities":
        inputs.list_capabilities.parse(args);
        return listCapabilities();
      case "list_polities": {
        const { year, region } = inputs.list_polities.parse(args);
        return (await db()).listPolities(year, region);
      }
      case "list_events": {
        const { year, region, windowYears } = inputs.list_events.parse(args);
        return (await db()).listEvents(year, region, windowYears);
      }
      case "resolve_place": {
        const { name, year } = inputs.resolve_place.parse(args);
        return (await db()).resolvePlace(name, year);
      }
      case "validate_spec":
        return validateSpec(inputs.validate_spec.parse(args).spec);
      case "render_map": {
        const { spec, format } = inputs.render_map.parse(args);
        const result = await renderMap(spec as CartoEraSpec, await db());
        if (format === "svg") return result;
        const { width, height, diagnostics } = result;
        if (width * height > 4000000) throw Error("PNG exceeds pixel budget");
        const image = new Resvg(result.svg, {
          fitTo: { mode: "zoom", value: 2 },
          font: { defaultFontFamily: "Microsoft YaHei" },
        }).render();
        await mkdir(output, { recursive: true });
        const path = join(output, randomUUID() + ".png");
        await writeFile(path, image.asPng(), { flag: "wx" });
        return { path, width: image.width, height: image.height, diagnostics };
      }
      default:
        throw Error("Unknown tool " + name);
    }
  };
}
export function createServer(
  provider: DataSource,
  output: string,
) {
  const server = new Server(
    { name: "@cartoera/mcp", version: "0.2.0" },
    { capabilities: { tools: {} } },
  );
  const call = createTools(provider, output);
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: MCP_TOOL_CATALOG,
  }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      const result = await call(params.name, params.arguments);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: { ...result },
      };
    } catch (e) {
      return {
        isError: true,
        content: [
          { type: "text", text: e instanceof Error ? e.message : String(e) },
        ],
      };
    }
  });
  return server;
}
