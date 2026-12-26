import { describe, expect, it } from 'vitest';
import { CUT_DEPTHS, EDGE } from '../../src/cto/config';
import {
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  type Part,
  VERTICES,
  VERTEX_COUNT,
  oppositeVertex,
  vertexIndex,
} from '../../src/cto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/cto/notation';
import { partAt } from '../../src/cto/pick';
import {
  COUNT,
  PIECES,
  PIECE_COUNT,
  PIECE_KINDS,
  STICKER_COUNT,
  SURFACE_PIECE_COUNT,
  allCells,
} from '../../src/cto/pieces';
import { scrambleLines, scrambleMoves, seeded } from '../../src/cto/scramble';
import { CtoState } from '../../src/cto/state';
import { EXAMPLES } from '../../src/cto/ui/panel';
import { type Vec3, dot } from '../../src/puzzle/vec';

const run = (text: string, state = CtoState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};

const same = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;

function effect(text: string) {
  const s = run(text);
  const moved: Record<string, number> = {};
  const turned: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    if (p.kind === 'core' || s.poseIndex(i) === 0) return;
    const into = same(s.point(i), p.rep) ? turned : moved;
    into[p.kind] = (into[p.kind] ?? 0) + 1;
  });
  return { moved, turned };
}

const ALL_CORNER_MOVES: Move[] = Array.from({ length: VERTEX_COUNT }, (_, v) =>
  ([1, -1, 2] as const).map((k) => ({ v, from: 1, to: 2, k })),
).flat();

const walk = (n: number, state = CtoState.solved()) => {
  let seed = 13;
  const moves: Move[] = [];
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    moves.push(ALL_CORNER_MOVES[seed % ALL_CORNER_MOVES.length]);
    state.apply(moves[i]);
  }
  return { state, moves };
};

describe('CTO pieces', () => {
  it('cuts the octahedron into 24 external pieces and 1 hidden core (25 total)', () => {
    expect(allCells()).toHaveLength(25);
    expect(PIECE_COUNT).toBe(25);
    expect(SURFACE_PIECE_COUNT).toBe(24);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    const stickers = { tip: 4, hub: 4, edge: 2, core: 0 };
    for (const p of PIECES) expect(p.stickers).toHaveLength(stickers[p.kind]);
  });

  it('puts 9 equal equilateral triangles of side EDGE/3 on every face (72 stickers)', () => {
    expect(STICKER_COUNT).toBe(72);
    for (let f = 0; f < FACE_COUNT; f++) {
      const on = PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f);
      expect(on).toHaveLength(9);
      for (const s of on) {
        expect(s.polygon).toHaveLength(3);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % 3];
          expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeCloseTo(EDGE / 3, 6);
        });
      }
    }
  });

  it('fills the whole regular octahedron of edge √6', () => {
    const volume = PIECES.reduce((v, p) => v + p.poly.volume, 0);
    expect(volume).toBeCloseTo((Math.SQRT2 / 3) * EDGE ** 3, 6);
  });

  it('has no piece straddling any of the 12 cut planes (±1/3, ±2/3 along ±x, ±y, ±z)', () => {
    const s3 = Math.sqrt(3);
    for (const piece of PIECES) {
      for (const v of VERTICES) {
        for (const d of CUT_DEPTHS) {
          const heights = piece.poly.vertices.map((p) => dot(v.dir, p) - d * s3);
          expect(Math.min(...heights) > -1e-7 || Math.max(...heights) < 1e-7).toBe(true);
        }
      }
    }
  });
});

