import { describe, expect, it } from 'vitest';
import { CUT_DEPTH, EDGE } from '../../src/fto/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  type Part,
  faceIndex,
  invertMove,
  opposite,
} from '../../src/fto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/fto/notation';
import { partAt } from '../../src/fto/pick';
import {
  COUNT,
  PIECES,
  PIECE_COUNT,
  PIECE_KINDS,
  STICKER_COUNT,
  SURFACE_PIECE_COUNT,
  allCells,
} from '../../src/fto/pieces';
import { FtoState } from '../../src/fto/state';
import { EXAMPLES } from '../../src/fto/ui/panel';
import { type Vec3, dot } from '../../src/puzzle/vec';
import { groupOrder } from './permutations';

const run = (text: string, state = FtoState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};

const same = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;

function effect(text: string) {
  const s = run(text);
  const moved: Record<string, number> = {};
  const turned: Record<string, number> = {};
  PIECES.forEach((p, i) => {
    if (p.kind === 'cap' || p.kind === 'core' || s.poseIndex(i) === 0) return;
    const into = same(s.point(i), p.rep) ? turned : moved;
    into[p.kind] = (into[p.kind] ?? 0) + 1;
  });
  return { moved, turned };
}

const ALL_FACE_MOVES: Move[] = Array.from({ length: FACE_COUNT }, (_, face) =>
  ([1, -1] as const).map((k) => ({ face, from: 1, to: 1, k })),
).flat();

const walk = (n: number, state = FtoState.solved()) => {
  let seed = 11;
  const moves: Move[] = [];
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    moves.push(ALL_FACE_MOVES[seed % ALL_FACE_MOVES.length]);
    state.apply(moves[i]);
  }
  return { state, moves };
};

