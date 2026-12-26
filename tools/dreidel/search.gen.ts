/**
 * Finds the algorithms the scramble uses, on the engine itself: short commutators [A, B] with a corner
 * turn in them, whose effect is small and does not reduce to 3x3 moves.
 *
 *   npx vitest run -c tools/dreidel/vitest.config.ts search
 *
 * Prints candidates sorted by how few pieces they move. Pick from the list and paste into
 * src/dreidel/algorithms.ts; tests/dreidel/algorithms.test.ts pins what each one does.
 */
import { it } from 'vitest';
import { CORNERS, LAYER_TURNS } from '../../src/dreidel/geometry';
import { type Notated, formatNotated, turnFor, invertNotated } from '../../src/dreidel/notation';
import { buildModel } from '../../src/dreidel/pieces';
import { DreidelState } from '../../src/dreidel/state';
import { bondsKept, solvedBonds } from '../../src/dreidel/bonds';

const model = buildModel();
const bonds = solvedBonds(model);
const bondsBroken = (st: DreidelState) => bonds.length - bondsKept(bonds, st).all;
const uses60 = (s: readonly Notated[]) => s.some((n) => n.turn.length === 3 && n.degrees === 60);

const KEEP: Notated[] = [
  ...LAYER_TURNS.flatMap((t) => [
    { turn: t, dir: 1 as const, degrees: 90 },
    { turn: t, dir: -1 as const, degrees: 90 },
    { turn: t, dir: 1 as const, degrees: 180 },
  ]),
  ...CORNERS.flatMap((c) => [
    { turn: c.turn, dir: 1 as const, degrees: 120 },
    { turn: c.turn, dir: -1 as const, degrees: 120 },
  ]),
];
const SHIFT: Notated[] = [
  ...KEEP,
  ...CORNERS.flatMap((c) => [
    { turn: c.turn, dir: 1 as const, degrees: 60 },
    { turn: c.turn, dir: -1 as const, degrees: 60 },
  ]),
];

function run(seq: readonly Notated[]): DreidelState {
  const st = DreidelState.solved(model);
  for (const n of seq) st.apply(turnFor(n.turn, n.dir, n.degrees));
  return st;
}
const text = (s: readonly Notated[]) => s.map(formatNotated).join(' ');
const comm = (a: readonly Notated[], b: readonly Notated[]): Notated[] => [...a, ...b, ...invertNotated(a), ...invertNotated(b)];
const hasCorner = (s: readonly Notated[]) => s.some((n) => n.turn.length === 3);
const kindsMoved = (st: DreidelState) => {
  const k: Record<string, number> = {};
  model.pieces.forEach((p, i) => {
    if (st.orient[i] !== 0) k[p.kind] = (k[p.kind] ?? 0) + 1;
  });
  return Object.entries(k).map(([a, b]) => `${a}${b}`).join(',');
};

function search(alphabet: readonly Notated[], pairs: boolean, askew: boolean, maxMoved: number, label: string, flush = false) {
  const seen = new Map<string, { seq: Notated[]; moved: number; kinds: string; askew: number; broken: number }>();
  const singles: Notated[][] = alphabet.map((m) => [m]);
  const doubles: Notated[][] = pairs ? alphabet.flatMap((a) => alphabet.filter((b) => b.turn !== a.turn).map((b) => [a, b])) : [];
  for (const A of [...singles, ...doubles]) {
    for (const B of singles) {
      const seq = comm(A, B);
      if (!hasCorner(seq)) continue;
      const st = run(seq);
      const moved = st.displaced();
      if (moved === 0 || moved > maxMoved) continue;
      const a = st.askew().length;
      if (flush ? !(a === 0 && uses60(seq)) : askew !== a > 0) continue;
      const key = [...st.orient].join(',');
      const old = seen.get(key);
      if (!old || seq.length < old.seq.length) seen.set(key, { seq, moved, kinds: kindsMoved(st), askew: a, broken: bondsBroken(st) });
    }
  }
  // one line per class of effect (same size, same kinds of piece, same shape change)
  const classes = new Map<string, { n: number; best: { seq: Notated[]; moved: number; kinds: string; askew: number; broken: number } }>();
  for (const o of seen.values()) {
    const key = `${o.moved}|${o.askew}|${o.kinds}|${o.broken}`;
    const c = classes.get(key);
    if (!c) classes.set(key, { n: 1, best: o });
    else {
      c.n++;
      if (o.seq.length < c.best.seq.length || (o.seq.length === c.best.seq.length && text(o.seq).length < text(c.best.seq).length)) c.best = o;
    }
  }
  const out = [...classes.values()].sort((p, q) => p.best.moved - q.best.moved || p.best.seq.length - q.best.seq.length);
  console.log(`== ${label}: ${seen.size} distinct effects in ${out.length} classes`);
  for (const { n, best: o } of out.slice(0, 40)) console.log(`${String(o.moved).padStart(3)} moved, ${String(o.askew).padStart(3)} askew, ${String(o.broken).padStart(3)} broken, len ${String(o.seq.length).padStart(2)} x${String(n).padStart(4)}  ${o.kinds.padEnd(30)} ${text(o.seq)}`);
}

const WHICH = process.env.SEARCH ?? 'keep1,shift1';

it('searches shape-keeping algorithms', () => {
  if (WHICH.includes('keep1')) search(KEEP, false, false, 40, 'keep, [A,B] singles');
  if (WHICH.includes('keep2')) search(KEEP, true, false, 30, 'keep, [AA,B] pairs');
}, 900000);

it('searches shape-shifting algorithms', () => {
  if (WHICH.includes('shift1')) search(SHIFT, false, true, 60, 'shift, [A,B] singles');
  if (WHICH.includes('flush1')) search(SHIFT, false, false, 200, 'flush, [A,B] singles', true);
  if (WHICH.includes('flush2')) search(SHIFT, true, false, 200, 'flush, [AA,B] pairs', true);
  if (WHICH.includes('shift2')) search(SHIFT, true, true, 50, 'shift, [AA,B] pairs');
}, 900000);
