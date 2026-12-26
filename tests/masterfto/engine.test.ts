import { describe, expect, it } from 'vitest';
import { CUT_DEPTH, EDGE } from '../../src/masterfto/config';
import {
  FACES,
  FACE_COUNT,
  GROUP_SIZE,
  type Move,
  type Part,
  faceIndex,
  invertMove,
  opposite,
} from '../../src/masterfto/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/masterfto/notation';
import { partAt } from '../../src/masterfto/pick';
import {
  COUNT,
  PIECES,
  PIECE_COUNT,
  PIECE_KINDS,
  STICKER_COUNT,
  SURFACE_PIECE_COUNT,
  allCells,
} from '../../src/masterfto/pieces';
import { MasterFtoState } from '../../src/masterfto/state';
import { type Vec3, dot } from '../../src/puzzle/vec';
import { groupOrder } from './permutations';

const run = (text: string, state = MasterFtoState.solved()) => {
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

const ALL_FACE_MOVES: Move[] = Array.from({ length: FACE_COUNT }, (_, face) =>
  ([1, -1] as const).map((k) => ({ face, from: 1, to: 1, k })),
).flat();

const ALL_GENERATORS: Move[] = [
  ...ALL_FACE_MOVES,
  ...Array.from({ length: FACE_COUNT }, (_, face) => ({ face, from: 1, to: 2, k: 1 as const })),
];

const walk = (n: number, state = MasterFtoState.solved()) => {
  let seed = 17;
  const moves: Move[] = [];
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    moves.push(ALL_GENERATORS[seed % ALL_GENERATORS.length]);
    state.apply(moves[i]);
  }
  return { state, moves };
};

