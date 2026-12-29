import { copyFile, mkdir, readdir } from 'node:fs/promises';

const site = new URL('./', import.meta.url);
const assets = new URL('../docs/assets/', site);
const output = new URL('../_site/', site);

await mkdir(new URL('assets/', output), { recursive: true });
for (const file of ['index.html', 'styles.css', 'app.js']) {
  await copyFile(new URL(file, site), new URL(file, output));
}
for (const file of await readdir(assets)) {
  if (file.endsWith('.png')) {
    await copyFile(new URL(file, assets), new URL('assets/' + file, output));
  }
}
