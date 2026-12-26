import { describe, expect, it } from 'vitest';
import { CUTS, FACES, GROUP, GROUP_SIZE, type Move, type Part, VERTICES, carries, faceOfNormal, invertMove } from '../../src/masterpyraminx/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/masterpyraminx/notation';
import { partAt } from '../../src/masterpyraminx/pick';
import { COUNT, PIECES, PIECE_COUNT, PIECE_KINDS, STICKER_COUNT, allCells } from '../../src/masterpyraminx/pieces';
import { MasterPyraminxState } from '../../src/masterpyraminx/state';
import { EXAMPLES } from '../../src/masterpyraminx/ui/panel';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';
import { groupOrder } from './permutations';

const run = (text: string, state = MasterPyraminxState.solved()) => {
  for (const m of parseSequence(text)) state.apply(m);
  return state;
};

const same = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;

/** How many pieces of each kind a sequence moves to another place, and how many it only turns. */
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

/** The five kinds of turn of a vertex, with the number of pieces each carries. */
const PARTS: readonly { from: number; to: number; pieces: number }[] = [
  { from: 1, to: 1, pieces: 1 }, // u: the tip
  { from: 1, to: 2, pieces: 5 }, // U: tip, axial, 3 wings
  { from: 1, to: 3, pieces: 15 }, // Uw: and 3 wings, 3 midges, 3 centres, a core piece
  { from: 2, to: 2, pieces: 4 }, // 2U
  { from: 3, to: 3, pieces: 10 }, // 3U
];
const ALL: Move[] = [0, 1, 2, 3].flatMap((v) => PARTS.flatMap(({ from, to }) => ([1, -1] as const).map((k) => ({ v, from, to, k }))));

const walk = (n: number, state = MasterPyraminxState.solved()) => {
  let seed = 7;
  const moves: Move[] = [];
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    moves.push(ALL[seed % ALL.length]);
    state.apply(moves[i]);
  }
  return { state, moves };
};

describe('pieces', () => {
  it('cuts the tetrahedron into 30 pieces and 4 hidden ones', () => {
    expect(allCells()).toHaveLength(34);
    for (const kind of PIECE_KINDS) expect(PIECES.filter((p) => p.kind === kind)).toHaveLength(COUNT[kind]);
    const stickers = { tip: 3, axial: 3, midge: 2, wing: 2, centre: 1, core: 0 };
    for (const p of PIECES) expect(p.stickers).toHaveLength(stickers[p.kind]);
  });

  it('puts sixteen equal triangles on every face', () => {
    expect(STICKER_COUNT).toBe(64);
    for (let f = 0; f < 4; f++) {
      const on = PIECES.flatMap((p) => p.stickers).filter((s) => s.face === f);
      expect(on).toHaveLength(16);
      for (const s of on) {
        expect(s.polygon).toHaveLength(3);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % 3];
          expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeCloseTo((2 * Math.sqrt(6)) / 4, 6);
        });
      }
    }
  });

  it('fills the whole tetrahedron', () => {
    const volume = PIECES.reduce((v, p) => v + p.poly.volume, 0);
    expect(volume).toBeCloseTo((2 * Math.sqrt(6)) ** 3 / (6 * Math.SQRT2), 6);
  });

  it('has no piece straddling a cut', () => {
    for (const piece of PIECES) {
      for (const v of VERTICES) {
        for (const cut of CUTS) {
          const heights = piece.poly.vertices.map((p) => dot(v.dir, p) - cut);
          expect(Math.min(...heights) > -1e-7 || Math.max(...heights) < 1e-7).toBe(true);
        }
      }
    }
  });
});

