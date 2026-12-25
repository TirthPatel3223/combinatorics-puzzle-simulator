/** npx vite-node tools/dodeca/mix.gen.ts <id,id,...> [seeds] [turns algorithms jumble loose]: how well scrambles mix, per kind of neighbour pair. */
import { dodecaModel } from '../../src/dodeca/model';
import { defaultScramble, generateScramble } from '../../src/dodeca/scramble';
import { measure } from '../../src/dodeca/mixing';
import { DodecaState } from '../../src/dodeca/state';
const [ids, seeds = '3', a, b, c, d = '0'] = process.argv.slice(2);
for (const id of ids.split(',')) {
const m = dodecaModel(id as never);
const o = a ? { turns: +a, algorithms: +b, jumble: +c, loose: +d } : defaultScramble(m);
console.log(id, JSON.stringify(o), m.kinds.map((k, i) => `${String.fromCharCode(65 + i)}=${k.at.length}x${k.faces.length}f`).slice(0, 8).join(' '));
for (let s = 0; s < +seeds; s++) {
  const t = Date.now();
  const r = generateScramble(m, s + 1, o);
  const ms = Date.now() - t;
  const at = DodecaState.solved(m);
  let bad = 0;
  r.turns.forEach((x, i) => { if (!at.apply(x).ok) bad++; if (i === r.mixed - 1) { const q = measure(at); console.log('   before the walk: together', q.together.toFixed(2), [...q.byKind].map(([k, [x, n]]) => `${k} ${x}/${n}`).join(' ')); } });
  const q = measure(at);
  console.log(` ${r.turns.length} turns ${ms}ms bad ${bad} out ${at.protruding()} free ${at.freeGrips().length} chunk ${q.chunk.toFixed(2)} together ${q.together.toFixed(2)} worst ${q.worst.kind} ${q.worst.share.toFixed(2)} calmest ${q.calmest.toFixed(2)} | ${[...q.byKind].map(([k, [x, n]]) => `${k} ${x}/${n}`).join(' ')}`);
}
}
