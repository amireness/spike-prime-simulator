import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const worker = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const dist = new URL('../dist/', import.meta.url);
const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => relative(fileURLToPath(dist), join(entry.parentPath, entry.name)).split(sep).map(encodeURIComponent).join('/'))
  .sort();
const hash = createHash('sha256').update(worker);
const manifest = [];
for (const file of files) {
  const digest = createHash('sha256').update(await readFile(new URL(file, dist))).digest('base64');
  hash.update(file).update(digest);
  manifest.push([file, 'sha256-' + digest]);
}
await writeFile(new URL('sw.js', dist), worker
  .replace('__BUILD_ID__', hash.digest('hex').slice(0, 24))
  .replace('__PRECACHE_FILES__', JSON.stringify(manifest)));