describe('turns', () => {
  it('carries the right pieces for each kind of turn', () => {
    const s = MasterPyraminxState.solved();
    for (const m of ALL) expect(s.members(m)).toHaveLength(PARTS.find((p) => p.from === m.from && p.to === m.to)!.pieces);
  });

  it('keeps every piece on a place of its own kind, whatever is turned', () => {
    const { state } = walk(1000);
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

  it('undoes each turn, three of a kind are nothing, and a walk undoes to solved', () => {
    for (const m of ALL) {
      const s = MasterPyraminxState.solved();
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

  it('turns U clockwise as seen from the U vertex: the front face goes to the left', () => {
    // seen from above with F towards the viewer, clockwise takes +z to -x
    const s = run('U');
    const front = PIECES.findIndex((p) => p.kind === 'axial' && p.layers[0] === 0);
    const sticker = PIECES[front].stickers.find((st) => st.face === 3)!;
    const [x, , z] = sticker.polygon.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3, a[2] + p[2] / 3], [0, 0, 0]);
    const m = s.pose(front);
    expect(m[0] * x + m[2] * z).toBeLessThan(0);
  });

  it('is two layers and three layers as one layer after another', () => {
    const poses = (text: string) => {
      const s = run(text);
      return PIECES.map((_, i) => s.poseIndex(i));
    };
    expect(poses('U')).toEqual(poses('u 2U'));
    expect(poses('Uw')).toEqual(poses('u 2U 3U'));
    expect(poses('3U')).toEqual(poses("Uw U'"));
  });

  it('counts the stickers out of place', () => {
    expect(MasterPyraminxState.solved().wrongStickers()).toBe(0);
    expect(run('u').wrongStickers()).toBe(3);
    expect(run('U').wrongStickers()).toBe(3 + 3 + 6);
    expect(run('Uw').wrongStickers()).toBe(3 + 3 + 6 + 6 + 6 + 3);
  });

  it('cannot swap two wings of one edge without showing it', () => {
    const wings = PIECES.filter((p) => p.kind === 'wing');
    const faces = (p: (typeof wings)[number]) => p.stickers.map((s) => s.face).sort().join();
    let pairs = 0;
    for (const a of wings) {
      for (const b of wings) {
        if (a === b || faces(a) !== faces(b)) continue;
        pairs++;
        // every rotation that carries a onto b's place turns a's colours the wrong way round
        for (const g of GROUP) {
          if (!same(mat3Vec(g, a.rep), b.rep)) continue;
          // does every sticker of a still face the way it did?
          const ok = a.stickers.every((s) => faceOfNormal(mat3Vec(g, FACES[s.face].n)) === s.face);
          expect(ok).toBe(false);
        }
      }
    }
    expect(pairs).toBe(12);
  });

  it('does what the panel examples say', () => {
    const [wings, midges, wide, tips] = EXAMPLES.map((e) => e.text);
    expect(effect(wings)).toEqual({ moved: { wing: 3 }, turned: {} });
    expect(effect(midges)).toEqual({ moved: { midge: 3, centre: 4 }, turned: {} });
    expect(effect(wide)).toEqual({ moved: { midge: 3, wing: 6, centre: 4 }, turned: {} });
    expect(effect(tips)).toEqual({ moved: {}, turned: { tip: 4 } });
  });
});

describe('the number of positions', () => {
  // the sticker a move puts on each sticker's place
  const spots = PIECES.flatMap((p, i) => p.stickers.map((s) => ({ piece: i, face: s.face })));
  const permutation = (part: Part): number[] => {
    const s = MasterPyraminxState.solved();
    s.apply({ ...part, k: 1 });
    return spots.map(({ piece, face }) => {
      const home = PIECES.findIndex((q) => same(q.rep, s.point(piece)));
      const to = faceOfNormal(mat3Vec(s.pose(piece), FACES[face].n));
      return spots.findIndex((x) => x.piece === home && x.face === to);
    });
  };
  const gens = (parts: readonly number[][]) =>
    [0, 1, 2, 3].flatMap((v) => parts.map(([from, to]) => permutation({ v, from, to })));

  it('is the published one: 2,681,795,837,952,000 without the tips, times 81 with them', () => {
    // midges 6!/2 * 2^5, wings 12!/2, centres 4!/2, axial pieces 3^4
    const positions = 11_520n * 239_500_800n * 12n * 81n;
    expect(positions).toBe(2_681_795_837_952_000n);
    expect(groupOrder(gens([[1, 2], [1, 3]]))).toBe(positions);
    expect(groupOrder(gens([[1, 1], [1, 2], [1, 3]]))).toBe(positions * 81n);
  });

  it('gains nothing from the single inner layers: they are made of the others', () => {
    expect(groupOrder(gens([[1, 1], [1, 2], [1, 3], [2, 2], [3, 3]]))).toBe(groupOrder(gens([[1, 1], [2, 2], [3, 3]])));
  });
});

describe('notation', () => {
  it('tells tips, two layers, three layers and single layers apart', () => {
    expect(parseSequence("U u' Rw2 2L 3B'")).toEqual([
      { v: 0, from: 1, to: 2, k: 1 },
      { v: 0, from: 1, to: 1, k: -1 },
      { v: 2, from: 1, to: 3, k: -1 },
      { v: 1, from: 2, to: 2, k: 1 },
      { v: 3, from: 3, to: 3, k: -1 },
    ]);
    expect(parseSequence('3Uw 2Uw').map(formatMove)).toEqual(['Uw', 'U']);
  });

  it('round-trips and expands brackets', () => {
    const text = "U L' Rw Bw' u l' 2R 3B'";
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
    expect(parseSequence('[R, Uw]').map(formatMove).join(' ')).toBe("R Uw R' Uw'");
    expect(parseSequence("(R 2U)' ").map(formatMove).join(' ')).toBe("2U' R'");
    expect(parseSequence('(R U)2 U3').map(formatMove).join(' ')).toBe('R U R U');
    expect(parseSequence('Uw′').map(formatMove)).toEqual(["Uw'"]);
  });

  it('refuses what it does not know', () => {
    for (const bad of ['F', 'D', 'y', 'uw', '2u', '4U', '(R U', 'R)']) expect(() => parseSequence(bad), bad).toThrow();
  });
});

describe('picking', () => {
  it('turns from the nearest vertex down to the layer under the click', () => {
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const c = s.polygon.reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3, a[2] + p[2] / 3], [0, 0, 0]);
        const part = partAt([c[0], c[1], c[2]]);
        expect(part.from).toBe(1);
        expect(carries(piece.rep, part)).toBe(true);
        if (piece.kind === 'tip') expect(part.to).toBe(1);
        if (piece.kind === 'axial') expect(part.to).toBe(2);
      }
    }
  });
});
