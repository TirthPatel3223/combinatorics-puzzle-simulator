/**
 * Pictures of parts of puzzles, enlarged, to look at edges and corners.
 *
 *   node tools/stickers/close.mjs <out dir> [puzzle ids] [--at=0.5,0.5] [--zoom=3] [--size=900] [--view=corner|face|edge] [--turn=x,y]
 *
 * `at`: the middle of the picture, from the upper left corner of the stage (0 to 1). `turn`: degrees to turn the puzzle by first, about the
 * screen's upright and level lines.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { eachPuzzle } from './pages.mjs';

const args = process.argv.slice(2);
const [out, ...names] = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [zoom, size] = [Number(opt('zoom', 1)), Number(opt('size', 900))];
const [x, y] = opt('at', '0.5,0.5').split(',').map(Number);
const [round, tip] = opt('turn', '0,0').split(',').map(Number);
mkdirSync(out, { recursive: true });
await eachPuzzle(names, async (p, e) => {
  const url = await p.js(`(() => {
    const s = window.__stage;
    s.setView('${opt('view', 'corner')}', false);
    s.frame(performance.now());
    const Q = s.root.quaternion.constructor;
    const V = s.root.position.constructor;
    s.root.quaternion.premultiply(new Q().setFromAxisAngle(new V(0, 1, 0), ${round} * Math.PI / 180)).premultiply(new Q().setFromAxisAngle(new V(1, 0, 0), ${tip} * Math.PI / 180));
    s.root.updateMatrixWorld(true);
    const cv = s.renderer.domElement;
    const full = ${zoom} * cv.height;
    s.camera.setViewOffset(full * cv.width / cv.height, full, ${x} * full * cv.width / cv.height - cv.width / 2, ${y} * full - cv.height / 2, cv.width, cv.height);
    s.renderer.render(s.scene, s.camera);
    const o = document.createElement('canvas');
    o.width = o.height = ${size};
    const c = o.getContext('2d');
    c.fillStyle = '#dfe3ea';
    c.fillRect(0, 0, ${size}, ${size});
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, (cv.width - cv.height) / 2, 0, cv.height, cv.height, 0, 0, ${size}, ${size});
    s.camera.clearViewOffset();
    return o.toDataURL('image/png');
  })()`);
  if (typeof url !== 'string') return console.log(e.id, url);
  writeFileSync(join(out, `${e.id.replace(/\W+/g, '_')}${opt('name', '')}.png`), Buffer.from(url.split(',')[1], 'base64'));
}, { width: 1200, height: 1200, query: '&embed=1' });
process.exit(0);
