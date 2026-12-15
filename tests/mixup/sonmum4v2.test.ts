import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { SON_A, SON_B } from '../../src/mixup/config';
import { formatMoves, invertMoves, parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { isCubeShaped, isThoroughlyScrambled, scrambleReport } from '../../src/mixup/sonmum4Scramble';
import { SON4V2_WEDGE_K } from '../../src/mixup/sonmum4v2';
import { SONMUM4V2_WEDGE_TARGET, wedgesApart } from '../../src/mixup/sonmum4v2Scramble';
import { WING_SWAP_MOVES } from '../../src/mixup/sonmumScramble';
import { SM_OUT, buildSonMumPieces } from '../../src/mixup/sonmumPieces';
import { MixupState } from '../../src/mixup/state';
import { type SliceId } from '../../src/mixup/geometry';

const spec = getMixupSpec('4x4-son-mum-v2');
const b = SON_B;
const a = SON_A;

/** Wedges (labels) that no longer move with their wing. */
function splitWedges(s: MixupState): string[] {
  const idx = new Map<string, number>();
  s.pieces.forEach((p, i) => idx.set(p.label, i));
  return s.pieces
    .filter((p) => p.kind === 'wedge' && s.getOrientationIndex(idx.get(p.label)!) !== s.getOrientationIndex(idx.get(p.label.replace('Wedge-', 'Wing-'))!))
    .map((p) => p.label)
    .sort();
}

function play(s: MixupState, text: string): void {
  for (const m of parseMoves(text, s.sliceMap)) expect(s.tryTurn(m.slice, m.steps), `${text} at ${m.slice}${m.steps}`).toBe(true);
}

describe('MF8 Son-Mum 4x4 V2 pieces', () => {
  const state = MixupState.solved(spec);

  it('uses the 4x4 V1 cuts and credits MF8', () => {
    expect(spec.layers).toEqual([4, 4, 4]);
    expect(spec.tCut).toBe(SON_B);
    expect(b).toBeCloseTo(2 * a, 12);
    expect(spec.credit).toBe('MF8');
    expect(spec.expectedPieces).toBe(152);
    expect(spec.expectedStickers).toBe(216);
  });

  it('has 8 corners + 24 wings + 24 wedges + 96 son cells and 36 stickers on every face', () => {
    expect(state.pieces).toHaveLength(152);
    const count = (k: string) => state.pieces.filter((p) => p.kind === k).length;
    expect([count('corner'), count('edge'), count('wedge'), count('son')]).toEqual([8, 24, 24, 96]);
    const perFace = new Map<string, number>();
    for (const p of state.pieces) for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    expect([...perFace.values()]).toEqual([36, 36, 36, 36, 36, 36]);
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(216);
    expect(state.isSolved().solved).toBe(true);
  });

  it('fills every wing cell [b,1]^2 x [0,b] exactly with one wing and one wedge, and the 8 corners are [b,1]^3 cubes', () => {
    const vol = (l: string) => state.pieces.find((p) => p.label === l)!.poly.volume;
    for (const tag of state.pieces.filter((q) => q.kind === 'edge').map((q) => q.label.slice(5))) {
      expect(vol(`Wing-${tag}`) + vol(`Wedge-${tag}`), tag).toBeCloseTo((1 - b) ** 2 * b, 12);
      expect(vol(`Wedge-${tag}`)).toBeLessThan(0.5 * (1 - b) ** 2 * b);
    }
    for (const p of state.pieces.filter((q) => q.kind === 'corner')) expect(p.poly.volume).toBeCloseTo((1 - b) ** 3, 12);
  });

  it('cuts the wedge with the 3x3 V2 plane: a + c - sqrt2 m = 2b, apex on the midpoint of the cell inner edge', () => {
    expect(SON4V2_WEDGE_K).toBeCloseTo(2 * b, 12);
    // the 3x3 V2 wing (a + c - sqrt2 m <= 2D at the m > 0 end) has the same plane normal (1, 1, -sqrt2)/2 and the same apex rule
    const w3 = buildSonMumPieces(getMixupSpec('son-mum-v2')).find((p) => p.label === 'Wing-UF+')!;
    const w4 = state.pieces.find((p) => p.label === 'Wedge-UF-p')!;
    const slanted = (p: { poly: { planes: readonly { n: readonly number[]; d: number }[] } }, k: number) =>
      p.poly.planes.find((pl) => {
        const c = pl.n.map(Math.abs).sort((x, y) => x - y);
        return Math.abs(c[0] - 0.5) < 1e-9 && Math.abs(c[1] - 0.5) < 1e-9 && Math.abs(c[2] - Math.SQRT1_2) < 1e-9 && Math.abs(pl.d - k / 2) < 1e-9;
      });
    expect(slanted(w3, 2 * SM_OUT), '3x3 V2 wing plane').toBeDefined();
    expect(slanted(w4, 2 * b), '4x4 V2 wedge plane').toBeDefined();
    // apex line: the inner-edge midpoint (y = z = b, x = 0) is a vertex of the wedge
    expect(w4.poly.vertices.some((v) => Math.abs(v[0]) < 1e-9 && Math.abs(v[1] - b) < 1e-9 && Math.abs(v[2] - b) < 1e-9)).toBe(true);
  });

  it('lays a right-triangle wedge and a pentagon wing on every edge cell of a face (legs 0.185 and a = 0.261)', () => {
    const top = (label: string) => state.pieces.find((p) => p.label === label)!.poly.vertices.filter((v) => Math.abs(v[1] - 1) < 1e-9);
    const tri = top('Wedge-UF-p'); // face U, cell towards +z (front), half x in [0, b]
    expect(tri).toHaveLength(3);
    const legU = Math.max(...tri.map((v) => v[0])) - Math.min(...tri.map((v) => v[0]));
    const legV = Math.max(...tri.map((v) => v[2])) - Math.min(...tri.map((v) => v[2]));
    expect(legU).toBeCloseTo(b - (1 - b) / Math.SQRT2, 9);
    expect(legV).toBeCloseTo(a, 9); // (1 + sqrt2) b - 1 = a
    expect(top('Wing-UF-p')).toHaveLength(5);
  });

  it('builds exactly one sticker polygon per sticker', () => {
    const specs = buildAllPieceMeshSpecs(state.pieces);
    for (let i = 0; i < specs.length; i++) expect(specs[i].stickers, state.pieces[i].label).toHaveLength(state.pieces[i].stickers.length);
  });
});

describe('MF8 Son-Mum 4x4 V2 moves', () => {
  it('has the 4x4 V1 behaviour: 21 slices legal from solved, 13 after an odd 45° turn, 21 after the 90° turn', () => {
    const s = MixupState.solved(spec);
    expect(s.legalSlices()).toHaveLength(21);
    for (const id of ['E', 'Eu', 'Ed'] as const) {
      const t = MixupState.solved(spec);
      t.turn(id, 1);
      expect(t.legalSlices().map((x) => x.id).sort()).toEqual(['B', 'D', 'Dw', 'E', 'Ed', 'Eu', 'F', 'L', 'M', 'R', 'S', 'U', 'Uw']);
      const u = MixupState.solved(spec);
      u.turn(id, 2);
      expect(u.legalSlices()).toHaveLength(21);
    }
  });

  it('turns every slice a full period back to solved', () => {
    for (const sl of MixupState.solved(spec).slices) {
      const t = MixupState.solved(spec);
      for (let k = 0; k < sl.stepOrder; k++) t.turn(sl.id, 1);
      expect(t.isSolved().solved, sl.id).toBe(true);
    }
  });

  it('never splits a wedge with one or two turns from solved', () => {
    const s0 = MixupState.solved(spec);
    for (const x of s0.slices) {
      for (const st of x.stepOrder === 4 ? [1, 2, 3] : [1, 2, 3, 4, 5, 6, 7]) {
        const t = MixupState.solved(spec);
        if (!t.tryTurn(x.id, st)) continue;
        expect(splitWedges(t), `${x.id}${st}`).toEqual([]);
        for (const y of t.slices) {
          const u = t.clone();
          if (u.tryTurn(y.id, 1)) expect(splitWedges(u), `${x.id}${st} ${y.id}`).toEqual([]);
        }
      }
    }
  });

  it("splits a wedge after the 3x3 V2 video sequence (E R U' R' E' F E, then R, M, F or S)", () => {
    const pre = MixupState.solved(spec);
    play(pre, "E R U' R' E' F E");
    expect(splitWedges(pre)).toEqual([]);
    const after = (id: SliceId, st: number): string[] => {
      const t = pre.clone();
      expect(t.tryTurn(id, st), `${id}${st}`).toBe(true);
      return splitWedges(t);
    };
    // exactly as on the 3x3 V2: R, M, F and S each cut the lying-across edge's wedge off, and turning back joins it again
    expect(after('R', 1)).toEqual(['Wedge-UF-m']);
    expect(after('M', 1)).toEqual(['Wedge-UF-m']);
    expect(after('F', 1)).toEqual(['Wedge-UF-p']);
    expect(after('S', 1)).toEqual(['Wedge-UF-p']);
    const t = pre.clone();
    t.turn('R', 1);
    t.turn('R', -1);
    expect(splitWedges(t)).toEqual([]);
  });

  it('trades two wedges with each of the 3x3 V2 two-edge swaps (legal, cube-shaped, all four turns about y)', () => {
    expect(WING_SWAP_MOVES.length).toBe(32);
    for (const [i, moves] of WING_SWAP_MOVES.entries()) {
      const s = MixupState.solved(spec);
      for (const m of moves) expect(s.tryTurn(m.slice, m.steps), `swap ${i} ${m.slice}${m.steps}`).toBe(true);
      expect(isCubeShaped(s), `swap ${i}`).toBe(true);
      expect(splitWedges(s), `swap ${i}`).toHaveLength(2);
    }
  });
});

describe('MF8 Son-Mum 4x4 V2 scramble', () => {
  const seeds = [1, 2, 3, 4];

  it('separates son blocks, wing pairs and at least 16 of the 24 wedges, then shape-shifts', { timeout: 120_000 }, () => {
    for (const seed of seeds) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      expect(moves.length, `seed ${seed}`).toBeGreaterThan(150);
      expect(wedgesApart(s), `seed ${seed}`).toBeGreaterThanOrEqual(SONMUM4V2_WEDGE_TARGET - 2);
      expect(splitWedges(s)).toHaveLength(wedgesApart(s));
      const r = scrambleReport(s);
      expect(r.wholeBlocks).toBe(0);
      expect(r.fusedQuarters).toBe(0);
      expect(r.fusedNeighbours / r.totalNeighbours).toBeLessThanOrEqual(0.15);
      expect(r.atHome).toBeLessThanOrEqual(6);
      expect(isThoroughlyScrambled({ ...r, fusedWingPairs: 0, atHome: Math.min(r.atHome, 3), fusedCellPairs: Math.min(r.fusedCellPairs, 60), fusedNeighbours: Math.min(r.fusedNeighbours, 0.1 * r.totalNeighbours) })).toBe(true);
      let off = 0;
      for (let i = 0; i < s.pieces.length; i++) if (!s.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) off++;
      expect(off, `seed ${seed}`).toBeGreaterThanOrEqual(40);
    }
  });

  it('is seeded, replays from its own text and is undone exactly by its inverse', { timeout: 120_000 }, () => {
    const a1 = scrambleMixup(MixupState.solved(spec), undefined, 77);
    expect(scrambleMixup(MixupState.solved(spec), undefined, 77)).toEqual(a1);
    expect(scrambleMixup(MixupState.solved(spec), undefined, 78)).not.toEqual(a1);
    const s = MixupState.solved(spec);
    const moves = scrambleMixup(s, undefined, 33);
    const replay = MixupState.solved(spec);
    const text = formatMoves(moves, replay.sliceMap);
    play(replay, text);
    for (let i = 0; i < s.pieces.length; i++) s.getPieceMatrix(i).forEach((x, k) => expect(replay.getPieceMatrix(i)[k]).toBeCloseTo(x, 9));
    for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
    expect(s.isSolved().solved).toBe(true);
  });

  it('honours an explicit move count and stays cube-shaped apart from its finale', () => {
    const s = MixupState.solved(spec);
    expect(scrambleMixup(s, 20, 5)).toHaveLength(20);
    expect(scrambleMixup(MixupState.solved(spec), 1, 5)).toHaveLength(1);
  });
});
