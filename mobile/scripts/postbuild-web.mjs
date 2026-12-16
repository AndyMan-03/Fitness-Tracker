// After `expo export --platform web`: precache every file except exercise photos in the service worker so the app works offline
// from the first launch, and add a 404.html so GitHub Pages serves the app for deep links.
import { createHash } from 'node:crypto';
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push(relative(dist, path).split('\\').join('/'));
  }
})(dist);

const assets = files.filter((f) => !['sw.js', 'metadata.json', '404.html', 'index.html'].includes(f) && !f.endsWith('.map') && !f.startsWith('library/photos/'));
const hash = createHash('sha256');
for (const f of assets.sort()) hash.update(f).update(readFileSync(join(dist, f)));
hash.update(readFileSync(join(dist, 'index.html')));

const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
  .replace("'repwise-v1'", `'repwise-${hash.digest('hex').slice(0, 10)}'`)
  .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(assets)};`);
writeFileSync(join(dist, 'sw.js'), sw);
copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`Precached ${assets.length} files.`);
