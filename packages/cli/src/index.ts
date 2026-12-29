#!/usr/bin/env node
import { catalog, fetchPack, resolveData } from "./packs.js";
import { parseDocument } from "yaml";
import { loadPack, renderPng } from "./runtime.js";
import { readFileSync, writeFileSync } from "node:fs";
import {
  renderMap,
  listCapabilities,
  validateSpec,
  type CartoEraSpec,
  type BBox,
} from "@cartoera/core";

function printHelp(): void {
  console.log(`CartoEra CLI (v0.2) — Historical Map as Code

Usage:
  cartoera pack list
  cartoera pack fetch [global]
  Data commands accept --no-auto-fetch to require a local pack.
  cartoera list-polities --year <year> [--name <query>] [--data <pack-dir>]
  cartoera list-events --year <year> [--window <years>] [--bbox minLon,minLat,maxLon,maxLat] [--data <pack-dir>]
  cartoera list-presets
  cartoera resolve-place <name> [--year <year>] [--data <pack-dir>]
  cartoera validate <spec.json|spec.yaml>
  cartoera render <spec.json|spec.yaml> [--data <pack-dir>] [-o <output.svg|output.png>] [--scale 2]
`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "-h" || command === "--help") {
    printHelp();
    return;
  }

  const option = (flag: string) => {
    const i = args.indexOf(flag);
    if (i < 0) return;
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      throw Error("Missing " + flag);
    return args[i + 1];
  };
  const dir = option("--data") ?? process.env.CARTOERA_DATA;
  async function load() {
    return loadPack(await resolveData(dir, !args.includes("--no-auto-fetch")));
  }
  if (command === "pack") {
    if (args[1] === "list") {
      const { name, version, path, cached } = catalog();
      console.log(JSON.stringify([{ name, version, path, cached }], null, 2));
    } else if (args[1] === "fetch") console.log(await fetchPack(args[2]));
    else throw Error("Expected pack list or pack fetch [global]");
    return;
  }
  if (command === "list-presets") {
    console.log(JSON.stringify(listCapabilities()));
    return;
  }
  if (["list-polities", "resolve-place", "list-events"].includes(command)) {
    const y = option("--year"),
      year = y === undefined ? undefined : Number(y);
    if (
      (command !== "resolve-place" || y !== undefined) &&
      (!year || !Number.isInteger(year))
    )
      throw Error("Expected nonzero --year");
    if (command === "list-events") {
      const db = await load();
      const region = option("--bbox")
        ?.split(",")
        .map((v) => (v.trim() ? Number(v) : NaN));
      const windowYears = Number(option("--window") ?? 5);
      console.log(
        JSON.stringify(
          await db.listEvents(
            year!,
            region as BBox | undefined,
            windowYears,
          ),
        ),
      );
      return;
    }
    const name = option("--name") ?? args[1];
    if (command === "resolve-place" && (!name || name.startsWith("--")))
      throw Error("Expected place name");
    const db = await load();
    console.log(
      JSON.stringify(
        command === "list-polities"
          ? await db.listPolities(year!, undefined, option("--name"))
          : await db.resolvePlace(name, year),
      ),
    );
    return;
  }
  const inputPath = args[1];
  if (!inputPath) {
    console.error("Error: missing input spec file path.");
    process.exitCode = 1;
    return;
  }

  const raw = readFileSync(inputPath, "utf8");
  let spec: CartoEraSpec;
  if (/\.ya?ml$/i.test(inputPath)) {
    const doc = parseDocument(raw, { uniqueKeys: true, stringKeys: true });
    if (doc.errors.length || doc.warnings.length)
      throw Error([...doc.errors, ...doc.warnings].join("\n"));
    spec = doc.toJS({ maxAliasCount: 0 });
  } else spec = JSON.parse(raw);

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
    const outputPath = option("-o") ?? option("--output");
    const rendered = await renderMap(spec, await load());
    if (outputPath?.toLowerCase().endsWith(".png")) {
      const zoom = Number(option("--scale") ?? 2);
      if (
        !Number.isFinite(zoom) ||
        zoom <= 0 ||
        zoom * zoom * rendered.width * rendered.height > 64000000
      )
        throw new Error("Invalid scale");
      const image = await renderPng(rendered.svg, zoom);
      writeFileSync(outputPath, image.bytes);
      console.log(outputPath, image.width, image.height);
    } else if (outputPath) {
      writeFileSync(outputPath, rendered.svg, "utf8");
      console.log(`Wrote ${outputPath} (${rendered.width}x${rendered.height})`);
    } else {
      process.stdout.write(rendered.svg + "\n");
    }

    for (const warning of rendered.diagnostics.warnings) {
      console.error(`[warning] ${JSON.stringify(warning)}`);
    }
    return;
  }

  console.error(`Unknown command: ${command}`);
  printHelp();
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
