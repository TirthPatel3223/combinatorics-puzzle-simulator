/**
 * Do the scrambles of the big bandaged cubes reach everything? Over many seeds: which turns are played, and which pieces that
 * a long free walk can move are moved by the scrambles. Writes fit-out/bandaged/bigreach.txt.
 *   N=40 ONLY=id,id npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/bigreach.gen.ts
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/bandaged/model';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { mulberry32, scramble, togetherness } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
import type { BandagedId } from '../../src/bandaged/ids';
import { shapeOf } from './shape';

const OUT = 'fit-out/bandaged/bigreach.txt';
const IDS: BandagedId[] = [
  'cubetwist-4x4-wall-cube', 'cubetwist-4x4-b234', 'cubetwist-4x4-b334', 'cubetwist-4x4-b443a', 'cubetwist-4x4-b244',
  'cubetwist-bandaged-revenge-3', 'calvins-dia-cube-4x4', 'calvins-burr-cube-5', 'calvins-master-6x6-ai-bandage',
];
const only = env.ONLY?.split(',');
const ids = IDS.filter((id) => !only || only.includes(id));
mkdirSync('fit-out/bandaged', { recursive: true });
writeFileSync(OUT, '');

it.each(ids)('%s', (id) => {
  const model = new Model(specOf(id));
  const shape = shapeOf(model);
  const rng = mulberry32(11);
  const home = shape(State.solved(model)).list;
  const vis = model.pieces.flatMap((p, i) => (p.hidden ? [] : [i]));
  /** Has this piece left its place, or turned in it? */
  const off = (s: State, list: readonly string[], i: number) => list[i] !== home[i] || s.at[i] !== 0;

  // What can move at all, from a walk of 20000 free turns.
  const can = new Set<number>();
  const walkGrips = new Set<number>();
  let s = State.solved(model);
  let last = -1;
  for (let i = 0; i < 20000; i++) {
    let free = [...s.free()].filter((g) => g !== last);
    if (!free.length) free = [...s.free()];
    const g = free[Math.floor(rng() * free.length)];
    const stops = s.stops(g);
    s.apply({ grip: g, steps: stops[Math.floor(rng() * stops.length)] }, false);
    walkGrips.add(g);
    last = g;
    if (i % 25 === 0) {
      const { list } = shape(s);
      for (const p of vis) if (off(s, list, p)) can.add(p);
      if (i % 2000 === 1999) s = State.solved(model);
    }
  }

  const N = Number(env.N ?? 40);
  const moved = vis.map(() => 0);
  const used = new Map<number, number>();
  let [min, max, sum, tog, worstTog, ms, open] = [Infinity, 0, 0, 0, 0, 0, Infinity];
  for (let k = 0; k < N; k++) {
    const t0 = performance.now();
    const turns = scramble(model, rng);
    ms = Math.max(ms, performance.now() - t0);
    s = State.solved(model);
    for (const t of turns) {
      if (!s.apply(t)) throw new Error(`blocked ${formatTurn(model, t)}`);
      used.set(t.grip, (used.get(t.grip) ?? 0) + 1);
    }
    const { list } = shape(s);
    vis.forEach((p, j) => { if (off(s, list, p)) moved[j]++; });
    [min, max, sum] = [Math.min(min, turns.length), Math.max(max, turns.length), sum + turns.length];
    const now = togetherness(s);
    [tog, worstTog, open] = [tog + now, Math.max(worstTog, now), Math.min(open, [...s.free()].length)];
    // Listed, read back and undone.
    const read = parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' '));
    const again = State.solved(model);
    for (const t of read) if (!again.apply(t)) throw new Error('the list cannot be played');
    if (again.key() !== s.key()) throw new Error('the list says something else');
    for (const t of [...turns].reverse()) if (!s.apply(s.inverse(t))) throw new Error('undo blocked');
    if (!s.isSolved()) throw new Error('undo does not end solved');
  }
  const names = (set: Iterable<number>) => [...set].sort((a, b) => a - b).map((g) => model.spec.grips[g].name).join(' ');
  const never = names([...walkGrips].filter((g) => !used.has(g)));
  const stuck = vis.filter((p, j) => can.has(p) && !moved[j]).length;
  const least = Math.min(...vis.flatMap((p, j) => (can.has(p) ? [moved[j] / N] : [])));
  appendFileSync(OUT, `${id.padEnd(32)} len ${min}/${Math.round(sum / N)}/${max} ms ${Math.round(ms)} | pieces ${vis.length}, ${can.size} can move, ${stuck} never scrambled, least-moved ${least.toFixed(2)} | turns a walk uses ${walkGrips.size}, scrambles ${used.size}, missing: ${never || 'none'} | together ${(tog / N).toFixed(2)} worst ${worstTog.toFixed(2)} | open at least ${open}\n`);
});
