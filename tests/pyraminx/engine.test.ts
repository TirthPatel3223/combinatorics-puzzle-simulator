import { describe, expect, it } from 'vitest';
import { LAYER_CUT, TIP_CUT, GROUP_SIZE, type Move, VERTICES, carries, invertMove } from '../../src/pyraminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/pyraminx/notation';
import { partAt } from '../../src/pyraminx/pick';
import { COUNT, PIECES, PIECE_COUNT, STICKER_COUNT, allCells } from '../../src/pyraminx/pieces';
import { PyraminxState } from '../../src/pyraminx/state';
import { EXAMPLES } from '../../src/pyraminx/ui/panel';
import { dot } from '../../src/puzzle/vec';

const run = (text: string, state = PyraminxState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};

/** How many pieces of each kind a sequence moves to another place, and how many it only turns. */
function effect(text: string) {
  const s = run(text);
  const moved: Record<string, number> = {};
  const turned: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    if (p.kind === 'core' || s.poseIndex(i) === 0) return;
    const q = s.point(i);
    const away = Math.hypot(q[0] - p.rep[0], q[1] - p.rep[1], q[2] - p.rep[2]) > 1e-6;
    const into = away ? moved : turned;
    into[p.kind] = (into[p.kind] ?? 0) + 1;
  });
  return { moved, turned };
}

function order(text: string): number {
  const moves = parseSequence(text);
  const s = run(text);
  let n = 1;
  for (; !s.isSolved(); n++) for (const m of moves) s.apply(m);
  return n;
}

describe('pieces', () => {
  it('cuts the tetrahedron into 4 tips, 4 axial pieces, 6 edges and a core, with 9 stickers a face', () => {
    expect(allCells()).toHaveLength(15);
    for (const kind of ['tip', 'axial', 'edge', 'core'] as const) {
      expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    }
    expect(STICKER_COUNT).toBe(36);
    for (let f = 0; f < 4; f++) {
      const on = PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f);
      expect(on).toHaveLength(9);
      // nine equal triangles: the cuts are at exactly a third and two thirds
      for (const s of on) expect(s.polygon).toHaveLength(3);
      const sides = on.flatMap((s) => s.polygon.map((a, i) => Math.hypot(...a.map((v, k) => v - s.polygon[(i + 1) % 3][k]))));
      for (const side of sides) expect(side).toBeCloseTo((2 * Math.sqrt(6)) / 3, 6);
    }
  });

  it('fills the whole tetrahedron', () => {
    const volume = PIECES.reduce((v, p) => v + p.poly.volume, 0);
    const edge = 2 * Math.sqrt(6);
    expect(volume).toBeCloseTo(edge ** 3 / (6 * Math.SQRT2), 6);
  });

  it('has no piece straddling a cut', () => {
    for (const piece of PIECES) {
      VERTICES.forEach((v) => {
        for (const cut of [LAYER_CUT, TIP_CUT]) {
          const heights = piece.poly.vertices.map((p) => dot(v.dir, p) - cut);
          expect(Math.min(...heights) > -1e-7 || Math.max(...heights) < 1e-7).toBe(true);
        }
      });
    }
  });
});

describe('turns', () => {
  const all: Move[] = [0, 1, 2, 3].flatMap((v) => [false, true].flatMap((tip) => [1, -1].map((k) => ({ v, tip, k: k as 1 | -1 }))));

  it('carries five pieces on a layer turn and one on a tip turn', () => {
    const s = PyraminxState.solved();
    for (const m of all) expect(s.members(m)).toHaveLength(m.tip ? 1 : 5);
  });

  it('keeps every piece on a home place, whatever is turned', () => {
    const s = PyraminxState.solved();
    let seed = 7;
    for (let i = 0; i < 500; i++) {
      seed = (seed * 48271) % 2147483647;
      s.apply(all[seed % all.length]);
    }
    for (let i = 0; i < PIECE_COUNT; i++) {
      const p = s.point(i);
      expect(PIECES.filter((q) => Math.hypot(q.rep[0] - p[0], q.rep[1] - p[1], q.rep[2] - p[2]) < 1e-6)).toHaveLength(1);
      expect(s.poseIndex(i)).toBeLessThan(GROUP_SIZE);
    }
  });

  it('undoes each turn, and three of a kind are nothing', () => {
    for (const m of all) {
      const s = PyraminxState.solved();
      s.apply(m);
      expect(s.isSolved()).toBe(false);
      s.apply(invertMove(m));
      expect(s.isSolved()).toBe(true);
      for (let i = 0; i < 3; i++) s.apply(m);
      expect(s.isSolved()).toBe(true);
    }
  });

  it('turns U clockwise as seen from the U vertex: the front face goes to the left', () => {
    // seen from above with F towards the viewer, clockwise takes +z to -x
    const s = run('U');
    const front = PIECES.findIndex((p) => p.kind === 'axial' && p.layers[0] === 0);
    const sticker = PIECES[front].stickers.find((st) => st.face === 3)!;
    const [x, , z] = sticker.polygon.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3, a[2] + p[2] / 3], [0, 0, 0]);
    const m = s.pose(front);
    expect(m[0] * x + m[2] * z).toBeLessThan(0);
  });

  it('counts the stickers out of place', () => {
    expect(PyraminxState.solved().wrongStickers()).toBe(0);
    expect(run('u').wrongStickers()).toBe(3);
    expect(run('U').wrongStickers()).toBe(12);
  });

  it('does what the panel examples say', () => {
    const [sledgehammer, sexy, flip, tips] = EXAMPLES.map((e) => e.text);
    expect(effect(sledgehammer)).toEqual({ moved: { edge: 3 }, turned: {} });
    expect(order(sledgehammer)).toBe(3);
    expect(effect(sexy)).toEqual({ moved: { edge: 3 }, turned: {} });
    expect(effect(flip)).toEqual({ moved: {}, turned: { edge: 2 } });
    expect(effect(tips)).toEqual({ moved: {}, turned: { tip: 4 } });
  });
});

describe('notation', () => {
  it('tells layers from tips and reads amounts', () => {
    expect(parseSequence("U u' R2 b3")).toEqual([
      { v: 0, tip: false, k: 1 },
      { v: 0, tip: true, k: -1 },
      { v: 2, tip: false, k: -1 },
    ]);
  });

  it('round-trips and expands brackets', () => {
    const text = "U L' R B' u l' r b'";
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
    expect(parseSequence('[R, U]').map(formatMove).join(' ')).toBe("R U R' U'");
    expect(parseSequence("(R U)' ").map(formatMove).join(' ')).toBe("U' R'");
    expect(parseSequence('(R U)2').map(formatMove).join(' ')).toBe('R U R U');
    expect(parseSequence('U′').map(formatMove)).toEqual(["U'"]);
    expect(invertSequence(parseSequence('R U')).map(formatMove)).toEqual(["U'", "R'"]);
  });

  it('refuses what it does not know', () => {
    for (const bad of ['F', 'D', 'y', 'Uw', '(R U', 'R)']) expect(() => parseSequence(bad)).toThrow();
  });
});

describe('picking', () => {
  it('turns the tip on a tip sticker and the nearest corner elsewhere', () => {
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const c = s.polygon.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3, a[2] + p[2] / 3], [0, 0, 0]);
        const part = partAt([c[0], c[1], c[2]]);
        expect(part.tip).toBe(piece.kind === 'tip');
        if (piece.kind === 'edge') continue; // the centre of an edge sticker is equally near both ends
        expect(part.v).toBe(piece.layers[0]);
        expect(carries(piece.rep, part)).toBe(true);
      }
    }
  });
});
