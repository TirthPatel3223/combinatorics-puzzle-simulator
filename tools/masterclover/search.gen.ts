/**
 * Searches for jumbling sequences that leave the cube shape and come back to it, and reports what
 * they do to the pieces. The scramble's jumble blocks are chosen from this output.
 *
 *   npx vitest run -c tools/masterclover/vitest.config.ts search --disableConsoleIntercept
 */

import { it } from 'vitest';
import { CUT_COUNT, cutLayer } from '../../src/masterclover/geometry';
import { formatMove, invertMove, nameTurn, type Move } from '../../src/masterclover/notation';
import { PIECES, SHAPES } from '../../src/masterclover/pieces';
import { MasterCloverModel, MasterCloverState, type Turn, type TurnDir, invertTurn } from '../../src/masterclover/state';

const model = new MasterCloverModel();
const dist2 = (a: readonly number[], b: readonly number[]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** The home position a piece now occupies (cube shape only). */
function slot(st: MasterCloverState, piece: number): number {
  const c = st.center(piece);
  for (let j = 0; j < PIECES.length; j++) {
    if (PIECES[j].shape === PIECES[piece].shape && dist2(c, PIECES[j].center) < 1e-6) return j;
  }
  throw new Error('piece not on a home slot');
}

/** Orbits of home positions under the cube-shape (180°) turns. */
function halfTurnOrbits(): number[] {
  const parent = PIECES.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const solved = MasterCloverState.solved(model);
  for (let cut = 0; cut < CUT_COUNT; cut++) {
    const half = solved.stops(cut, 1).find((s) => s.isHalf)!;
    const st = solved.clone();
    st.apply(half.turn);
    for (let i = 0; i < PIECES.length; i++) parent[find(i)] = find(slot(st, i));
  }
  return PIECES.map((_, i) => find(i));
}

interface Step {
  readonly turn: Turn;
  readonly move: Move;
}

function stepsFrom(st: MasterCloverState): Step[] {
  const out: Step[] = [];
  for (const cut of st.freeCuts()) {
    for (const stop of st.stops(cut, 1)) {
      const signed: TurnDir = stop.angle > Math.PI + 1e-6 ? -1 : 1;
      out.push({ turn: stop.turn, move: nameTurn(st, stop.turn, signed) });
    }
  }
  return out;
}

it('finds jumbling blocks', () => {
  const orbit = halfTurnOrbits();
  const sizes = new Map<string, number[]>();
  for (let i = 0; i < PIECES.length; i++) {
    const name = SHAPES[PIECES[i].shape].name;
    const per = new Map<number, number>();
    PIECES.forEach((p, j) => {
      if (p.shape === PIECES[i].shape) per.set(orbit[j], (per.get(orbit[j]) ?? 0) + 1);
    });
    sizes.set(name, [...per.values()]);
  }
  console.log('180° orbits per shape', JSON.stringify([...sizes]));

  const solved = MasterCloverState.solved(model);
  const found = new Map<string, { text: string; moved: number; cross: number; kinds: string }>();
  const firsts = stepsFrom(solved).filter(
    (s) => s.move.kind === 'jumble' && (s.move.cut === 0 || s.move.cut === 12),
  );

  const record = (st: MasterCloverState, path: Step[]) => {
    let moved = 0;
    let cross = 0;
    const kinds: Record<string, number> = {};
    const effect: string[] = [];
    for (let i = 0; i < PIECES.length; i++) {
      const j = slot(st, i);
      if (j === i) continue;
      moved++;
      if (orbit[i] !== orbit[j]) cross++;
      const name = SHAPES[PIECES[i].shape].name;
      kinds[name] = (kinds[name] ?? 0) + 1;
      effect.push(`${i}>${j}`);
    }
    const key = effect.join(',');
    const prev = found.get(key);
    if (!prev || prev.text.split(' ').length > path.length) {
      found.set(key, { text: path.map((p) => formatMove(p.move)).join(' '), moved, cross, kinds: JSON.stringify(kinds) });
    }
  };

  // Conjugates X Y M Y' X': two jumbles, any middle move, then the jumbles undone.
  for (const x of firsts) {
    const a = solved.clone();
    a.apply(x.turn, false);
    for (const y of stepsFrom(a)) {
      if (y.move.kind !== 'jumble' || y.turn.cut === x.turn.cut) continue;
      const b = a.clone();
      b.apply(y.turn, false);
      for (const m of stepsFrom(b)) {
        if (m.turn.cut === y.turn.cut) continue;
        const st = b.clone();
        st.apply(m.turn, false);
        const back = [y, x].map((q) => ({ turn: invertTurn(model, q.turn), move: invertMove(q.move) }));
        let ok = true;
        for (const q of back) ok = ok && st.apply(q.turn);
        if (ok && st.isCubeShape()) record(st, [x, y, m, ...back]);
      }
    }
  }

  const all = [...found.values()];
  const crossing = all.filter((f) => f.cross > 0);
  console.log('cube-shape results:', all.length, 'that move pieces between 180° orbits:', crossing.length);
  const byKind = new Map<string, { text: string; moved: number; cross: number; kinds: string }>();
  for (const f of crossing.sort((a, b) => a.text.length - b.text.length)) {
    const k = `${f.moved}/${f.cross}/${f.kinds}/${f.text.split(' ').length}`;
    if (!byKind.has(k)) byKind.set(k, f);
  }
  for (const f of byKind.values()) console.log(`${f.text.padEnd(24)} moved ${f.moved} cross ${f.cross} ${f.kinds}`);
  void cutLayer;
}, 600_000);
