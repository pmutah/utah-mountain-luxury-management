/**
 * Put real house copy into the built HTML so the first paint is the page, not the logo splash.
 * React replaces `#root` when it loads. This does not hydrate.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { firstPaintInner, PRERENDER_PATHS } from '../src/lib/elite-paint.ts';

const dist = join(process.cwd(), 'dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const open = '<div id="root">';
const rootAt = html.indexOf(open);
const bodyEnd = html.lastIndexOf('</body>');
const rootEnd = html.lastIndexOf('</div>', bodyEnd);
if (rootAt < 0 || rootEnd < rootAt) {
  throw new Error('dist/index.html has no #root to fill.');
}
const head = html.slice(0, rootAt + open.length);
const tail = html.slice(rootEnd);

for (const path of PRERENDER_PATHS) {
  const page = `${head}${firstPaintInner(path)}${tail}`;
  const file = path === '/' ? join(dist, 'index.html') : join(dist, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page);
}
