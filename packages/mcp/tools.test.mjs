import test from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryDataProvider } from "@cartoera/core";
import { createTools } from "./dist/tools.js";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtemp, rm, readFile } from "node:fs/promises";
test("MCP handlers query and render within the host directory", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cartoera-"));
  t.after(() => rm(dir, { recursive: true }));
  const call = createTools(
    new InMemoryDataProvider({
      land: [],
      polities: { 750: [] },
      places: [{ name: "X", coords: [1, 2], source: "test" }],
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
test("stdio handshake, discovery and invocation", async (t) => {
  const client = new Client({ name: "test", version: "1" });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL("./dist/index.js", import.meta.url))],
    }),
  );
  assert.equal((await client.listTools()).tools.length, 5);
  assert.equal(
    (await client.callTool({ name: "list_capabilities", arguments: {} }))
      .structuredContent.arrows.length,
    8,
  );
});
