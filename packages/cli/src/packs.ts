import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";

const version = "v1.0.0";
const digest = "ddcbff630bfb9b38ab756d8d0440f47280e8ea8fb4a0e756527e8765c57dd0e5";

export function catalog() {
  const root = process.env.CARTOERA_HOME || join(homedir(), ".cartoera", "packs");
  const path = join(root, "global");
  return {
    name: "global", version, path,
    cached: ["manifest.json", "pack.json"].some(file => existsSync(join(path, file))),
    url: process.env.CARTOERA_PACK_URL ||
      `https://github.com/TigerkidYang/cartoera/releases/download/pack-${version}/cartoera-pack-global-${version}.tar.gz`,
    sha256: process.env.CARTOERA_PACK_SHA256 || digest,
  };
}

function octal(field: Buffer) {
  const value = field.toString("latin1").replace(/[\0 ]+$/, "").trim();
  if (!/^[0-7]+$/.test(value)) throw Error("Invalid tar number");
  return parseInt(value, 8);
}

// Only regular files and directories from a POSIX archive, in a fresh directory.
export async function extractPack(archive: Buffer, dir: string) {
  const tar = gunzipSync(archive, { maxOutputLength: 256 * 1024 * 1024 });
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(b => b === 0)) {
      if (tar.length - offset >= 1024 && tar.subarray(offset).every(b => b === 0)) return;
      throw Error("Invalid tar trailer");
    }
    const checksum = header.reduce((sum, b, i) => sum + (i >= 148 && i < 156 ? 32 : b), 0);
    if (checksum !== octal(header.subarray(148, 156))) throw Error("Invalid tar checksum");
    const field = (i: number, size: number) => header.toString("latin1", i, i + size).split("\0")[0];
    const prefix = field(345, 155);
    const name = (prefix ? prefix + "/" : "") + field(0, 100);
    const size = octal(header.subarray(124, 136));
    const directory = header[156] === 53;
    if (!directory && header[156] !== 48 && header[156] !== 0)
      throw Error("Unsupported tar entry");
    const parts = (directory ? name.replace(/\/$/, "") : name).split("/");
    if (parts.some(p => !/^[\w.-]+$/.test(p) || p.endsWith(".") ||
        /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(p)))
      throw Error("Unsafe tar path: " + name);
    const path = join(dir, ...parts);
    offset += 512;
    if (offset + size > tar.length || (directory && size)) throw Error("Invalid tar size");
    await mkdir(directory ? path : dirname(path), { recursive: true });
    if (!directory) await writeFile(path, tar.subarray(offset, offset + size), { flag: "wx" });
    offset += Math.ceil(size / 512) * 512;
  }
  throw Error("Truncated tar archive");
}

async function validate(dir: string) {
  const read = async (name: string) => JSON.parse(await readFile(join(dir, name + ".json"), "utf8"));
  if (existsSync(join(dir, "pack.json"))) {
    if (!(await read("pack")).polities) throw Error("Invalid pack");
    return;
  }
  const { format, years } = await read("manifest");
  if (format !== "cartoera-split-v1" || !Array.isArray(years) ||
      !years.length || !years.every(Number.isSafeInteger)) throw Error("Invalid split pack");
  for (const key of ["land", "lakes", "rivers", "events", "places", ...years.map(y => "polities/" + y)])
    if (!Array.isArray(await read(key))) throw Error("Invalid pack chunk: " + key);
  await read("shade");
}

export async function fetchPack(name = "global") {
  const pack = catalog();
  if (name !== pack.name) throw Error("Unknown pack: " + name);
  if (pack.cached) return pack.path;
  console.error(`Downloading CartoEra ${name} ${pack.version} ...`);
  const response = await fetch(pack.url, { redirect: "follow", signal: AbortSignal.timeout(180000) });
  if (!response.ok || !response.body) throw Error("Pack download failed: HTTP " + response.status);
  const chunks: Uint8Array[] = [];
  let length = 0;
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > 64 * 1024 * 1024) throw Error("Pack download exceeds size limit");
    chunks.push(chunk);
  }
  const archive = Buffer.concat(chunks);
  const actual = createHash("sha256").update(archive).digest("hex");
  if (actual !== pack.sha256.toLowerCase())
    throw Error(`Pack SHA-256 mismatch: expected ${pack.sha256}, got ${actual}`);
  const root = dirname(pack.path);
  await mkdir(root, { recursive: true });
  const temp = await mkdtemp(join(root, ".global-"));
  try {
    await extractPack(archive, temp);
    await validate(temp);
    try {
      await rename(temp, pack.path);
    } catch (error) {
      // Another process may have installed the same pack during the download.
      if (!catalog().cached) throw error;
    }
    console.error("CartoEra pack ready at " + pack.path);
    return pack.path;
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

export async function resolveData(custom?: string, auto = true) {
  if (custom) return custom;
  const pack = catalog();
  if (pack.cached) return pack.path;
  if (!auto) throw Error("Missing " + pack.path + ". Run cartoera pack fetch.");
  return fetchPack();
}
