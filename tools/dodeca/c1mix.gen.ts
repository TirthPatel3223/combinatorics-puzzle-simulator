/** npx vite-node tools/dodeca/c1mix.gen.ts <power:pull:look,...> <turns ...>  -> what scrambles of the Megaminx Ball C1 part (src/dodeca/hexmix.ts). */
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { dodecaModel } from '../../src/dodeca/model';
import { neighbours } from '../../src/dodeca/mixing';
import { hexScramble } from '../../src/dodeca/hexmix';
import { DodecaState, spotsOf } from '../../src/dodeca/state';
import { HEXAGONS, face } from '../../src/dodeca/hexball';
import { FIT } from '../../src/dodeca/config';

const model = dodecaModel('verypuzzle-megaminx-ball-c1');
console.log(model.pieces.length, 'pieces', spotsOf(model).flat().length, 'stickers');
const inHex = (p: readonly number[]) => HEXAGONS.findIndex((h) => dot(face(h.id), p as never) > Math.cos(FIT.hexball.hexagon) * Math.hypot(...p));
const sort = model.pieces.map((p) => {
  const c = model.kinds[p.kind].inside.map((i) => model.caps[i].id);
  return `${c.some((x) => x === 'U' || x === 'D') ? 'hexagon' : 'pentagon'} ${['core', 'centre', 'edge', 'corner'][c.length]}`;
});
for (const [power, pull, look] of process.argv[2].split(',').map((x) => x.split(':').map(Number))) for (const n of process.argv.slice(3).map(Number)) {
  const rows: Record<string, number[]> = {};
  const add = (k: string, v: number) => (rows[k] ??= []).push(v);
  const t0 = Date.now();
  /** For every pair of neighbours, the scrambles that parted it. */
  const parted = new Map<string, number>();
  for (let seed = 1; seed <= 12; seed++) {
    const s = DodecaState.solved(model);
    const used = model.grips.map(() => 0);
    let free = 0;
    for (const t of hexScramble(model, seed, n, power, true, pull, look).turns) {
      s.apply(t);
      used[t.grip]++;
      free += s.freeGrips().length / n;
    }
    add('faces free', free); add('turns of the face turned least', Math.min(...used)); add('and most', Math.max(...used));
    const pairs: Record<string, [number, number]> = {};
    for (const { a, b } of neighbours(model)) {
      const k = [sort[a], sort[b]].sort().join(' | ');
      const row = (pairs[k] ??= [0, 0]);
      row[1]++;
      if (!k.includes('core')) {
        const id = `${a}-${b} ${k}`;
        parted.set(id, (parted.get(id) ?? 0) + (s.orients[a] === s.orients[b] ? 0 : 1));
      }
      if (s.orients[a] === s.orients[b]) row[0]++;
    }
    for (const [k, [a, b]] of Object.entries(pairs)) if (!k.includes('core')) add(`~ ${k}`, a / b);
    const hex = model.pieces.filter((p) => /hexagon (edge|corner)/.test(sort[p.id]));
    const now = (p: (typeof hex)[number]) => inHex(mat3Vec(s.matrix(p.id), p.centre));
    add('hexagon pieces out in pentagons (of 24)', hex.filter((p) => now(p) < 0).length);
    add('hexagon pieces in the other hexagon', hex.filter((p) => 1 - inHex(p.centre) === now(p)).length);
  }
  console.log(`\n${n} turns, power ${power}, pull ${pull}, look ${look}, ${((Date.now() - t0) / 12000).toFixed(1)} s each`);
  for (const [k, v] of Object.entries(rows)) console.log(k.padEnd(44), (v.reduce((a, b) => a + b) / v.length).toFixed(2), '|', v.map((x) => (Number.isInteger(x) ? x : x.toFixed(2))).join(' '));
  console.log('parted least often, of 12 scrambles:', [...parted].sort((a, b) => a[1] - b[1]).slice(0, 6).map(([k, n]) => `${k}: ${n}`).join('; '));
}
