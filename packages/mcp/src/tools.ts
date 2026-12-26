import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { Resvg } from "@resvg/resvg-js";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  type CartoEraSpec,
  type MapProvider,
  renderMap,
  listCapabilities,
  validateSpec,
} from "@cartoera/core";
const year = z.int().refine((n) => n !== 0);
const spec = z.record(z.string(), z.unknown());
const inputs = {
  list_capabilities: z.strictObject({}),
  list_polities: z.strictObject({
    year,
    region: z
      .tuple([z.number(), z.number(), z.number(), z.number()])
      .optional(),
  }),
  resolve_place: z.strictObject({
    name: z.string().min(1),
    year: year.optional(),
  }),
  validate_spec: z.strictObject({ spec }),
  render_map: z.strictObject({
    spec,
    format: z.enum(["svg", "png"]).default("svg"),
  }),
};
export const MCP_TOOL_CATALOG = Object.entries(inputs).map(
  ([name, schema]) => ({
    name,
    inputSchema: z.toJSONSchema(schema, { io: "input", target: "draft-7" }),
  }),
);
export function createTools(provider: MapProvider | undefined, output: string) {
  function db() {
    if (!provider) throw Error("Set CARTOERA_DATA to a pack directory");
    return provider;
  }
  return async function call(name: string, args: unknown = {}) {
    switch (name) {
      case "list_capabilities":
        inputs.list_capabilities.parse(args);
        return listCapabilities();
      case "list_polities": {
        const { year, region } = inputs.list_polities.parse(args);
        return db().listPolities(year, region);
      }
      case "resolve_place": {
        const { name, year } = inputs.resolve_place.parse(args);
        return db().resolvePlace(name, year);
      }
      case "validate_spec":
        return validateSpec(inputs.validate_spec.parse(args).spec);
      case "render_map": {
        const { spec, format } = inputs.render_map.parse(args);
        const result = await renderMap(spec as CartoEraSpec, db());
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
  provider: MapProvider | undefined,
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
