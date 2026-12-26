import { describe, expect, it } from 'vitest';
import { CENTER_DIST, INNER_RADIUS, OUTER_RADIUS, TIMING } from '../../src/curvydino4/config';
import {
  AXES, AXIS_COUNT, AXIS_FACES, CUT_CENTERS, EDGE_NEIGHBOURS, FACE_NORMAL, LAYERS, type Layer, type Move, carries, invertMove, levelOf,
} from '../../src/curvydino4/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/curvydino4/notation';
import { COUNT, MOVING_COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT } from '../../src/curvydino4/pieces';
import { scrambleMoves, seeded } from '../../src/curvydino4/scramble';
import { DinominxState } from '../../src/curvydino4/state';
import { EXAMPLES } from '../../src/curvydino4/ui/panel';
import { MoveHistory } from '../../src/puzzle/history';
import { type Vec3, axisAngleMat3, dot, length, mat3Vec, sub } from '../../src/puzzle/vec';

const run = (moves: readonly Move[]): DinominxState => {
  const s = DinominxState.solved();
  for (const m of moves) s.apply(m);
  return s;
};
const signature = (s: DinominxState): string => PIECES.map((_, i) => s.poseIndex(i)).join(',');
const SOLVED = signature(DinominxState.solved());
const disturbed = (s: DinominxState) => PIECE_KINDS.map((k) => PIECES.filter((p, i) => p.kind === k && s.poseIndex(i) !== 0).length);

/** Points of the solid on a grid, by the set of layers they lie in ("3:2,7:1"). */
const STEP = 0.035;
const REACH = Math.ceil(1.26 / STEP);
const SIDE = 2 * REACH + 1;
const at = (i: number): Vec3 => [
  (Math.floor(i / (SIDE * SIDE)) - REACH) * STEP,
  ((Math.floor(i / SIDE) % SIDE) - REACH) * STEP,
  ((i % SIDE) - REACH) * STEP,
];
const regions: Map<string, number[]> = (() => {
  const out = new Map<string, number[]>();
  for (let i = 0; i < SIDE ** 3; i++) {
    const p = at(i);
    if (FACE_NORMAL.some((n) => dot(n, p) > 1)) continue;
    const key = AXES.flatMap((_, a) => (levelOf(p, a) ? [`${a}:${levelOf(p, a)}`] : [])).join();
    const list = out.get(key);
    if (list) list.push(i);
    else out.set(key, [i]);
  }
  return out;
})();
const keyOf = (s: DinominxState, piece: number) => AXES.flatMap((_, a) => (s.level(piece, a) ? [`${a}:${s.level(piece, a)}`] : [])).join();

