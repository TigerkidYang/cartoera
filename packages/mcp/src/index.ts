#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { InMemoryDataProvider } from "@cartoera/core";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createServer } from "./tools.js";
const dir = process.env.CARTOERA_DATA;
const provider = dir
  ? new InMemoryDataProvider(
      JSON.parse(await readFile(join(dir, "pack.json"), "utf8")),
    )
  : undefined;
await createServer(
  provider,
  resolve(process.env.CARTOERA_OUTPUT ?? "cartoera-output"),
).connect(new StdioServerTransport());
