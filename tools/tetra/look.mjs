/**
 * Contact sheets of the puzzles: node tools/tetra/look.mjs <base url> <out dir> <view js or -> <id ...>
 * Runs a few headless browsers side by side (shot.mjs), one picture per puzzle, named <id>.png.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const [base, out, js, ...ids] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const lanes = 4;
const READY = `new Promise((ok) => { const t = performance.now(); (function f() { if (window.tetra) { let n = 0; window.tetra.stage.root.traverse((o) => { if (o.isMesh && o.visible && o.layers.mask === 1) n += o.geometry.attributes.position.count / 3; }); ok('ready ' + Math.round(performance.now()) + ' ms, ' + Math.round(n / 1000) + 'k triangles'); } else if (performance.now() - t > 40000) ok('NOT READY'); else setTimeout(f, 100); })(); })`;
await Promise.all(Array.from({ length: Math.min(lanes, ids.length) }, async (_, lane) => {
  const mine = ids.filter((_, i) => i % lanes === lane);
  const file = `${out}/job${lane}.json`;
  writeFileSync(file, JSON.stringify(mine.map((id) => ({
    url: `?puzzle=${id}`, w: 1000, h: 720,
    load: 300,
    steps: [{ js: READY }, ...(js === '-' ? [] : [{ js }]), { wait: 900 }, { shot: `${id}.png` }],
  }))));
  await new Promise((done) => {
    const p = spawn(process.execPath, ['tools/tetra/shot.mjs', base, out, file], { stdio: 'inherit' });
    p.on('exit', done);
  });
}));
