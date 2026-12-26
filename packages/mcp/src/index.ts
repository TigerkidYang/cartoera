#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolve } from "node:path";
import { createServer } from "./tools.js";

await createServer(
  process.env.CARTOERA_DATA,
  resolve(process.env.CARTOERA_OUTPUT ?? "cartoera-output"),
).connect(new StdioServerTransport());
