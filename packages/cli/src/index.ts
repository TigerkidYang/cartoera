#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { renderMapSvg, validateSpec, type CartoEraSpec } from "@cartoera/core";

function printHelp(): void {
  console.log(`CartoEra CLI (v0.1.0) — Historical Map as Code

Usage:
  cartoera validate <spec.json>
  cartoera render <spec.json> [-o <output.svg>]
`);
}

function main(): void {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "-h" || command === "--help") {
    printHelp();
    return;
  }

  const inputPath = args[1];
  if (!inputPath) {
    console.error("Error: missing input spec file path.");
    process.exitCode = 1;
    return;
  }

  const raw = readFileSync(inputPath, "utf8");
  const spec = JSON.parse(raw) as CartoEraSpec;

  if (command === "validate") {
    const result = validateSpec(spec);
    if (result.valid) {
      console.log("Spec is valid.");
    } else {
      console.error("Spec validation failed:");
      for (const issue of result.issues) {
        console.error(`  - ${issue.path || "spec"}: ${issue.message}`);
      }
      process.exitCode = 1;
    }
    return;
  }

  if (command === "render") {
    const outFlagIdx = args.indexOf("-o");
    const outputPath = outFlagIdx >= 0 ? args[outFlagIdx + 1] : undefined;
    const rendered = renderMapSvg(spec);

    if (outputPath) {
      writeFileSync(outputPath, rendered.svg, "utf8");
      console.log(`Wrote ${outputPath} (${rendered.width}x${rendered.height})`);
    } else {
      process.stdout.write(rendered.svg + "\n");
    }

    for (const warning of rendered.diagnostics.warnings) {
      console.error(`[warning] ${warning}`);
    }
    return;
  }

  console.error(`Unknown command: ${command}`);
  printHelp();
  process.exitCode = 1;
}

main();
