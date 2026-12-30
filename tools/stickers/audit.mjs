/**
 * Measures the stickers of puzzles (measure.ts) and writes <out>/audit.json; with --masks also a picture of each kind of sticker
 * on its facet (dark), where red is missing and orange too much.
 *
 *   node tools/stickers/audit.mjs <out dir> [puzzle ids, * at the end for any ending] [--masks]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eachPuzzle } from './pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const masks = args.includes('--masks');
mkdirSync(out, { recursive: true });
const file = join(out, 'audit.json');
const res = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
await eachPuzzle(names, async (p, e) => {
  const r = await p.js(`import('/tools/stickers/measure.ts').then((m) => m.measure(window.__stage.root, ${masks}))`);
  if (masks && r.laid) {
    const html = r.laid.sort((a, b) => b.short - a.short).map((l) => `<figure><img src="${l.mask}"><figcaption>short ${l.short} over ${l.over} margin ${l.margin} size ${l.size}<br>x${l.times} ${l.curved ? 'curved ' : ''}${l.shared ? 'shared ' : ''}#${l.color}</figcaption></figure>`).join('');
    writeFileSync(join(out, `${e.id.replace(/\W+/g, '_')}.html`), `<style>figure{display:inline-block;margin:6px;font:12px sans-serif}</style><h3>${e.id}</h3>${html}`);
    r.laid.forEach((l) => delete l.mask);
  }
  res[e.id] = r;
  if (Object.keys(res).length % 25 === 0) writeFileSync(file, JSON.stringify(res));
});
writeFileSync(file, JSON.stringify(res));
process.exit(0);
