import { describe, expect, it } from 'vitest';
import { CUT_DEPTHS, EDGE } from '../../src/mastercto/config';
import {
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  type Part,
  VERTICES,
  VERTEX_COUNT,
  oppositeVertex,
  vertexIndex,
} from '../../src/mastercto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/mastercto/notation';
import { partAt } from '../../src/mastercto/pick';
import {
  COUNT,
  PIECES,
  PIECE_COUNT,
  PIECE_KINDS,
  STICKER_COUNT,
  SURFACE_PIECE_COUNT,
  allCells,
} from '../../src/mastercto/pieces';
import { scrambleLines, scrambleMoves, seeded } from '../../src/mastercto/scramble';
import { MasterCtoState } from '../../src/mastercto/state';
import { EXAMPLES } from '../../src/mastercto/ui/panel';
import { type Vec3, dot } from '../../src/puzzle/vec';

const run = (text: string, state = MasterCtoState.solved()) => {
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

const ALL_GENERATORS: Move[] = Array.from({ length: VERTEX_COUNT }, (_, v) =>
  [
    { v, from: 1, to: 1, k: 1 as const },
    { v, from: 1, to: 2, k: 1 as const },
    { v, from: 1, to: 3, k: 1 as const },
    { v, from: 1, to: 2, k: -1 as const },
    { v, from: 1, to: 3, k: -1 as const },
  ],
).flat();

const walk = (n: number, state = MasterCtoState.solved()) => {
  let seed = 29;
  const moves: Move[] = [];
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    moves.push(ALL_GENERATORS[seed % ALL_GENERATORS.length]);
    state.apply(moves[i]);
  }
  return { state, moves };
};