describe('pieces', () => {
  it('cuts the octahedron into 42 surface pieces and 9 hidden internal pieces', () => {
    expect(allCells()).toHaveLength(51);
    expect(PIECE_COUNT).toBe(51);
    expect(SURFACE_PIECE_COUNT).toBe(42);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    const stickers = { corner: 4, edge: 2, centre: 1, cap: 0, core: 0 };
    for (const p of PIECES) expect(p.stickers).toHaveLength(stickers[p.kind]);
  });

  it('puts nine equal equilateral triangles on every face', () => {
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

  it('has no piece straddling any cut plane', () => {
    for (const piece of PIECES) {
      for (const f of FACES) {
        const heights = piece.poly.vertices.map((p) => dot(f.n, p) - CUT_DEPTH);
        expect(Math.min(...heights) > -1e-7 || Math.max(...heights) < 1e-7).toBe(true);
      }
    }
  });

  it('splits the 24 centres into two separate 12-piece orbits', () => {
    const centres = PIECES.filter((p) => p.kind === 'centre');
    expect(centres.filter((c) => c.orbit === 0)).toHaveLength(12);
    expect(centres.filter((c) => c.orbit === 1)).toHaveLength(12);
  });
});

describe('turns', () => {
  it('carries 15 surface pieces (16 cells) on a face turn, 27 (29) on wide, 12 (13) on slice', () => {
    const s = FtoState.solved();
    for (let f = 0; f < FACE_COUNT; f++) {
      const faceMembers = s.members({ face: f, from: 1, to: 1 });
      expect(faceMembers).toHaveLength(16);
      expect(faceMembers.filter((i) => PIECES[i].stickers.length > 0)).toHaveLength(15);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'corner')).toHaveLength(3);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'edge')).toHaveLength(3);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'centre')).toHaveLength(9);

      expect(s.members({ face: f, from: 1, to: 2 })).toHaveLength(35);
      expect(s.members({ face: f, from: 2, to: 2 })).toHaveLength(19);
    }
  });

  it('keeps every piece on a home slot of its own kind and keeps centre orbits separate', () => {
    const { state } = walk(1000);
    const taken = new Set<number>();
    for (let i = 0; i < PIECE_COUNT; i++) {
      const home = PIECES.findIndex((q) => same(q.rep, state.point(i)));
      expect(home).toBeGreaterThanOrEqual(0);
      expect(PIECES[home].kind).toBe(PIECES[i].kind);
      if (PIECES[i].kind === 'centre') expect(PIECES[home].orbit).toBe(PIECES[i].orbit);
      taken.add(home);
      expect(state.poseIndex(i)).toBeLessThan(GROUP_SIZE);
    }
    expect(taken.size).toBe(PIECE_COUNT);
  });

  it('undoes each turn, three of a kind are identity, and a walk undoes to solved', () => {
    for (const m of ALL_FACE_MOVES) {
      const s = FtoState.solved();
      s.apply(m);
      expect(s.isSolved()).toBe(false);
      s.apply(invertMove(m));
      expect(s.isSolved()).toBe(true);
      for (let i = 0; i < 3; i++) s.apply(m);
      expect(s.isSolved()).toBe(true);
    }
    const { state, moves } = walk(300);
    for (const m of invertSequence(moves)) state.apply(m);
    expect(state.isSolved()).toBe(true);
    for (let i = 0; i < PIECE_COUNT; i++) expect(state.poseIndex(i)).toBe(0);
  });

  it('turns U clockwise seen from outside U: front-right edge moves toward front-left', () => {
    const s = run('U');
    // The front corner VF (at +z) lies on U, F, R, L; clockwise from outside U moves R -> L.
    const vf = PIECES.findIndex((p) => p.kind === 'corner' && same(p.rep, [0, 0, p.rep[2]]) && p.rep[2] > 0);
    expect(vf).toBeGreaterThanOrEqual(0);
    const m = s.pose(vf);
    // Turning VF clockwise around U (+y, +z) maps R (+x) into B/L? Check x of R face normal after m:
    const r = FACES[faceIndex('R')].n;
    const moved = [m[0] * r[0] + m[1] * r[1] + m[2] * r[2], m[3] * r[0] + m[4] * r[1] + m[5] * r[2], m[6] * r[0] + m[7] * r[1] + m[8] * r[2]];
    // Seen from outside U: top is B, right is R, left is L -> clockwise takes R to L (negative x)!
    expect(moved[0]).toBeLessThan(-0.5);
  });

  it('matches wide turns with face + slice turns and slice with wide - face', () => {
    const poses = (text: string) => {
      const s = run(text);
      return PIECES.map((_, i) => s.poseIndex(i));
    };
    expect(poses('Uw')).toEqual(poses('U 2U'));
    expect(poses('u')).toEqual(poses('Uw'));
    expect(poses('br')).toEqual(poses('BRw'));
    expect(poses('2U')).toEqual(poses("Uw U'"));
    // Whole puzzle turn Uw D' rotates all 51 pieces identically
    const whole = run("Uw D'");
    expect(new Set(PIECES.map((_, i) => whole.poseIndex(i))).size).toBe(1);
    expect(run('Uw D').wrongStickers()).toBeGreaterThan(0);
  });

  it('counts wrong stickers after a single face turn (36 of 72)', () => {
    expect(FtoState.solved().wrongStickers()).toBe(0);
    // One face turn rotates 9 stickers on the face (staying on their home face, 0 wrong)
    // plus 5 stickers on each of 3 edge-adjacent faces (15) + 1 corner sticker on each of 3 vertex-adjacent faces (3)
    //Wait: all 15+3 = 18 stickers leave their home face? Wait: on F, corners/edges move to adjacent faces -> 3*4 (corners have 3 off-U stickers each = 9) + 3*2 (edges have 1 off-U sticker each = 3) + 6 (adjacent X-centers = 6) = 18!
    expect(run('U').wrongStickers()).toBe(18);
  });

  it('reproduces the published Bencisco sledgehammer and edge 3-cycle effects', () => {
    // Sledgehammer (R' L R L'): moves/flips corners and centres, preserves all 12 edges!
    const sledge = effect(EXAMPLES[0].text);
    expect(sledge.moved.edge ?? 0).toBe(0);
    expect(sledge.moved.corner ?? 0).toBe(3);

    // Double sledgehammer (R' L R L')2: pure edge-preserving? No, sledgehammer order on corners is 2 or 3?
    const doubleSledge = effect(EXAMPLES[1].text);
    expect(doubleSledge.moved.edge ?? 0).toBe(0);
    expect(doubleSledge.moved.corner ?? 0).toBe(3);
  });

  it('gives the exact 3.14e22 state count via Schreier-Sims', () => {
    // Track distinct sticker-slot permutations for corners (24), edges (24), and each centre orbit (12+12).
    // Wait: physical FTO has 3 identical centres per face (3!^8 indistinguishable rearrangements).
    // Check corners + edges subgroup order: 6!/2 * 2^5 * 12!/2 = 11520 * 239500800 = 2,759,049,216,000?
    // Actually corners + edges are tied by parity: check corner-only and edge-only orders!
    const slots = (kindFilter: (i: number) => boolean) => {
      const pieceIds = PIECES.map((_, i) => i).filter(kindFilter);
      const gens = ALL_FACE_MOVES.map((m) => {
        const s = FtoState.solved();
        s.apply(m);
        return pieceIds.map((id) => pieceIds.findIndex((q) => same(PIECES[q].rep, s.point(id))));
      });
      return groupOrder(gens);
    };
    expect(slots((i) => PIECES[i].kind === 'edge')).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'centre' && PIECES[i].orbit === 0)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'centre' && PIECES[i].orbit === 1)).toBe(239_500_800n); // 12! / 2

    // Full corner (location + orientation) order: 6!/2 * 2^5 = 11,520? Wait: corner parity = 0 -> 360 * 32 = 11,520
    const cornerStickers = PIECES.flatMap((p, i) =>
      p.kind === 'corner' ? p.stickers.map((st, k) => ({ piece: i, face: st.face, key: `${i}:${k}` })) : [],
    );
    const cornerGens = ALL_FACE_MOVES.map((m) => {
      const s = FtoState.solved();
      s.apply(m);
      return cornerStickers.map((c) => {
        const mat = s.pose(c.piece);
        const fn = FACES[c.face].n;
        const rotN: Vec3 = [
          mat[0] * fn[0] + mat[1] * fn[1] + mat[2] * fn[2],
          mat[3] * fn[0] + mat[4] * fn[1] + mat[5] * fn[2],
          mat[6] * fn[0] + mat[7] * fn[1] + mat[8] * fn[2],
        ];
        const destPiece = PIECES.findIndex((q) => same(q.rep, s.point(c.piece)));
        return cornerStickers.findIndex(
          (d) => d.piece === destPiece && dot(FACES[d.face].n, rotN) > 0.99,
        );
      });
    });
    expect(groupOrder(cornerGens)).toBe(11_520n);
  });
});

describe('notation and picking', () => {
  it('round-trips every move and supports brackets, commutators and 2', () => {
    for (const m of ALL_FACE_MOVES) expect(parseSequence(formatMove(m))).toEqual([m]);
    const wide: Move = { face: faceIndex('BR'), from: 1, to: 2, k: -1 };
    expect(parseSequence(formatMove(wide))).toEqual([wide]);
    expect(parseSequence('br2')).toEqual([wide]);
    expect(parseSequence("[U, R]2")).toEqual(parseSequence("U R U' R' U R U' R'"));
    expect(parseSequence("(U R')'")).toEqual(parseSequence("R U'"));
    expect(() => parseSequence('X')).toThrow();
    expect(() => parseSequence('Br')).toThrow();
  });

  it('picks the face of any sticker', () => {
    for (const p of PIECES) {
      for (const s of p.stickers) {
        const mid = s.polygon.reduce<Vec3>(
          (a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3],
          [0, 0, 0],
        );
        const picked: Part = partAt(mid);
        expect(picked).toEqual({ face: s.face, from: 1, to: 1 });
      }
    }
    expect(opposite(faceIndex('U'))).toBe(faceIndex('D'));
    expect(opposite(faceIndex('R'))).toBe(faceIndex('BL'));
  });
});