describe('pieces', () => {
  it('cuts the octahedron into 86 surface pieces and 38 hidden internal cells (124 total)', () => {
    expect(allCells()).toHaveLength(124);
    expect(PIECE_COUNT).toBe(124);
    expect(SURFACE_PIECE_COUNT).toBe(86);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    const stickers = { corner: 4, edge: 2, tipCentre: 1, wingCentre: 1, midCentre: 1, core: 0 };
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

  it('has no piece straddling any cut plane (n·x = ±0.5 or n·x = 0)', () => {
    for (const piece of PIECES) {
      for (const f of FACES) {
        for (const cut of [CUT_DEPTH, 0]) {
          const heights = piece.poly.vertices.map((p) => dot(f.n, p) - cut);
          expect(Math.min(...heights) > -1e-7 || Math.max(...heights) < 1e-7).toBe(true);
        }
      }
    }
  });

  it('splits edges and centres into their symmetric orbits', () => {
    for (const kind of ['edge', 'tipCentre', 'wingCentre'] as const) {
      const ofKind = PIECES.filter((p) => p.kind === kind);
      expect(ofKind.filter((c) => c.orbit === 0)).toHaveLength(12);
      expect(ofKind.filter((c) => c.orbit === 1)).toHaveLength(12);
    }
    const mids = PIECES.filter((p) => p.kind === 'midCentre');
    expect(mids.filter((c) => c.orbit === 0)).toHaveLength(4);
    expect(mids.filter((c) => c.orbit === 1)).toHaveLength(4);
  });
});

describe('turns', () => {
  it('carries 25 surface pieces (28 cells) on face, 43 (62) on wide, 18 (34) on slice', () => {
    const s = MasterFtoState.solved();
    for (let f = 0; f < FACE_COUNT; f++) {
      const faceMembers = s.members({ face: f, from: 1, to: 1 });
      expect(faceMembers).toHaveLength(28);
      expect(faceMembers.filter((i) => PIECES[i].stickers.length > 0)).toHaveLength(25);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'corner')).toHaveLength(3);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'edge')).toHaveLength(6);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'tipCentre')).toHaveLength(9);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'wingCentre')).toHaveLength(6);
      expect(faceMembers.filter((i) => PIECES[i].kind === 'midCentre')).toHaveLength(1);

      const wideMembers = s.members({ face: f, from: 1, to: 2 });
      expect(wideMembers).toHaveLength(62);
      expect(wideMembers.filter((i) => PIECES[i].stickers.length > 0)).toHaveLength(43);

      const sliceMembers = s.members({ face: f, from: 2, to: 2 });
      expect(sliceMembers).toHaveLength(34);
      expect(sliceMembers.filter((i) => PIECES[i].stickers.length > 0)).toHaveLength(18);
    }
  });

  it('keeps every piece on a home slot of its own kind and orbit', () => {
    const { state } = walk(1000);
    const taken = new Set<number>();
    for (let i = 0; i < PIECE_COUNT; i++) {
      const home = PIECES.findIndex((q) => same(q.rep, state.point(i)));
      expect(home).toBeGreaterThanOrEqual(0);
      expect(PIECES[home].kind).toBe(PIECES[i].kind);
      expect(PIECES[home].orbit).toBe(PIECES[i].orbit);
      taken.add(home);
      expect(state.poseIndex(i)).toBeLessThan(GROUP_SIZE);
    }
    expect(taken.size).toBe(PIECE_COUNT);
  });

  it('undoes each turn, three of a kind are identity, and a walk undoes to solved', () => {
    for (const m of ALL_GENERATORS) {
      const s = MasterFtoState.solved();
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

  it('matches wide turns with face + slice turns and whole-puzzle rotations', () => {
    const poses = (text: string) => {
      const s = run(text);
      return PIECES.map((_, i) => s.poseIndex(i));
    };
    expect(poses('Uw')).toEqual(poses('U 2U'));
    expect(poses('u')).toEqual(poses('Uw'));
    expect(poses('br')).toEqual(poses('BRw'));
    expect(poses('2U')).toEqual(poses("Uw U'"));
    expect(poses('3U')).toEqual(poses("2D'"));
    expect(poses('3Uw')).toEqual(poses("U 2U 3U"));
    // Whole puzzle turn Uw Dw' rotates all 124 pieces identically
    const whole = run("Uw Dw'");
    expect(new Set(PIECES.map((_, i) => whole.poseIndex(i))).size).toBe(1);
    expect(run('Uw D').wrongStickers()).toBeGreaterThan(0);
  });

  it('counts wrong stickers after a single outer face turn (24 of 128)', () => {
    expect(MasterFtoState.solved().wrongStickers()).toBe(0);
    // U carries 3 corners (9 off-U stickers) + 6 edges (6) + 6 tipCentres (6) + 3 wingCentres (3) = 24
    expect(run('U').wrongStickers()).toBe(24);
  });

  it('reproduces sledgehammer and slice/wide commutator effects', () => {
    const sledge = effect("R' L R L'");
    expect(sledge.moved.edge ?? 0).toBe(0);
    expect(sledge.moved.midCentre ?? 0).toBe(0);
    expect(sledge.moved.corner ?? 0).toBe(3);

    // Same-orbit wide commutator [Uw, Fw] swaps two pairs of mid-centres in orbit 1
    const wideComm = effect('[Uw, Fw]');
    expect(wideComm.moved.midCentre ?? 0).toBe(4);

    // Slice-face commutator [2U, R] cycles inner edges/centres while leaving mid-centres home
    const sliceFace = effect('[2U, R]');
    expect(sliceFace.moved.midCentre ?? 0).toBe(0);
    expect(sliceFace.moved.edge ?? 0).toBeGreaterThan(0);
  });

  it('gives the exact subgroup orders for corners, edge orbits, and centre orbits via Schreier-Sims', () => {
    const slots = (kindFilter: (i: number) => boolean) => {
      const pieceIds = PIECES.map((_, i) => i).filter(kindFilter);
      const gens = ALL_GENERATORS.map((m) => {
        const s = MasterFtoState.solved();
        s.apply(m);
        return pieceIds.map((id) => pieceIds.findIndex((q) => same(PIECES[q].rep, s.point(id))));
      });
      return groupOrder(gens);
    };
    expect(slots((i) => PIECES[i].kind === 'edge' && PIECES[i].orbit === 0)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'edge' && PIECES[i].orbit === 1)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'tipCentre' && PIECES[i].orbit === 0)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'tipCentre' && PIECES[i].orbit === 1)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'wingCentre' && PIECES[i].orbit === 0)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'wingCentre' && PIECES[i].orbit === 1)).toBe(239_500_800n); // 12! / 2
    expect(slots((i) => PIECES[i].kind === 'midCentre' && PIECES[i].orbit === 0)).toBe(12n); // 4! / 2
    expect(slots((i) => PIECES[i].kind === 'midCentre' && PIECES[i].orbit === 1)).toBe(12n); // 4! / 2

    const cornerStickers = PIECES.flatMap((p, i) =>
      p.kind === 'corner' ? p.stickers.map((st, k) => ({ piece: i, face: st.face, key: `${i}:${k}` })) : [],
    );
    const cornerGens = ALL_GENERATORS.map((m) => {
      const s = MasterFtoState.solved();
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
  it('round-trips face, wide and slice moves and supports brackets and commutators', () => {
    for (const m of ALL_GENERATORS) expect(parseSequence(formatMove(m))).toEqual([m]);
    const slice: Move = { face: faceIndex('BR'), from: 2, to: 2, k: -1 };
    expect(parseSequence(formatMove(slice))).toEqual([slice]);
    expect(parseSequence('br2')).toEqual([{ face: faceIndex('BR'), from: 1, to: 2, k: -1 }]);
    expect(parseSequence('[Uw, R]2')).toEqual(parseSequence("Uw R Uw' R' Uw R Uw' R'"));
    expect(parseSequence("(U R')'")).toEqual(parseSequence("R U'"));
    expect(() => parseSequence('X')).toThrow();
    expect(() => parseSequence('Br')).toThrow();
  });

  it('picks the face of any sticker in face, wide or slice mode', () => {
    for (const p of PIECES) {
      for (const s of p.stickers) {
        const mid = s.polygon.reduce<Vec3>(
          (a, v) => [a[0] + v[0] / 3, a[1] + v[1] / 3, a[2] + v[2] / 3],
          [0, 0, 0],
        );
        expect(partAt(mid, 'face')).toEqual<Part>({ face: s.face, from: 1, to: 1 });
        expect(partAt(mid, 'wide')).toEqual<Part>({ face: s.face, from: 1, to: 2 });
        expect(partAt(mid, 'slice')).toEqual<Part>({ face: s.face, from: 2, to: 2 });
      }
    }
    expect(opposite(faceIndex('U'))).toBe(faceIndex('D'));
    expect(opposite(faceIndex('R'))).toBe(faceIndex('BL'));
  });
});