describe('geometry', () => {
  it('has outer spheres that just touch, and inner ones that reach only their three neighbours', () => {
    expect(AXIS_COUNT).toBe(20);
    for (let a = 0; a < 20; a++) {
      expect(EDGE_NEIGHBOURS[a]).toHaveLength(3);
      for (let b = 0; b < 20; b++) {
        if (a === b) continue;
        const d = length(sub(CUT_CENTERS[a], CUT_CENTERS[b]));
        if (EDGE_NEIGHBOURS[a].includes(b)) {
          expect(d).toBeCloseTo(2 * OUTER_RADIUS, 10);
          expect(d).toBeLessThan(2 * INNER_RADIUS);
        } else {
          expect(d).toBeGreaterThan(2 * INNER_RADIUS);
        }
      }
    }
    expect(CENTER_DIST).toBeGreaterThan(1.258);
  });

  it('is cut by the spheres into exactly the listed pieces, each in one part', () => {
    const solved = DinominxState.solved();
    expect(new Set(regions.keys())).toEqual(new Set(PIECES.map((_, i) => keyOf(solved, i))));
    expect(regions.size).toBe(PIECE_COUNT);
    // A flood fill: the two sides of an edge piece and the three arms of a star meet inside.
    for (const [key, cells] of regions) {
      const left = new Set(cells);
      let largest = 0;
      while (left.size) {
        const stack = [left.values().next().value!];
        left.delete(stack[0]);
        let size = 0;
        while (stack.length) {
          const c = stack.pop()!;
          size++;
          for (const d of [1, -1, SIDE, -SIDE, SIDE * SIDE, -SIDE * SIDE]) if (left.delete(c + d)) stack.push(c + d);
        }
        largest = Math.max(largest, size);
      }
      // Stray grid points in the thin tips do not count.
      expect(largest / cells.length, key).toBeGreaterThan(0.97);
    }
  });

  it('has no stop but a third of a turn: any other angle blocks the neighbours', () => {
    const TOL = 0.012;
    const crosses = (axis: number, radius: number, turned: Layer, angle: number): boolean => {
      const m = axisAngleMat3(AXES[0], angle);
      const c = CUT_CENTERS[axis];
      for (const [key, cells] of regions) {
        const level = Number(/(?:^|,)0:(\d)/.exec(key)?.[1] ?? 0) as 0 | 1 | 2;
        if (!carries(turned, level)) continue;
        let inside = false;
        let outside = false;
        for (const i of cells) {
          const d = length(sub(mat3Vec(m, at(i)), c)) - radius;
          if (d < -TOL) inside = true;
          else if (d > TOL) outside = true;
          if (inside && outside) return true;
        }
      }
      return false;
    };
    for (const n of EDGE_NEIGHBOURS[0]) {
      for (const layer of LAYERS) {
        expect(crosses(n, INNER_RADIUS, layer, (2 * Math.PI) / 3)).toBe(false);
        expect(crosses(n, OUTER_RADIUS, layer, (2 * Math.PI) / 3)).toBe(false);
      }
      for (let deg = 5; deg < 120; deg += 5) {
        const angle = (deg * Math.PI) / 180;
        for (const layer of LAYERS) expect(crosses(n, INNER_RADIUS, layer, angle), `${layer} ${deg}`).toBe(true);
        // Outer layers only touch, so turning one never blocks the next one's outer layer; an inner layer does.
        expect(crosses(n, OUTER_RADIUS, 'outer', angle)).toBe(false);
        expect(crosses(n, OUTER_RADIUS, 'inner', angle)).toBe(true);
      }
    }
  }, 120_000);
});

describe('pieces', () => {
  it('has 130 moving pieces, the core, and 26 stickers on every face', () => {
    expect(COUNT).toEqual({ corner: 20, wing: 60, edge: 30, star: 20, core: 1 });
    expect(MOVING_COUNT).toBe(130);
    expect(STICKER_COUNT).toBe(312);
    for (let f = 0; f < 12; f++) {
      expect(PIECE_KINDS.map((k) => PIECES.filter((p) => p.kind === k && p.faces.includes(f)).length)).toEqual([5, 10, 5, 5, 1]);
    }
  });

  it('carries the right pieces with each layer, before and after a scramble', () => {
    const mixed = run(scrambleMoves(seeded(3)));
    for (const s of [DinominxState.solved(), mixed]) {
      for (let axis = 0; axis < 20; axis++) {
        const kinds = (layer: Layer) => PIECE_KINDS.map((k) => s.members({ axis, layer }).filter((i) => PIECES[i].kind === k).length);
        expect(kinds('outer')).toEqual([1, 3, 0, 0, 0]);
        expect(kinds('inner')).toEqual([0, 3, 3, 1, 0]);
        expect(kinds('both')).toEqual([1, 6, 3, 1, 0]);
      }
    }
    // The pieces still fill every place once.
    expect(new Set(PIECES.map((_, i) => keyOf(mixed, i)))).toEqual(new Set(regions.keys()));
  });
});