describe('CTO turns', () => {
  it('carries exact piece counts on tip (1), deep corner (6), 2nd-ring slice (5) and wide (19)', () => {
    const s = CtoState.solved();
    for (let v = 0; v < VERTEX_COUNT; v++) {
      expect(s.members({ v, from: 1, to: 1 })).toHaveLength(1);
      const deep = s.members({ v, from: 1, to: 2 });
      expect(deep).toHaveLength(6);
      expect(deep.filter((i) => PIECES[i].kind === 'tip')).toHaveLength(1);
      expect(deep.filter((i) => PIECES[i].kind === 'hub')).toHaveLength(1);
      expect(deep.filter((i) => PIECES[i].kind === 'edge')).toHaveLength(4);
      expect(s.members({ v, from: 2, to: 2 })).toHaveLength(5);
      expect(s.members({ v, from: 1, to: 3 })).toHaveLength(19);
    }
  });

  it('keeps every piece on a home slot of its own kind', () => {
    const { state } = walk(600);
    const taken = new Set<number>();
    for (let i = 0; i < PIECE_COUNT; i++) {
      const home = PIECES.findIndex((q) => same(q.rep, state.point(i)));
      expect(home).toBeGreaterThanOrEqual(0);
      expect(PIECES[home].kind).toBe(PIECES[i].kind);
      taken.add(home);
      expect(state.poseIndex(i)).toBeLessThan(GROUP_SIZE);
    }
    expect(taken.size).toBe(PIECE_COUNT);
  });

  it('enforces order-4 quarter turns, inverses, and walk round-trip', () => {
    for (let v = 0; v < VERTEX_COUNT; v++) {
      for (const [from, to] of [[1, 1], [1, 2], [2, 2], [1, 3]] as const) {
        const m: Move = { v, from, to, k: 1 };
        const s = CtoState.solved();
        s.apply(m);
        if (from === 1 && to <= 2) expect(s.isSolved()).toBe(false);
        s.apply({ v, from, to, k: -1 });
        expect(s.isSolved()).toBe(true);
        for (let k = 0; k < 4; k++) s.apply(m);
        expect(s.isSolved()).toBe(true);
      }
    }
    const { state, moves } = walk(300);
    for (const m of invertSequence(moves)) state.apply(m);
    expect(state.isSolved()).toBe(true);
    for (let i = 0; i < PIECE_COUNT; i++) expect(state.poseIndex(i)).toBe(0);
  });

  it('turns U (+y) clockwise from outside so F (+z) maps toward L (-x)', () => {
    const s = run('U');
    const fTip = PIECES.findIndex((p) => p.kind === 'tip' && p.rep[2] > 1);
    // Turning U rotates the U-layer; F tip stays put, wait: upper-front edge moves to upper-left!
    const ufEdge = PIECES.findIndex((p) => p.kind === 'edge' && p.rep[1] > 0.4 && p.rep[2] > 0.4);
    expect(fTip).toBeGreaterThanOrEqual(0);
    expect(ufEdge).toBeGreaterThanOrEqual(0);
    const dst = s.point(ufEdge);
    expect(dst[0]).toBeLessThan(-0.4);
    expect(dst[1]).toBeGreaterThan(0.4);
  });

  it('matches U with u 2U, 2U with U u\', and wide rotation Uw 2D\' d\'', () => {
    const poses = (text: string) => {
      const s = run(text);
      return PIECES.map((_, i) => s.poseIndex(i));
    };
    expect(poses('U')).toEqual(poses('u 2U'));
    expect(poses('2U')).toEqual(poses("U u'"));
    expect(poses('3U')).toEqual(poses('Uw'));
    const whole = run("Uw D'");
    expect(new Set(PIECES.map((_, i) => whole.poseIndex(i))).size).toBe(1);
    expect(run('Uw D').wrongStickers()).toBeGreaterThan(0);
  });

  it('counts wrong stickers for single turns (u: 4, 2U: 12, U: 16)', () => {
    expect(CtoState.solved().wrongStickers()).toBe(0);
    expect(run('u').wrongStickers()).toBe(4);
    expect(run('2U').wrongStickers()).toBe(12);
    expect(run('U').wrongStickers()).toBe(16);
  });

  it('checks all UI example algorithms', () => {
    const sledge = effect(EXAMPLES[0].text); // R' F R F'
    expect(sledge.moved.edge ?? 0).toBe(3);

    const e3 = effect(EXAMPLES[1].text); // U R U' R' U' F' U F
    expect(e3.moved.tip ?? 0).toBe(0);
    expect(e3.moved.edge ?? 0).toBeGreaterThan(0);

    const sliceComm = effect(EXAMPLES[2].text); // [2U, R]
    expect(sliceComm.moved.tip ?? 0).toBe(0);

    const tips = effect(EXAMPLES[3].text); // u r f l
    expect(tips.turned.tip).toBe(4);
    expect((tips.moved.hub ?? 0) + (tips.moved.edge ?? 0)).toBe(0);
  });
});

describe('CTO notation, picking and scramble', () => {
  it('round-trips notation and supports groups and commutators', () => {
    for (const v of [0, 1, 2, 3, 4, 5]) {
      for (const [from, to] of [[1, 1], [1, 2], [2, 2], [1, 3]] as const) {
        for (const k of [1, -1, 2] as const) {
          const m: Move = { v, from, to, k };
          expect(parseSequence(formatMove(m))).toEqual([m]);
        }
      }
    }
    expect(parseSequence('[2U, R]')).toEqual(parseSequence("2U R 2U' R'"));
    expect(parseSequence("(U R')2")).toEqual(parseSequence("U R' U R'"));
    expect(parseSequence("(u R)'")).toEqual(parseSequence("R' u'"));
    expect(() => parseSequence('X')).toThrow();
    expect(() => parseSequence('uw')).toThrow();
    expect(oppositeVertex(vertexIndex('U'))).toBe(vertexIndex('D'));
  });

  it('picks tips or 2-layer corners in Auto mode and honours explicit modes', () => {
    for (const p of PIECES) {
      if (p.kind !== 'tip' && p.kind !== 'hub') continue;
      for (const s of p.stickers) {
        const mid = s.polygon.reduce<Vec3>(
          (a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3],
          [0, 0, 0],
        );
        const picked: Part = partAt(mid, 'auto');
        expect(picked.to).toBe(p.kind === 'tip' ? 1 : 2);
        expect(partAt(mid, 'corner').to).toBe(2);
        expect(partAt(mid, 'tip').to).toBe(1);
        expect(partAt(mid, 'slice')).toEqual({ ...picked, from: 2, to: 2 });
      }
    }
  });

  it('generates valid deterministic scrambles that mix every surface piece', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const lines = scrambleLines(seeded(seed));
      const flat = lines.flat();
      for (let i = 1; i < lines[0].length; i++) {
        expect(lines[0][i].v).not.toBe(lines[0][i - 1].v);
      }
      const s = CtoState.solved();
      for (const m of flat) s.apply(m);
      for (const m of invertSequence(flat)) s.apply(m);
      expect(s.isSolved()).toBe(true);
    }

    expect(scrambleMoves(seeded(19))).toEqual(scrambleMoves(seeded(19)));

    let wrong = 0;
    const touched = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = CtoState.solved();
      for (const m of scrambleMoves(seeded(seed))) s.apply(m);
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        if (p.stickers.length > 0 && s.poseIndex(i) !== 0) touched.add(i);
      });
    }
    expect(wrong / 200 / STICKER_COUNT).toBeGreaterThan(0.75);
    expect(touched.size).toBe(SURFACE_PIECE_COUNT);
  });
});
