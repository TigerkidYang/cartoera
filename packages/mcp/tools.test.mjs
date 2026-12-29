import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryDataProvider } from "@cartoera/core";
import { createTools } from "./dist/tools.js";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
test("MCP handlers query and render within the host directory", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cartoera-"));
  t.after(() => rm(dir, { recursive: true }));
  const call = createTools(
    new InMemoryDataProvider({
      land: [],
      polities: { 750: [] },
      places: [{ name: "X", coords: [1, 2], source: "test", alternateNames: ["Y"],
        names: [{ lang: "en", text: "Old", usage: "period", valid: [1, 999] }] },
        { name: "Y", coords: [0, 0] }, { name: "Y", coords: [2, 0] }],
    }),
    dir,
  );
  const spec = { year: 750, region: { bbox: [0, 0, 10, 10] } };
  const caps = await call("list_capabilities");
  assert.equal(caps.pins.length, 10);
  assert.ok(caps.chromePresets.includes("editorial-plate"));
  assert.ok(caps.titleStyles.includes("academic-cartouche"));
  assert.ok(caps.legendStyles.includes("academic-box"));
  assert.equal((await call("list_polities", { year: 751 })).resolvedYear, 750);
  assert.equal((await call("resolve_place", { name: "X" })).found, true);
  assert.equal((await call("resolve_place", { name: "X", year: 750 })).place.historicalName, "Old");
  assert.equal((await call("resolve_place", { name: "Y" })).candidates.length, 2);
  await assert.rejects(call("list_events", { year: 750, windowYears: -1 }));
  assert.equal((await call("resolve_place", { name: "missing" })).found, false);
  assert.equal((await call("validate_spec", { spec: {} })).valid, false);
  assert.match((await call("render_map", { spec })).svg, /^<svg/);
  await assert.rejects(
    call("render_map", { spec, format: "png", path: "../escape.png" }),
  );
  const result = await call("render_map", { spec, format: "png" });
  assert.equal(dirname(result.path), dir);
  assert.equal((await readFile(result.path)).readUInt32BE(16), 2400);
  assert.ok(result.diagnostics.warningDetails);
});
test("stdio discovery, missing pack error and recovery", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "cartoera-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "missing");
  const client = new Client({ name: "test", version: "1" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      env: { CARTOERA_DATA: dir },
      args: [fileURLToPath(new URL("./dist/index.js", import.meta.url))],
    }),
  );
  const { tools } = await client.listTools();
  assert.equal(tools.length, 6);
  const polities = tools.find((tool) => tool.name === "list_polities");
  assert.match(polities.inputSchema.properties.region.description, /WGS84.*minLon, minLat, maxLon, maxLat/);
  assert.equal(
    (await client.callTool({ name: "list_capabilities", arguments: {} }))
      .structuredContent.arrows.length,
    8,
  );
  const spec = { year: 1913, region: { bbox: [4, 33, 37, 54] } };
  const query = { name: "list_polities", arguments: { year: 1913 } };
  const events = { name: "list_events", arguments: { year: 1913, region: [0, 0, 10, 10] } };
  assert.equal((await client.callTool(events)).isError, true);
  const missing = await client.callTool(query);
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /python data\/scripts\/build-pack\.py/);
  const check = await client.callTool({ name: "validate_spec", arguments: { spec } });
  assert.equal(check.structuredContent.valid, true);
  await mkdir(dir);
  await writeFile(join(dir, "pack.json"), JSON.stringify({
    land: [], places: [], polities: { 1913: [] },
    events: [{ id: "a", year: 1918, coords: [1, 1], name: "A" },
      { id: "b", year: 1913, coords: [20, 1], name: "B" }],
  }));
  assert.deepEqual((await client.callTool(events)).structuredContent.events.map(e => e.id), ["a"]);
  assert.equal((await client.callTool(query)).structuredContent.resolvedYear, 1913);
});

import { fixture } from "../cli/pack-fixture.mjs";

test("zero-config stdio keeps discovery offline and downloads only once", async (t) => {
  const { env, hits } = await fixture(t);
  const client = new Client({ name: "test", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath, env, stderr: "pipe",
    args: [fileURLToPath(new URL("./dist/index.js", import.meta.url))],
  });
  const errors = [];
  let progress = "";
  transport.stderr.on("data", data => { progress += data; });
  client.onerror = error => errors.push(error);
  t.after(() => client.close());
  await client.connect(transport);
  const call = (name, args = {}) => client.callTool({ name, arguments: args });
  await call("list_capabilities");
  await call("validate_spec", { spec: {} });
  assert.equal(hits(), 0);
  assert.equal((await call("list_polities", { year: 1913 })).structuredContent.resolvedYear, 1913);
  assert.deepEqual((await call("list_events", { year: 1913 })).structuredContent.events, []);
  assert.equal(hits(), 1);
  assert.match(progress, /Downloading CartoEra/);
  // The SDK reports every non-JSON-RPC stdout line via onerror.
  assert.deepEqual(errors, []);
});
