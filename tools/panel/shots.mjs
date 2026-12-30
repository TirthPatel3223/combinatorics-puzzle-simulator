/**
 * Pictures of the whole page of puzzles, to look at their side panels.
 *
 *   node tools/panel/shots.mjs <out dir> [puzzle ids, * at the end for any ending] [--height=1000] [--theme=dark] [--width=1440]
 *     [--hover=n: with the pointer on the n-th turn button]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eachPuzzle } from '../stickers/pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
mkdirSync(out, { recursive: true });
await eachPuzzle(names, async (p, e) => {
  await new Promise((r) => setTimeout(r, Number(opt('wait', 700))));
  const js = opt('js', '');
  if (js) await p.js(js);
  if (opt('hover')) {
    const at = await p.js(`(() => { const b = [...document.querySelectorAll('#panel .turn .mv, #panel .turn .sq1-slash')][${Number(opt('hover'))}]; b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] });
    await new Promise((r) => setTimeout(r, 1200));
  }
  writeFileSync(join(out, `${e.id.replace(/\W+/g, '_')}.jpg`), await p.shot());
}, { width: Number(opt('width', 1440)), height: Number(opt('height', 1000)), query: opt('theme', '') && `&theme=${opt('theme')}` });
process.exit(0);