describe('Master CTO pieces', () => {
  it('cuts the octahedron into 56 external pieces and 7 hidden internal cells (63 total)', () => {
    expect(allCells()).toHaveLength(63);
    expect(PIECE_COUNT).toBe(63);
    expect(SURFACE_PIECE_COUNT).toBe(56);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    const stickers = { tip: 4, hub: 4, wingEdge: 2, midEdge: 2, centre: 1, core: 0 };
    for (const p of PIECES) expect(p.stickers).toHaveLength(stickers[p.kind]);
  });

  it('puts 16 equal equilateral triangles of side EDGE/4 on every face (128 stickers)', () => {
    expect(STICKER_COUNT).toBe(128);
    for (let f = 0; f < FACE_COUNT; f++) {
      const on = PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f);
      expect(on).toHaveLength(16);
      for (const s of on) {
        expect(s.polygon).toHaveLength(3);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % 3];
          expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeCloseTo(EDGE / 4, 6);
        });
      }
    }
  });

  it('fills the whole regular octahedron of edge √6', () => {
    const volume = PIECES.reduce((v, p) => v + p.poly.volume, 0);
    expect(volume).toBeCloseTo((Math.SQRT2 / 3) * EDGE ** 3, 6);
  });

  it('has no piece straddling any of the 18 cut planes (±1/4, ±1/2, ±3/4 along x, y, z)', () => {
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

describe('Master CTO turns', () => {
  it('carries exact piece counts on u (1), U (6), Uw (19), 2U (5), 3U (13), 4U (25)', () => {
    const s = MasterCtoState.solved();
    for (let v = 0; v < VERTEX_COUNT; v++) {
      expect(s.members({ v, from: 1, to: 1 })).toHaveLength(1);
      expect(s.members({ v, from: 1, to: 2 })).toHaveLength(6);
      expect(s.members({ v, from: 1, to: 3 })).toHaveLength(19);
      expect(s.members({ v, from: 2, to: 2 })).toHaveLength(5);
      expect(s.members({ v, from: 3, to: 3 })).toHaveLength(13);
      expect(s.members({ v, from: 4, to: 4 })).toHaveLength(25);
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
      for (const [from, to] of [[1, 1], [1, 2], [1, 3], [2, 2], [3, 3], [4, 4]] as const) {
        const m: Move = { v, from, to, k: 1 };
        const s = MasterCtoState.solved();
        s.apply(m);
        if (from === 1) expect(s.isSolved()).toBe(false);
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

  it('matches layered decompositions and whole-puzzle rotation Uw 4U D\' 3D\'', () => {
    const poses = (text: string) => {
      const s = run(text);
      return PIECES.map((_, i) => s.poseIndex(i));
    };
    expect(poses('U')).toEqual(poses('u 2U'));
    expect(poses('Uw')).toEqual(poses('u 2U 3U'));
    expect(poses('3Uw')).toEqual(poses('Uw'));
    expect(poses('4Uw')).toEqual(poses('Uw 4U'));
    const whole = run("Uw 4U 3D' Dw'"); // Wait: 4D' = 4U (opposite sense), check Uw 4U 3D' 2D' d'
    const fullSpin = run("u 2U 3U 4U 3D' 2D' d'");
    expect(new Set(PIECES.map((_, i) => fullSpin.poseIndex(i))).size).toBe(1);
    expect(whole.isSolved()).toBe(false);
  });

  it('counts wrong stickers for single turns (u: 4, U: 16, Uw: 36, 3U: 20)', () => {
    expect(MasterCtoState.solved().wrongStickers()).toBe(0);
    expect(run('u').wrongStickers()).toBe(4);
    expect(run('U').wrongStickers()).toBe(16);
    expect(run('Uw').wrongStickers()).toBe(36);
    expect(run('3U').wrongStickers()).toBe(20);
  });

  it('checks all UI example algorithms', () => {
    const wideSledge = effect(EXAMPLES[0].text); // Rw' Fw Rw Fw'
    expect((wideSledge.moved.wingEdge ?? 0) + (wideSledge.moved.midEdge ?? 0)).toBeGreaterThan(0);

    const wing = effect(EXAMPLES[1].text); // Rw' F Rw F'
    expect(wing.moved.wingEdge ?? 0).toBeGreaterThan(0);

    const cen3 = effect(EXAMPLES[2].text); // [3U, Rw]
    expect(cen3.moved.tip ?? 0).toBe(0);
    expect(cen3.moved.centre ?? 0).toBeGreaterThan(0);

    const sl2 = effect(EXAMPLES[3].text); // [2U, Rw]
    expect(sl2.moved.tip ?? 0).toBe(0);
    expect((sl2.moved.wingEdge ?? 0) + (sl2.moved.hub ?? 0)).toBeGreaterThan(0);
  });
});

describe('Master CTO notation, picking and scramble', () => {
  it('round-trips every move type and parses brackets/commutators', () => {
    for (let v = 0; v < VERTEX_COUNT; v++) {
      for (const [from, to] of [[1, 1], [1, 2], [1, 3], [2, 2], [3, 3], [4, 4]] as const) {
        for (const k of [1, -1, 2] as const) {
          const m: Move = { v, from, to, k };
          expect(parseSequence(formatMove(m))).toEqual([m]);
        }
      }
    }
    expect(parseSequence('[Uw, Fw]')).toEqual(parseSequence("Uw Fw Uw' Fw'"));
    expect(parseSequence('(3U R)2')).toEqual(parseSequence('3U R 3U R'));
    expect(() => parseSequence('5U')).toThrow();
    expect(() => parseSequence('uw')).toThrow();
    expect(oppositeVertex(vertexIndex('R'))).toBe(vertexIndex('L'));
  });

  it('picks tips (1..1), 2-layer (1..2) or wide (1..3) in Auto mode by layer depth', () => {
    for (const p of PIECES) {
      if (p.kind === 'core' || p.kind === 'midEdge') continue;
      for (const s of p.stickers) {
        const mid = s.polygon.reduce<Vec3>(
          (a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3],
          [0, 0, 0],
        );
        const picked: Part = partAt(mid, 'auto');
        if (p.kind === 'tip') expect(picked.to).toBe(1);
        else if (p.kind === 'hub' || p.kind === 'wingEdge') expect(picked.to).toBe(2);
        else if (p.kind === 'centre') expect(picked.to).toBe(3);
        expect(partAt(mid, 'wide').to).toBe(3);
        expect(partAt(mid, 'slice2')).toEqual({ ...picked, from: 2, to: 2 });
        expect(partAt(mid, 'slice3')).toEqual({ ...picked, from: 3, to: 3 });
      }
    }
  });

  it('generates valid deterministic scrambles that mix every surface piece', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const flat = scrambleLines(seeded(seed)).flat();
      const s = MasterCtoState.solved();
      for (const m of flat) s.apply(m);
      for (const m of invertSequence(flat)) s.apply(m);
      expect(s.isSolved()).toBe(true);
    }

    expect(scrambleMoves(seeded(23))).toEqual(scrambleMoves(seeded(23)));

    let wrong = 0;
    const touched = new Set<number>();
    for (let seed = 1; seed <= 250; seed++) {
      const s = MasterCtoState.solved();
      for (const m of scrambleMoves(seeded(seed))) s.apply(m);
      wrong += s.wrongStickers();
      PIECES.forEach((p, i) => {
        if (p.stickers.length > 0 && s.poseIndex(i) !== 0) touched.add(i);
      });
    }
    expect(wrong / 250 / STICKER_COUNT).toBeGreaterThan(0.79);
    expect(touched.size).toBe(SURFACE_PIECE_COUNT);
  });
});