describe('moves', () => {
  it('has turns of order 3, and both layers together equal one after the other', () => {
    for (let axis = 0; axis < 20; axis++) {
      for (const layer of LAYERS) {
        const m: Move = { axis, layer, k: 1 };
        expect(signature(run([m]))).not.toBe(SOLVED);
        expect(signature(run([m, m]))).toBe(signature(run([invertMove(m)])));
        expect(signature(run([m, m, m]))).toBe(SOLVED);
      }
      expect(signature(run(parseSequence('Aw')))).toBe(signature(run(parseSequence('A 2A'))));
    }
  });

  it('turns clockwise: A brings the sticker of its first face to the next one clockwise', () => {
    const s = run([{ axis: 0, layer: 'outer', k: 1 }]);
    const [f, g, h] = AXIS_FACES[0];
    // Seen from outside the corner, f -> t is clockwise when n_f x n_t points inwards.
    const t = s.spot(0, f);
    expect([g, h]).toContain(t);
    const [a, b] = [FACE_NORMAL[f], FACE_NORMAL[t]];
    const cross: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    expect(dot(cross, AXES[0])).toBeLessThan(0);
  });

  it('commutes exactly where the layers share no pieces', () => {
    const same = (x: string, y: string) => signature(run(parseSequence(`${x} ${y}`))) === signature(run(parseSequence(`${y} ${x}`)));
    expect(EDGE_NEIGHBOURS[0]).toContain(1);
    expect(same('A', 'B')).toBe(true);
    expect(same('A', '2A')).toBe(true);
    expect(same('A', '2B')).toBe(false);
    expect(same('2A', '2B')).toBe(false);
    expect(EDGE_NEIGHBOURS[0]).not.toContain(2);
    expect(same('2A', '2C')).toBe(true);
  });

  it('never moves the core or takes a corner or star off its place', () => {
    const s = run(scrambleMoves(seeded(9)));
    PIECES.forEach((p, i) => {
      if (p.kind === 'core') expect(s.poseIndex(i)).toBe(0);
      if (p.kind === 'corner') expect(s.level(i, p.outer[0])).toBe(2);
      if (p.kind === 'star') expect(s.level(i, p.inner[0])).toBe(1);
    });
  });

  it('does what the panel says its examples do', () => {
    // corners, wings, edges, stars, core
    expect(EXAMPLES.map((e) => disturbed(run(parseSequence(e.text))))).toEqual([
      [0, 3, 0, 0, 0],
      [0, 0, 3, 0, 0],
      [2, 10, 5, 2, 0],
    ]);
  });

  it('undoes and redoes through the history', () => {
    const h = new MoveHistory<Move>(invertMove);
    const s = DinominxState.solved();
    const moves = scrambleMoves(seeded(5), 40);
    for (const m of moves) {
      h.push(m);
      s.apply(m);
    }
    const mixed = signature(s);
    for (let i = 0; i < 40; i++) s.apply(h.undo()!);
    expect(s.isSolved()).toBe(true);
    for (let i = 0; i < 40; i++) s.apply(h.redo()!);
    expect(signature(s)).toBe(mixed);
  });
});

describe('notation', () => {
  it('round-trips every move and reads groups', () => {
    for (let axis = 0; axis < 20; axis++) {
      for (const layer of LAYERS) for (const k of [1, -1] as const) expect(parseSequence(formatMove({ axis, layer, k }))).toEqual([{ axis, layer, k }]);
    }
    const text = (t: string) => parseSequence(t).map(formatMove).join(' ');
    expect(text("A2 2B2' (A B)2 [C, 2D] (A 2B')'")).toBe("A' 2B A B A B C 2D C' 2D' 2B A'");
    expect(text('(A B) 2C')).toBe('A B 2C');
    expect(text('(A B)2C')).toBe('A B 2C');
    for (const bad of ['U', 'a', '3A', '2Aw', '(A', 'A)', 'A+', 'A, B']) expect(() => parseSequence(bad), bad).toThrow();
  });
});

describe('scramble', () => {
  it('is deterministic, replays from its own text and undoes to solved', () => {
    const a = scrambleMoves(seeded(11));
    expect(a).toEqual(scrambleMoves(seeded(11)));
    expect(a).toHaveLength(TIMING.scrambleTurns);
    const text = a.map(formatMove).join(' ');
    expect(signature(run(parseSequence(text)))).toBe(signature(run(a)));
    expect(run(a).isSolved()).toBe(false);
    expect(signature(run([...a, ...invertSequence(a)]))).toBe(SOLVED);
  });

  it('deals the 40 layers evenly, so no part of the puzzle is left out', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const times = new Map<string, number>();
      for (const m of scrambleMoves(seeded(seed))) times.set(m.axis + m.layer, (times.get(m.axis + m.layer) ?? 0) + 1);
      expect(times.size).toBe(40);
      expect(Math.min(...times.values())).toBeGreaterThanOrEqual(2);
    }
  });

  it('never repeats a layer that nothing has touched since', () => {
    const moves = scrambleMoves(seeded(4), 2000);
    moves.forEach((m, i) => {
      for (let j = i - 1; j >= 0; j--) {
        const same = moves[j].axis === m.axis && moves[j].layer === m.layer;
        expect(same).toBe(false);
        if (EDGE_NEIGHBOURS[m.axis].includes(moves[j].axis) && !(m.layer === 'outer' && moves[j].layer === 'outer')) break;
      }
    });
  });
});
