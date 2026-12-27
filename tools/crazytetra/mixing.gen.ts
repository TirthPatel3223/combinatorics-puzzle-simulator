/**
 * How well scrambles mix, against a very long random walk: fit-out/crazytetra/mixing.txt. SEEDS scrambles a puzzle.
 * share home / together: pieces in their own place, and neighbours still side by side. places: over all scrambles, the share of the
 * (piece, place, turn) combinations the long walk ever reaches that the scrambles reached as well. far: how far the scrambles' spread over
 * places is from the walk's, 0 = the same, beside what two halves of the walk differ by.
 *   npx vitest run --config tools/crazytetra/vitest.config.ts tools/crazytetra/mixing.gen.ts
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { CRAZY_TETRAS } from '../../src/assorted/families/crazytetra';
import { Model } from '../../src/assorted/model';
import { homeShare, kindsOf, pairShares, scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';

mkdirSync('fit-out/crazytetra', { recursive: true });
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const ids = ASSORTED.filter((p) => p.id in CRAZY_TETRAS && (!env.ONLY || env.ONLY.split(',').includes(p.id))).map((p) => [p.id] as const);
it.each(ids)('%s', (id) => {
  const model = new Model(specOf(id));
  const n = Number(env.SEEDS ?? 400);
  const { grips } = model.spec;
  const kinds = kindsOf(model);
  type Tally = Map<string, number>;
  const add = (t: Tally, st: State) => model.pieces.forEach((_, i) => t.set(`${i}:${st.orientation(i)}`, (t.get(`${i}:${st.orientation(i)}`) ?? 0) + 1));
  const far = (a: Tally, b: Tally, na: number, nb: number) => [...new Set([...a.keys(), ...b.keys()])].reduce((s, k) => s + Math.abs((a.get(k) ?? 0) / na - (b.get(k) ?? 0) / nb), 0) / 2 / model.pieces.length;
  const rng = seededRng(77);
  const walk: Tally[] = [new Map(), new Map()];
  const free = grips.map(() => 0);
  const walks: number[][] = [[], []];
  const st = State.solved(model);
  const STEPS = 40 * n;
  for (let k = 0; k < STEPS; k++) {
    grips.forEach((_, g) => (free[g] += st.canTurn(g) ? 1 : 0));
    const able = grips.map((_, g) => g).filter((g) => st.canTurn(g));
    st.apply(st.step(able[Math.floor(rng() * able.length)], rng() < 0.5 ? 1 : -1), false);
    // Every 20th state is counted: those close together are alike.
    if (k % 20 === 19) {
      add(walk[Math.floor(k / 20) % 2], st);
      walks[0].push(homeShare(st));
      walks[1].push(mean(pairShares(st).map((p) => p.share)));
    }
  }
  const seen: Tally = new Map();
  const used = grips.map(() => 0);
  const [home, near, turns]: number[][] = [[], [], []];
  for (let s = 0; s < n; s++) {
    const sc = scramble(model, seededRng(s));
    const end = State.solved(model);
    for (const t of sc.turns) (end.apply(t, false), used[t.grip]++);
    add(seen, end);
    home.push(homeShare(end));
    near.push(mean(pairShares(end).map((p) => p.share)));
    turns.push(sc.turns.length);
  }
  const all: Tally = new Map(walk[0]);
  for (const [k, v] of walk[1]) all.set(k, (all.get(k) ?? 0) + v);
  const half = STEPS / 40;
  appendFileSync('fit-out/crazytetra/mixing.txt', `${id}: ${model.pieces.length} pieces, ${new Set(kinds).size} kinds; ${mean(turns).toFixed(1)} turns; home ${mean(home).toFixed(3)} (walk ${mean(walks[0]).toFixed(3)}); together ${mean(near).toFixed(3)} (walk ${mean(walks[1]).toFixed(3)}); places ${([...all.keys()].filter((k) => seen.has(k)).length / all.size).toFixed(3)} of ${all.size}; far ${far(seen, all, n, 2 * half).toFixed(3)} (walk's halves ${far(walk[0], walk[1], half, half).toFixed(3)}); turns ${grips.map((g, i) => `${g.name} ${(used[i] / n).toFixed(1)}, free ${((100 * free[i]) / STEPS).toFixed(0)}%`).join('; ')}\n`);
}, 300000);
