import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../../src/camosq2/examples';
import { CELLS, PIECE_COUNT, pieceMatrices, wedgePiece } from '../../src/camosq2/geometry';
import { checkSequence, formatMove, mergeMoves, parseSequence } from '../../src/camosq2/notation';
import { CamoState, FACES, type Move, RINGS, frameIsProper, half, invertMove, ringTurn } from '../../src/camosq2/state';
import { type Vec3, axisAngleMat3, mat3Equal, mat3Mul, mat3Vec } from '../../src/puzzle/vec';
import { FACE_AXES } from '../../src/camosq2/state';

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
/** Any legal move at random, rings and halves alike. */
function randomMove(s: CamoState, random: () => number): Move {
  const free = s.freeFaces();
  if (free.length && random() < 0.6) {
    return ringTurn(free[Math.floor(random() * free.length)], RINGS[random() < 0.5 ? 0 : 1], 1 + Math.floor(random() * 15));
  }
  return half(FACES[Math.floor(random() * 6)], ([1, 2, -1] as const)[Math.floor(random() * 3)]);
}

describe('2x2x6 SQ2: pieces', () => {
  it('has eight bricks and 64 wedges that fill the cuboid but for the hole', () => {
    expect(CELLS.length).toBe(72);
    expect(PIECE_COUNT).toBe(72);
    for (let c = 0; c < 8; c++) expect(frameIsProper(c)).toBe(true);
    const volume = CELLS.reduce((sum, c) => sum + c.poly.volume, 0);
    // The hole is sixteen triangles of height 0.1 through the four layers of wedges.
    const hole = 16 * 0.1 * 0.1 * Math.tan(Math.PI / 16) * 2;
    expect(volume).toBeCloseTo(12 - hole, 9);
  });

  it('has 16 + 16 + 4 stickers of every kind a side needs', () => {
    const count = (face: string) => CELLS.flatMap((c) => c.stickers).filter((s) => s.face === face).length;
    expect([count('+y'), count('-y')]).toEqual([16, 16]);
    // four layers of four wedges and two layers of two bricks
    for (const f of ['+x', '-x', '+z', '-z']) expect(count(f)).toBe(20);
  });
});

