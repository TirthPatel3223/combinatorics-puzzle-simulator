import { describe, expect, it } from 'vitest';
import { CORNERS, FACES, type Move, colorOf, invertMove } from '../../src/mefferts4d8/geometry';
import { formatMove, invertSequence, parseSequence } from '../../src/mefferts4d8/notation';
import { partAt } from '../../src/mefferts4d8/pick';
import { PIECES, STICKER_COUNT } from '../../src/mefferts4d8/pieces';
import { bodyGeometry, stickerOutline } from '../../src/mefferts4d8/render/meshes';
import { LAYER_TURNS, MAX_PAIRS, scrambleMoves, tables } from '../../src/mefferts4d8/scramble';
import { State } from '../../src/mefferts4d8/state';
import { EXAMPLES } from '../../src/mefferts4d8/ui/panel';
import { mulberry32 } from '../../src/puzzle/moves';
import { dot } from '../../src/puzzle/vec';

const after = (moves: readonly Move[], s = State.solved()) => {
  for (const m of moves) s.apply(m);
  return s;
};

describe("Meffert's 4D8", () => {
  it('has eight black pieces and eight tips with four stickers, one of each colour', () => {
    expect(PIECES).toHaveLength(16);
    expect(STICKER_COUNT).toBe(32);
    for (const p of PIECES) expect(p.stickers.map((s) => s.color).sort()).toEqual(p.tip ? [0, 1, 2, 3] : []);
    for (const c of CORNERS) expect(colorOf(c.signs.map((v) => -v) as unknown as typeof c.signs)).toBe(colorOf(c.signs));
  });

  it('keeps every body in its own octant, so no turn can block', () => {
    for (const p of PIECES) {
      const at = bodyGeometry(p).getAttribute('position');
      const { signs } = CORNERS[p.corner];
      for (let i = 0; i < at.count; i++) expect(Math.min(at.getX(i) * signs[0], at.getY(i) * signs[1], at.getZ(i) * signs[2])).toBeGreaterThan(-1e-6);
      for (const s of p.stickers) for (const v of stickerOutline(s)) expect(dot(v, s.normal)).toBeGreaterThan(0.57);
    }
  });

  it('turns: four quarters or three thirds do nothing, and a move undoes itself', () => {
    const all: Move[] = [...FACES.map((_, i) => ({ tip: false, i, k: 1 as const })), ...CORNERS.map((_, i) => ({ tip: true, i, k: 1 as const }))];
    for (const m of all) {
      const s = State.solved();
      expect(s.members(m)).toHaveLength(m.tip ? 1 : 8);
      for (let n = 1; n <= (m.tip ? 3 : 4); n++) {
        s.apply(m);
        expect(s.isSolved()).toBe(n === (m.tip ? 3 : 4));
      }
      expect(after([m, invertMove(m)]).isSolved()).toBe(true);
    }
    // Turning both halves is the solved puzzle held another way.
    expect(after(parseSequence("R L'")).isSolved()).toBe(true);
  });

  it('turns clockwise as seen from outside', () => {
    const at = (text: string, home: string) => {
      const s = after(parseSequence(text));
      return CORNERS[s.slot(8 + CORNERS.findIndex((c) => c.name === home))].name;
    };
    expect(at('U', 'ufr')).toBe('ufl');
    expect(at('R', 'ufr')).toBe('ubr');
    expect(at('F', 'ufl')).toBe('ufr');
  });

  it('reads and writes its notation', () => {
    const text = "R U2 F' ufr dbl' B D L";
    expect(parseSequence(text).map(formatMove).join(' ')).toBe(text);
    expect(after([...parseSequence('[R, U]3 (F ufr)2'), ...invertSequence(parseSequence('[R, U]3 (F ufr)2'))]).isSolved()).toBe(true);
    expect(parseSequence('ufr2').map(formatMove)).toEqual(["ufr'"]);
    expect(() => parseSequence('R x')).toThrow();
  });

  it('has examples that do what they say', () => {
    const state = (name: string) => after(parseSequence(EXAMPLES.find((e) => e.name === name)!.text));
    expect(state('Swap two tips').wrongTips()).toBe(2);
    expect(state('Twist the front tips').wrongTips()).toBe(4);
  });

  it('picks the tip on its small end and the nearest face elsewhere', () => {
    const { signs } = CORNERS[0];
    expect(partAt([signs[0] * 0.75, signs[1] * 0.75, signs[2] * 0.75])).toEqual({ tip: true, i: 0 });
    expect(FACES[partAt([0.1, 0.1, 1]).i].name).toBe('F');
  });

  it('scrambles: every arrangement is reachable, all moves listed, few neighbours left, undo solves it', () => {
    expect(tables().depth).toHaveLength(5040);
    const rng = mulberry32(5);
    let pairs = 0;
    let wrong = 0;
    const seen = new Set<string>();
    for (let n = 0; n < 200; n++) {
      const moves = scrambleMoves(rng);
      expect(moves.filter((m) => !m.tip)).toHaveLength(LAYER_TURNS);
      const s = after(moves);
      expect(s.pairsTogether()).toBeLessThanOrEqual(MAX_PAIRS);
      pairs += s.pairsTogether() / 200;
      wrong += s.wrongTips() / 200;
      seen.add(CORNERS.map((_, i) => s.poseIndex(i + 8)).join());
      expect(after(invertSequence(moves), s).isSolved()).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(195);
    expect(pairs).toBeLessThan(0.6);
    expect(wrong).toBeGreaterThan(5);
  });
});
