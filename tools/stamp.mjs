// Adds each file's fingerprint to its link in index.html, so browsers never mix old and new files after an update.
// Run `npm run stamp` after changing any .js, .css or .svg file that index.html loads.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const page = new URL('../index.html', import.meta.url);
const old = readFileSync(page, 'utf8');
const now = old.replace(/(src|href)="([\w-]+\.(?:js|css|svg))(?:\?v=\w+)?"/g, (_, attribute, file) => {
  const print = createHash('sha256').update(readFileSync(new URL(`../${file}`, import.meta.url))).digest('hex').slice(0, 10);
  return `${attribute}="${file}?v=${print}"`;
});
if (process.argv.includes('--check')) {
  if (now !== old) { console.error('index.html is out of date. Run: npm run stamp'); process.exit(1); }
  console.log('index.html is up to date');
} else writeFileSync(page, now);
