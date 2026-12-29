import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

export function archive(name = "pack.json") {
  const body = Buffer.from(JSON.stringify({ polities: { 1913: [] }, places: [], land: [], events: [] }));
  const tar = Buffer.alloc(2048);
  tar.write(name);
  tar.write(body.length.toString(8).padStart(11, "0"), 124);
  tar.fill(32, 148, 156);
  tar.write("0", 156);
  tar.write("ustar\0" + "00", 257);
  tar.write(tar.reduce((a, b) => a + b, 0).toString(8).padStart(6, "0") + "\0", 148);
  body.copy(tar, 512);
  return gzipSync(tar);
}

export async function fixture(t, bytes = archive()) {
  const dir = await mkdtemp(join(tmpdir(), "cartoera-home-"));
  let hits = 0;
  const server = createServer((req, res) => {
    if (req.url === "/") return res.writeHead(302, { Location: "/download" }).end();
    hits++;
    res.end(bytes);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await rm(dir, { recursive: true, force: true });
  });
  const env = { ...process.env, CARTOERA_HOME: dir,
    CARTOERA_PACK_URL: `http://127.0.0.1:${server.address().port}/`,
    CARTOERA_PACK_SHA256: createHash("sha256").update(bytes).digest("hex") };
  delete env.CARTOERA_DATA;
  return { env, hits: () => hits };
}
