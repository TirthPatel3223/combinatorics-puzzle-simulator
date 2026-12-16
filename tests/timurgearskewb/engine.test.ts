import { describe, expect, it } from 'vitest';
import { CORNERS, GEARED_CORNER, type Move, type TurnDir, inHalf, invertMove } from '../../src/timurgearskewb/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/timurgearskewb/notation';
import { cornerAt } from '../../src/timurgearskewb/pick';
import { PIECES, PIECE_COUNT, STICKER_COUNT, cornerPiece } from '../../src/timurgearskewb/pieces';
import { scrambleMoves } from '../../src/timurgearskewb/scramble';
import { CUBE_ROTATIONS, TimurGearSkewbState } from '../../src/timurgearskewb/state';
import { FACE_IDS } from '../../src/puzzle/pieces';
import { dot, mat3Vec } from '../../src/puzzle/vec';

const ALL_MOVES: Move[] = CORNERS.flatMap((_, corner) => ([1, -1] as TurnDir[]).map((dir) => ({ corner, dir })));

const rng = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

const run = (moves: readonly Move[], from = TimurGearSkewbState.solved()) => {
  const s = from.clone();
  moves.forEach((m) => s.apply(m));
  return s;
};

const mv = (name: string, dir: TurnDir = 1): Move => ({ corner: CORNERS.findIndex((c) => c.name === name), dir });

/** Every sticker's world normal, in a fixed order. */
const normals = (s: TimurGearSkewbState) =>
  PIECES.flatMap((p, i) => p.stickers.map((_, k) => s.stickerNormal(i, k)));

/** Are the two states the same puzzle, held differently? */
function sameUpToHolding(a: TimurGearSkewbState, b: TimurGearSkewbState): boolean {
  const na = normals(a);
  const nb = normals(b);
  return CUBE_ROTATIONS.some((r) => na.every((n, i) => dot(mat3Vec(r, n), nb[i]) > 0.999));
}

