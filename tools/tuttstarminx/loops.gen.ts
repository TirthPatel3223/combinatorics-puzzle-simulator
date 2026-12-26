/**
 * Jumbling sequences that bring the solid back: meet in the middle. Two short sequences that reach the same
 * shape by different ways make a loop (the first, then the second undone).
 *   npx vitest run --config tools/tuttstarminx/vitest.config.ts loops
 */
import { test } from 'vitest';
import { GROUP, TURNS } from '../../src/tuttstarminx/geometry';
import { PIECES, PIECE_KINDS, SHAPES, COLOURED } from '../../src/tuttstarminx/pieces';
import { StarminxState, type Turn } from '../../src/tuttstarminx/state';
import { mat3Mul, mat3Vec, distance, type Mat3 } from '../../src/puzzle/vec';
import { effect } from './algs.gen';

const DEPTH = Number(process.env.DEPTH ?? 4);
const AXES = (process.env.AXES ?? 'A1 A4').split(' ').map((n) => TURNS.indexOf(n as never));

/** Rotations that map each shape to itself. */
const STAB = SHAPES.map((s) => GROUP.filter((g) => distance(mat3Vec(g, s.poly.centroid), s.poly.centroid) < 1e-9));
const key = (m: Mat3) => m.slice(0, 6).map((x) => Math.round(x * 1e4) + 0).join();
const canon = PIECE_KINDS.map(() => new Map<number, string>());
function signature(s: StarminxState): string {
  const parts: string[] = [];
  for (const i of COLOURED) {
    const p = PIECES[i];
    let c = canon[p.shape].get(s.place[i]);
    if (!c) canon[p.shape].set(s.place[i], (c = p.shape + STAB[p.shape].map((g) => key(mat3Mul(s.matrix(i), g))).sort()[0]));
    parts.push(c);
  }
  // A short hash of the sorted list.
  let a = 5381, b = 52711;
  for (const ch of parts.sort().join('|')) (a = (a * 33) ^ ch.charCodeAt(0)), (b = (b * 31) ^ ch.charCodeAt(0));
  return `${a >>> 0}:${b >>> 0}`;
}
export const show = (w: readonly Turn[]) => w.map((t) => { const d = (Math.abs(t.angle) * 180) / Math.PI; return TURNS[t.part] + (Math.abs(d - 120) < 1e-6 ? (t.angle < 0 ? '' : "'") : (t.angle < 0 ? '+' : '-') + d.toFixed(1)); }).join(' ');

test('loops', () => {
  const start = StarminxState.solved();
  const byShape = new Map<string, { w: Turn[]; s: StarminxState }[]>();
  let level = [{ w: [] as Turn[], s: start }];
  const seenStates = new Set<string>([start.place.join()]);
  const put = (x: { w: Turn[]; s: StarminxState }) => {
    const k = signature(x.s);
    const l = byShape.get(k);
    if (l) l.push(x); else byShape.set(k, [x]);
  };
  put(level[0]);
  for (let d = 0; d < DEPTH; d++) {
    const next: typeof level = [];
    for (const { w, s } of level)
      for (const p of AXES) {
        if (w.length && w[w.length - 1].part === p) continue;
        for (const dir of [1, -1] as const)
          for (const t of s.stops(p, dir)) {
            if (Math.abs(t.angle) > Math.PI) continue;
            const n = s.clone();
            n.apply(t);
            const id = n.place.join();
            if (seenStates.has(id)) continue;
            seenStates.add(id);
            const x = { w: [...w, { part: t.part, angle: t.angle }], s: n };
            next.push(x);
            put(x);
          }
      }
    level = next;
    console.log('depth', d + 1, 'states', seenStates.size, 'shapes', byShape.size);
  }
  const jumbled = (w: readonly Turn[]) => w.some((t) => Math.abs(Math.abs(t.angle) - (2 * Math.PI) / 3) > 1e-6);
  const found = new Map<string, Turn[]>();
  for (const list of byShape.values()) {
    if (list.length < 2) continue;
    for (let i = 0; i < Math.min(list.length, 40); i++)
      for (let j = i + 1; j < Math.min(list.length, 40); j++) {
        const w = [...list[i].w, ...list[j].w.slice().reverse().map((t) => ({ part: t.part, angle: -t.angle }))];
        if (!jumbled(w)) continue;
        const s = StarminxState.solved();
        try { for (const t of w) s.apply(t); } catch { continue; }
        if (!s.isInShape() || s.isHome()) continue;
        const e = effect(s);
        const old = found.get(e);
        if (!old || old.length > w.length) found.set(e, w);
      }
  }
  console.log('effects', found.size);
  for (const [e, w] of [...found].sort((x, y) => x[1].length - y[1].length || x[0].length - y[0].length).slice(0, 25)) console.log(show(w).padEnd(60), e);
  console.log('ODD:');
  for (const [e, w] of [...found].filter(([e]) => e.includes('ODD')).sort((x, y) => x[1].length - y[1].length || x[0].length - y[0].length).slice(0, 25)) console.log(show(w).padEnd(60), e);
}, 1800000);
