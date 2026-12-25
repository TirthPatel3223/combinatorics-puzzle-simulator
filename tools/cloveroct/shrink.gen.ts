/**
 * The shortest ways found to part a bar from its tip: random walks that do it, with every turn dropped that is not needed.
 *   SEED=1 PAIR=leaf npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts shrink
 */
import { it } from 'vitest';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { AXIS_NAMES } from '../../src/cloveroct/geometry';
import { seededRng } from '../../src/cloveroct/rng';
import { CloverOctModel, CloverOctState, type Turn } from '../../src/cloveroct/state';
import { dot, normalize } from '../../src/puzzle/vec';

const PAIR = process.env.PAIR ?? 'leaf';
const kind = (i: number) => SHAPES[PIECES[i].shape].name;
const pairs = PIECES.flatMap((p, i) => (kind(i) === `${PAIR} bar` ? PIECES.flatMap((q, j) => (kind(j) === `${PAIR} tip` && dot(normalize(p.center), normalize(q.center)) > 0.95 ? [[i, j] as const] : [])) : []));

it('shrink', () => {
  const t0 = performance.now();
  const model = new CloverOctModel();
  const rng = seededRng(Number(process.env.SEED ?? 1));
  const split = (s: CloverOctState) => pairs.some(([i, j]) => s.deltaMatrix(i).some((v, k) => Math.abs(v - s.deltaMatrix(j)[k]) > 1e-6));
  const works = (turns: Turn[]) => {
    const s = CloverOctState.solved(model);
    return turns.every((t) => s.apply(t)) && split(s);
  };
  const best = new Map<string, number>();
  while (performance.now() - t0 < 40000) {
    const s = CloverOctState.solved(model);
    let turns: Turn[] = [];
    for (let i = 0; i < 250 && !split(s); i++) {
      const free = s.freeAxes();
      const stops = s.stops(free[Math.floor(rng() * free.length)], 1);
      if (!stops.length) continue;
      const { turn } = stops[Math.floor(rng() * stops.length)];
      s.apply(turn, false);
      turns.push(turn);
    }
    if (!split(s)) continue;
    for (let size = 8; size >= 1; size = Math.floor(size / 2)) {
      for (let again = true; again; ) {
        again = false;
        for (let k = turns.length - size; k >= 0; k--) {
          const less = [...turns.slice(0, k), ...turns.slice(k + size)];
          if (works(less)) { turns = less; again = true; }
        }
      }
    }
    // Turns of one disc in a row are one turn.
    const merged: Turn[] = [];
    for (const t of turns) {
      const u = merged[merged.length - 1];
      if (u?.axis === t.axis) merged[merged.length - 1] = { axis: t.axis, angle: (u.angle + t.angle) % (2 * Math.PI), rotId: model.table.mul(t.rotId, u.rotId) };
      else merged.push(t);
    }
    turns = merged;
    const step = CloverOctState.solved(model).stops(0, 1).find((x) => Math.abs(x.angle - 2.3166) < 0.01)!.angle;
    const sum = (a: number) => {
      for (let m = 0; m < 12; m++) for (const q of [m, -m]) for (const h of [0, 1]) if (Math.abs(Math.sin((a - q * step - h * Math.PI) / 2)) < 1e-4) return `${q}s${h ? '+half' : ''}`;
      return '?';
    };
    const st = CloverOctState.solved(model);
    const text = turns.map((t) => { st.apply(t); return `${AXIS_NAMES[t.axis]}(${sum(t.angle)})`; }).join(' ');
    best.set(text, turns.length);
  }
  console.log([...best].sort((a, b) => a[1] - b[1]).slice(0, 4).map(([t, n]) => `${n}: ${t}`).join('\n') || 'none');
}, 80000);