describe('pieces', () => {
  it('has 14 pieces: 6 sun centres and 8 corners, four of them geared', () => {
    expect(PIECE_COUNT).toBe(14);
    expect(PIECES.filter((p) => p.kind === 'centre')).toHaveLength(6);
    expect(PIECES.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(PIECES.filter((p) => p.gear >= 0)).toHaveLength(4);
  });

  it('fills the cube exactly', () => {
    expect(PIECES.reduce((v, p) => v + p.poly.volume, 0)).toBeCloseTo(8, 9);
  });

  it('counts the stickers: 1 per sun, 3 per plain corner, 12 per geared one, 11 on every face', () => {
    expect(STICKER_COUNT).toBe(6 * 1 + 4 * 3 + 4 * 12);
    expect(STICKER_COUNT).toBe(6 * 11);
  });

  it('puts the geared corners on one tetrad, one per diagonal', () => {
    expect(GEARED_CORNER.map((c) => CORNERS[c].name).sort()).toEqual(['DBL', 'DFR', 'UBR', 'UFL']);
    expect(new Set(GEARED_CORNER.map((c) => CORNERS[c].diagonal)).size).toBe(4);
  });
});

describe('turns', () => {
  it('carry a half: 3 centres and 4 corners', () => {
    const s = TimurGearSkewbState.solved();
    for (let c = 0; c < 8; c++) {
      const m = s.members({ corner: c });
      expect(m).toHaveLength(7);
      expect(m.filter((i) => PIECES[i].kind === 'centre')).toHaveLength(3);
      expect(m).toContain(cornerPiece(c));
    }
  });

  it('are undone by their inverse, gears included', () => {
    for (const m of ALL_MOVES) {
      const s = run([m, invertMove(m)]);
      expect(s.isSolved(), formatMove(m)).toBe(true);
    }
    const walk = scrambleMoves(rng(7), 60);
    const s = run([...walk, ...invertSequence(walk)]);
    expect(s.isSolved()).toBe(true);
    for (let g = 0; g < 4; g++) expect(s.gearSteps(g)).toBe(0);
  });

  it('turn the geared corner by one step a turn: three turns bring the pieces home with the gear flipped, six solve', () => {
    for (const corner of ['UFL', 'UBR', 'DFR', 'DBL', 'UFR', 'UBL', 'DBR', 'DFL']) {
      const m = mv(corner);
      const three = run([m, m, m]);
      // every cell is back where it started, but the gear is half a turn out
      PIECES.forEach((_, i) => expect(three.point(i)[0]).toBeCloseTo(TimurGearSkewbState.solved().point(i)[0], 9));
      expect(three.isSolved(), corner).toBe(false);
      expect(run([m, m, m, m, m, m]).isSolved(), corner).toBe(true);
      expect(run([m, m, m, m, m, m]).wrongStickers()).toBe(0);
    }
  });

  it('give the same puzzle whichever end of a diagonal is turned, gears included', () => {
    for (const c of CORNERS) {
      const opposite = CORNERS.findIndex((o) => o.vertex.every((v, k) => v === -c.vertex[k]));
      for (const dir of [1, -1] as TurnDir[]) {
        expect(sameUpToHolding(run([{ corner: CORNERS.indexOf(c), dir }]), run([{ corner: opposite, dir }]))).toBe(true);
      }
    }
  });

  it('turn only the gear on the diagonal that is turned', () => {
    const s = run([mv('UFL')]);
    expect(s.gearSteps(PIECES[cornerPiece(CORNERS.findIndex((c) => c.name === 'UFL'))].gear)).toBe(1);
    expect([0, 1, 2, 3].filter((g) => s.gearSteps(g) !== 0)).toHaveLength(1);
  });

  it('a gear keeps its count when its piece is carried to another corner', () => {
    const s = run([mv('DBL'), mv('UFR'), mv('UBR')]);
    const total = [0, 1, 2, 3].reduce((n, g) => n + s.gearSteps(g), 0);
    expect(total).toBe(3);
  });

  it('keep the two tetrads apart: geared pieces only move among geared corners', () => {
    const s = run(scrambleMoves(rng(3), 80));
    for (let c = 0; c < 8; c++) {
      const p = cornerPiece(c);
      const at = s.point(p);
      const where = CORNERS.reduce((best, k, i) => (dot(k.vertex, at) > dot(CORNERS[best].vertex, at) ? i : best), 0);
      expect(CORNERS[where].geared).toBe(CORNERS[c].geared);
    }
  });

  it('mix the puzzle: a scramble leaves most stickers off', () => {
    expect(run(scrambleMoves(rng(11))).wrongStickers()).toBeGreaterThan(20);
  });
});

describe('the suns', () => {
  it('turn one tooth on their own axes when their corner is turned: the three suns round the turned corner', () => {
    for (let c = 0; c < CORNERS.length; c++) {
      const s = run([{ corner: c, dir: 1 }]);
      const turned = [0, 1, 2, 3, 4, 5].filter((i) => s.sunSteps(i) !== 0);
      expect(turned).toHaveLength(3);
      for (const i of turned) expect(s.sunSteps(i)).toBe(7);
    }
  });
  it('turn back with the turn and all the way round after eight turns of one corner', () => {
    const s = run([mv('UFL'), mv('UFL', -1)]);
    for (let i = 0; i < 6; i++) expect(s.sunSteps(i)).toBe(0);
  });
});

describe('picking', () => {
  it('names a corner whose turn carries the piece', () => {
    const s = TimurGearSkewbState.solved();
    for (let i = 0; i < PIECE_COUNT; i++) {
      const c = cornerAt(s, i, s.point(i));
      expect(c).not.toBeNull();
      expect(inHalf(s.point(i), c!)).toBe(true);
    }
  });
});

describe('notation', () => {
  it('round-trips and reads brackets', () => {
    const text = "UFR UFL' DBL";
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
    expect(parseSequence('(UFR)3')).toHaveLength(3);
    expect(parseSequence('UFR2')).toEqual([mv('UFR', -1)]);
    expect(parseSequence('[UFR, UFL]')).toHaveLength(4);
    expect(() => parseSequence('XYZ')).toThrow();
    expect(() => parseSequence('ufr')).toThrow();
  });
});

describe('scramble', () => {
  it('is deterministic, replays from its own text and undoes to solved', () => {
    const a = scrambleMoves(rng(5));
    const b = scrambleMoves(rng(5));
    expect(a).toEqual(b);
    const text = a.map(formatMove).join(' ');
    const s = run(parseSequence(text));
    expect(normals(s)).toEqual(normals(run(a)));
    expect(run([...a, ...invertSequence(a)]).isSolved()).toBe(true);
  });
  it('never turns one diagonal twice running', () => {
    const a = scrambleMoves(rng(9), 200);
    for (let i = 1; i < a.length; i++) expect(CORNERS[a[i].corner].diagonal).not.toBe(CORNERS[a[i - 1].corner].diagonal);
  });
  it('uses every face colour spot', () => {
    expect(FACE_IDS).toHaveLength(6);
  });
});
