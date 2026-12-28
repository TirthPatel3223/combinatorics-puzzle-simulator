/**
 * What a scramble does to each kind of piece, next to plain random turns of the same length:
 *   LIM_ID=limcube-3x3-mixup-ultimate LIM_SEEDS=30 npx vitest run -c tools/limcube-master/vitest.config.ts kinds
 */
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { mixing, neighboursOf } from '../../src/mixup/mixing';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { rotateVec3 } from '../../src/mixup/orient';

const ID = process.env.LIM_ID ?? 'limcube-3x3-mixup-ultimate';
const SEEDS = Number(process.env.LIM_SEEDS ?? 30);
type Turner = (s: MixupState, seed: number) => number;

const random = (count: number, slices?: RegExp): Turner => (s, seed) => {
  const rng = mulberry32(seed);
  for (let n = 0, last = ''; n < count; ) {
    const free = s.legalSlices().filter((x) => x.id !== last && (!slices || slices.test(x.id)));
    const t = free[Math.floor(rng() * free.length)];
    s.turn(t.id, 1 + Math.floor(rng() * (t.stepOrder - 1)));
    last = t.id;
    n++;
  }
  return count;
};

it('measures every kind of piece', () => {
  const runs: [string, Turner][] = [
    ['the scramble', (s, seed) => scrambleMixup(s, undefined, seed).length],
    ['20 random', random(20)],
    ['54 random', random(54)],
    ['54 random, outer layers only', random(54, /^[UDLRFB]$/)],
  ];
  for (const [name, run] of runs) {
    const joined = new Map<string, [number, number]>();
    const worst = { joined: 0, chunk: 0, face: 0 };
    const home = new Map<string, number>();
    const swapped = new Map<string, number>();
    let turns = 0;
    let askew = 0;
    for (let k = 1; k <= SEEDS; k++) {
      const s = MixupState.solved(getMixupSpec(ID));
      const at = s.pieces.map((p) => p.poly.centroid);
      turns += run(s, k * 7_368_787);
      const m = mixing(s);
      worst.joined = Math.max(worst.joined, m.joined);
      worst.chunk = Math.max(worst.chunk, m.chunk);
      worst.face = Math.max(worst.face, m.calmestFace);
      for (const n of neighboursOf(s)) {
        const key = [s.pieces[n.a].kind, s.pieces[n.b].kind].sort().join('+');
        const v = joined.get(key) ?? [0, 0];
        v[1]++;
        if (s.getOrientationIndex(n.a) === s.getOrientationIndex(n.b)) v[0]++;
        joined.set(key, v);
      }
      s.pieces.forEach((p, i) => {
        const mat = s.getPieceMatrix(i);
        if (s.getOrientationIndex(i) === 0) home.set(p.kind, (home.get(p.kind) ?? 0) + 1);
        if (mat.some((x) => Math.abs(x - Math.round(x)) > 1e-6)) askew++;
        const c = rotateVec3(mat, p.poly.centroid);
        const len = Math.hypot(...c);
        const j = at.findIndex((a) => (a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) / (len * Math.hypot(...a)) > Math.cos(0.03));
        if (j >= 0 && s.pieces[j].kind !== p.kind) swapped.set(`${p.kind} in ${s.pieces[j].kind}`, (swapped.get(`${p.kind} in ${s.pieces[j].kind}`) ?? 0) + 1);
      });
    }
    const per = (m: Map<string, number>) => [...m].map(([k, v]) => `${k} ${(v / SEEDS).toFixed(1)}`).join(', ') || 'none';
    console.log(
      `== ${name}: ${(turns / SEEDS).toFixed(0)} turns, askew ${(askew / SEEDS).toFixed(0)}, worst joined ${worst.joined.toFixed(3)} chunk ${worst.chunk.toFixed(2)} face ${worst.face.toFixed(2)}\n` +
        `   joined: ${[...joined].map(([k, [a, b]]) => `${k} ${((100 * a) / b).toFixed(1)}%`).join(', ')}\n   at home: ${per(home)}\n   in another kind's place: ${per(swapped)}`,
    );
  }
});
