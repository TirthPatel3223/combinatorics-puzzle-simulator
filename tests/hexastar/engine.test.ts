import { describe, expect, it } from 'vitest';
import { HEX_PIECES, STICKER_COUNT } from '../../src/hexastar/pieces';
import { HexState, invertMove, type HexMove } from '../../src/hexastar/state';
import { AXIS_ORDER, LAYER_ORDER, HALF_ORDER } from '../../src/hexastar/geometry';
import { formatAlgorithm, parseAlgorithm } from '../../src/hexastar/notation';
import { generateHexScramble } from '../../src/hexastar/scramble';

describe('Hexastar pieces', () => {
  it('has the sticker counts of the photo fit', () => {
    const per: Record<string, number> = {};
    for (const p of HEX_PIECES) for (const s of p.stickers) per[s.face] = (per[s.face] ?? 0) + 1;
    for (const f of ['s30', 's90', 's150', 's210', 's270', 's330']) expect(per[f]).toBe(29);
    expect(per.top).toBe(per.bottom);
    expect(STICKER_COUNT).toBe(Object.values(per).reduce((a, b) => a + b, 0));
    expect(per.top).toBe(43);
    expect(HEX_PIECES.length).toBe(206);
  });

  it('every piece lies in exactly one layer (z layers are unbandaged)', () => {
    const s = new HexState();
    const sets = LAYER_ORDER.map((a) => new Set(s.checkTurn(a).moving));
    const total = sets.reduce((n, x) => n + x.size, 0);
    expect(total).toBe(HEX_PIECES.length);
  });
});

describe('Hexastar turns', () => {
  it('every axis turns from solved', () => {
    const s = new HexState();
    for (const a of AXIS_ORDER) expect(s.canTurn(a)).toBe(true);
    expect(s.isSolved()).toBe(true);
  });

  it('layer turns of 60/120/180 degrees keep the prism and six of them return to solved', () => {
    const s = new HexState();
    for (const axis of LAYER_ORDER) {
      const t = s.clone();
      t.applyMut({ axis, steps: 2 });
      expect(t.isPrismShape()).toBe(true);
      expect(t.isSolved()).toBe(false);
      for (let i = 0; i < 5; i++) t.applyMut({ axis, steps: 2 });
      expect(t.isSolved()).toBe(true);
      expect(t.movedCount()).toBe(0);
    }
  });

  it('a 30 degree layer turn breaks the shape and blocks every tilted half, but not the other layers', () => {
    const t = new HexState();
    t.applyMut({ axis: 'U', steps: 1 });
    expect(t.isPrismShape()).toBe(false);
    for (const a of LAYER_ORDER) expect(t.canTurn(a)).toBe(true);
    expect(HALF_ORDER.some((a) => t.canTurn(a))).toBe(false);
  });

  it('tilted turns are jumbling: shape breaks and most axes are blocked', () => {
    for (const axis of [HALF_ORDER[0], HALF_ORDER[7]]) {
      const t = new HexState();
      t.applyMut({ axis, steps: 2 });
      expect(t.isPrismShape()).toBe(false);
      expect(t.unlockedAxes().length).toBeLessThan(6);
      expect(t.unlockedAxes()).toContain(axis);
    }
  });

  it('a random walk followed by its inverse returns to solved', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const t = new HexState();
    const done: HexMove[] = [];
    for (let i = 0; i < 60; i++) {
      const free = t.unlockedAxes();
      const axis = free[Math.floor(rnd() * free.length)];
      const steps = Math.floor(rnd() * 6) + 1;
      const m: HexMove = { axis, steps: rnd() < 0.5 ? steps : -steps };
      if (t.applyMut(m).ok) done.push(m);
    }
    expect(done.length).toBeGreaterThan(10);
    for (const m of done.reverse()) expect(t.applyMut(invertMove(m)).ok).toBe(true);
    expect(t.isSolved()).toBe(true);
    expect(t.movedCount()).toBe(0);
  });
});

describe('Hexastar notation', () => {
  it('round-trips', () => {
    const text = "U E' D.3 B1 B12.1' B7.6 B3'";
    expect(formatAlgorithm(parseAlgorithm(text))).toBe("U E' D.3 B1 B12.1' B7.6 B3'");
    expect(() => parseAlgorithm('X')).toThrow();
    expect(() => parseAlgorithm('A1')).toThrow();
    expect(() => parseAlgorithm('B13')).toThrow();
    expect(() => parseAlgorithm('U.12')).toThrow();
  });
});

describe('Hexastar scramble', () => {
  it('plays only legal moves, is reproducible, and really mixes the pieces', () => {
    const moves = generateHexScramble(12345);
    expect(moves).toEqual(generateHexScramble(12345));
    expect(moves.length).toBeGreaterThan(20);
    const s = new HexState();
    for (const m of moves) expect(s.applyMut(m).ok).toBe(true);
    expect(s.isSolved()).toBe(false);
    expect(s.movedCount()).toBeGreaterThan(HEX_PIECES.length * 0.6);
    // undo it
    for (const m of [...moves].reverse()) expect(s.applyMut(invertMove(m)).ok).toBe(true);
    expect(s.isSolved()).toBe(true);
  });
});
