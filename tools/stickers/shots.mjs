/**
 * Pictures of puzzles, straight from the corner, many to a sheet.
 *
 *   node tools/stickers/shots.mjs <out dir> [puzzle ids, * at the end for any ending] [--per=20] [--size=400] [--face]
 *
 * Writes <out>/sheet-01.jpg … in the order of the library, and <out>/one/<id>.jpg.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { eachPuzzle } from './pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => Number(args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const [per, size] = [opt('per', 20), opt('size', 400)];
mkdirSync(join(out, 'one'), { recursive: true });
const seen = [];
await eachPuzzle(names, async (p, e) => {
  const url = await p.js(`(() => {
    const s = window.__stage;
    ${args.includes('--face') ? "s.setView('face', false); s.frame(performance.now());" : ''}
    s.renderer.render(s.scene, s.camera);
    const cv = s.renderer.domElement;
    // As large as the puzzle fills it.
    const probe = document.createElement('canvas');
    [probe.width, probe.height] = [cv.width, cv.height];
    const g = probe.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let [x0, x1, y0, y1] = [1e9, 0, 1e9, 0];
    for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (d[4 * (y * cv.width + x) + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const side = Math.max(x1 - x0, y1 - y0) + 12;
    const o = document.createElement('canvas');
    o.width = o.height = ${size};
    const c = o.getContext('2d');
    c.fillStyle = '#dfe3ea'; c.fillRect(0, 0, ${size}, ${size});
    c.imageSmoothingQuality = 'high';
    c.drawImage(probe, (x0 + x1 - side) / 2, (y0 + y1 - side) / 2, side, side, 0, 0, ${size}, ${size});
    c.font = '15px sans-serif'; c.fillStyle = '#111'; c.fillText(${JSON.stringify(e.id)}, 5, 15);
    return o.toDataURL('image/jpeg', 0.9);
  })()`);
  if (typeof url !== 'string') return console.log(e.id, url);
  const f = join(out, 'one', `${e.id.replace(/\W+/g, '_')}.jpg`);
  writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  seen.push([e.id, f]);
}, { width: 1500, height: 1000, query: '&embed=1' });
const { ORDER } = { ORDER: JSON.parse(readFileSync(join(out, '..', 'order.json'), 'utf8').toString()) };
const list = join(out, 'list.json');
writeFileSync(list, JSON.stringify(seen.sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b))));
spawnSync('python', [join(import.meta.dirname, 'sheets.py'), list, out, String(per), String(size)], { stdio: 'inherit' });
process.exit(0);