describe('2x2x6 SQ2: moves', () => {
  it('turns every piece exactly as the hand would', () => {
    const random = rng(5);
    const s = CamoState.solved();
    let before = pieceMatrices(s);
    for (let n = 0; n < 1500; n++) {
      const m = randomMove(s, random);
      const moving = new Set<number>();
      if (m.kind === 'half') {
        for (const c of s.cornersOn(m.face)) {
          moving.add(c);
          for (const r of RINGS) for (let k = 0; k < 4; k++) moving.add(wedgePiece(r, s.wedges[r][c * 4 + k]));
        }
        expect(moving.size).toBe(36);
      } else {
        for (const slot of s.ringSlots(m.face)) moving.add(wedgePiece(m.ring, s.wedges[m.ring][slot]));
        expect(moving.size).toBe(16);
      }
      const degrees = m.kind === 'half' ? -90 * m.amount : -22.5 * m.steps;
      const q = axisAngleMat3(FACE_AXES[m.face], (degrees * Math.PI) / 180);
      s.apply(m);
      const after = pieceMatrices(s);
      for (let p = 0; p < PIECE_COUNT; p++) expect(mat3Equal(after[p], moving.has(p) ? mat3Mul(q, before[p]) : before[p], 1e-6)).toBe(true);
      before = after;
    }
  });

  it('never lets a piece cross a plane that something turns against', () => {
    const random = rng(9);
    const s = CamoState.solved();
    const inside = (p: number, m: ReturnType<typeof pieceMatrices>[number]) => CELLS[p].poly.vertices.map((v) => mat3Vec(m, v));
    for (let n = 0; n < 250; n++) {
      s.apply(randomMove(s, random));
      const at = pieceMatrices(s);
      const corners: Vec3[][] = at.map((m, p) => inside(p, m));
      // Halves: every piece lies in one octant.
      for (const vs of corners) for (const i of [0, 1, 2]) {
        expect(Math.min(...vs.map((v) => v[i])) > -1e-9 || Math.max(...vs.map((v) => v[i])) < 1e-9).toBe(true);
      }
      // Rings: nothing but the ring itself is in its layer.
      for (const f of s.freeFaces()) {
        const a = FACE_AXES[f];
        for (const r of RINGS) {
          const [low, high] = r === 'o' ? [1, 1.5] : [0, 0.5];
          const own = new Set(s.ringSlots(f).map((slot) => wedgePiece(r, s.wedges[r][slot])));
          expect(own.size).toBe(16);
          corners.forEach((vs, p) => {
            const h = vs.map((v) => v[0] * a[0] + v[1] * a[1] + v[2] * a[2]);
            const between = Math.min(...h) < high - 1e-9 && Math.max(...h) > low + 1e-9;
            expect(between).toBe(own.has(p));
          });
        }
      }
    }
  });

  it('undoes', () => {
    const random = rng(3);
    const s = CamoState.solved();
    const done: Move[] = [];
    for (let n = 0; n < 2000; n++) {
      const m = randomMove(s, random);
      done.push(m);
      s.apply(m);
    }
    expect(s.isSolved()).toBe(false);
    for (const m of done.reverse()) s.apply(invertMove(m));
    expect(s.key()).toBe(CamoState.solved().key());
  });

  it('has rings only where the four corners point outwards', () => {
    const s = CamoState.solved();
    expect(s.freeFaces()).toEqual(['U', 'D']);
    for (const m of parseSequence('R2 U F2 D')) s.apply(m);
    expect(s.freeFaces()).toEqual(['U', 'D']);
    s.apply(half('R', 1));
    expect(s.freeFaces()).toEqual([]);
    expect(() => s.apply(ringTurn('U', 'o', 1))).toThrow();
    expect(() => checkSequence(s, parseSequence('Uo1'))).toThrow(/Move 1/);
    // Both halves over: the whole puzzle lies down.
    const t = CamoState.solved();
    for (const m of parseSequence("R L'")) t.apply(m);
    expect(t.freeFaces()).toEqual(['F', 'B']);
    expect(t.isSolved()).toBe(true);
  });

  it('knows solved, the outline, and wedges that look alike', () => {
    const at = (text: string) => {
      const s = CamoState.solved();
      const moves = parseSequence(text);
      checkSequence(s, moves);
      for (const m of moves) s.apply(m);
      return s;
    };
    expect(at('Uo15 Uo1').isSolved()).toBe(true);
    expect(at('Uo4').isCuboid()).toBe(true);
    expect(at('Uo4').isSolved()).toBe(false);
    expect(at('Uo1').isCuboid()).toBe(false);
    expect(at("U Uo4' Ui4'").isSolved()).toBe(false);
    expect(at('U U D').isSolved()).toBe(false);
    expect(at("U D'").isSolved()).toBe(true);
    // An inner wedge of one end has a twin at the other: swap two of one colour and shape and it is solved still.
    const s = CamoState.solved();
    const twin = Array.from({ length: 32 }, (_, w) => w).filter((w) => {
      const colour = (n: number) => String(CELLS[wedgePiece('i', n)].stickers.map((x) => x.face));
      return w > 0 && (w & 3) === 0 && colour(w) === colour(0);
    });
    expect(twin.length).toBe(1);
    [s.wedges.i[0], s.wedges.i[twin[0]]] = [twin[0], 0];
    expect(s.isSolved()).toBe(true);
    [s.wedges.o[0], s.wedges.o[twin[0]]] = [twin[0], 0];
    expect(s.isSolved()).toBe(false);
  });

  it('reads and writes its notation', () => {
    const text = "U R' F2 Uo3 Di8 Bo7'";
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
    expect(formatMove(parseSequence("Uo12")[0])).toBe("Uo4'");
    expect(() => parseSequence('Q')).toThrow();
    expect(() => parseSequence('Uo16')).toThrow();
    expect(mergeMoves(parseSequence("U U Uo3 Uo2 R R'")).map(formatMove)).toEqual(['U2', 'Uo5']);
  });

  it('has working examples', () => {
    for (const e of EXAMPLES) {
      const s = CamoState.solved();
      const moves = parseSequence(e.text);
      checkSequence(s, moves);
      for (const m of moves) s.apply(m);
      expect(s.isSolved(), e.name).toBe(false);
      expect(s.isCuboid(), e.name).toBe(e.name !== 'New shape');
    }
  });
});
