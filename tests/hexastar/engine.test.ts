import { describe, expect, it } from 'vitest';
import { HEX_PIECES, STICKER_COUNT } from '../../src/hexastar/pieces';
import { HexState, invertMove, moveAngleRad, type HexMove } from '../../src/hexastar/state';
import { AXIS_ORDER, HALF_ORDER, HALF_STOPS, LAYER_ORDER } from '../../src/hexastar/geometry';
import { formatAlgorithm, parseAlgorithm } from '../../src/hexastar/notation';
import { generateHexScramble } from '../../src/hexastar/scramble';

const deg = (r: number) => (r * 180) / Math.PI;
const STOPS = [1, -1, 2, -2, 3] as const;

describe('Hexastar pieces', () => {
  it('has the sticker counts of the photo fit', () => {
    const per: Record<string, number> = {};
    for (const p of HEX_PIECES) for (const s of p.stickers) per[s.face] = (per[s.face] ?? 0) + 1;
    for (const f of ['s30', 's90', 's150', 's210', 's270', 's330']) expect(per[f]).toBe(29);
    expect(per.top).toBe(43);
    expect(per.top).toBe(per.bottom);
    expect(STICKER_COUNT).toBe(Object.values(per).reduce((a, b) => a + b, 0));
    expect(HEX_PIECES.length).toBe(206);
  });

  it('every piece lies in exactly one layer (the z layers are unbandaged)', () => {
    const s = new HexState();
    const total = LAYER_ORDER.map((a) => s.checkTurn(a).moving.length).reduce((n, x) => n + x, 0);
    expect(total).toBe(HEX_PIECES.length);
  });
});

describe('Hexastar jumbling stops', () => {
  it('are 98.21, 147.80 and 180 degrees, found where one cut lands on another', () => {
    expect(HALF_STOPS.map(deg)).toEqual([expect.closeTo(98.213, 2), expect.closeTo(147.796, 2), expect.closeTo(180, 6)]);
  });

  it('a third axis unlocks at a stop, so turns chain (the sign picks which neighbours)', () => {
    const t = new HexState();
    t.applyMut({ axis: 'B1', steps: 2 });
    expect(t.unlockedAxes()).toEqual(['B1', 'B2', 'B10', 'B11']);
    expect(t.applyMut({ axis: 'B2', steps: 1 }).ok).toBe(true);
    const u = new HexState();
    u.applyMut({ axis: 'B1', steps: -2 });
    expect(u.unlockedAxes()).toEqual(['B1', 'B6', 'B9', 'B10']);
    const v = new HexState();
    v.applyMut({ axis: 'B1', steps: 1 });
    expect(v.unlockedAxes()).toEqual(['B1', 'B3', 'B10', 'B12']);
  });

  it('no 30-degree style turn exists: every half turn breaks the prism and frees only a few axes', () => {
    for (const axis of HALF_ORDER) {
      for (const steps of STOPS) {
        const t = new HexState();
        expect(t.applyMut({ axis, steps }).ok).toBe(true);
        expect(t.isPrismShape()).toBe(false);
        expect(t.unlockedAxes().length).toBeLessThanOrEqual(6);
        expect(t.unlockedAxes()).toContain(axis);
      }
    }
  });
});

describe('Hexastar turns', () => {
  it('every axis turns from solved', () => {
    const s = new HexState();
    for (const a of AXIS_ORDER) expect(s.canTurn(a)).toBe(true);
    expect(s.isSolved()).toBe(true);
  });

  it('layer turns keep the prism and six of 60 degrees return to solved', () => {
    for (const axis of LAYER_ORDER) {
      const t = new HexState();
      t.applyMut({ axis, steps: 1 });
      expect(t.isPrismShape()).toBe(true);
      expect(t.isSolved()).toBe(false);
      for (let i = 0; i < 5; i++) t.applyMut({ axis, steps: 1 });
      expect(t.isSolved()).toBe(true);
      expect(t.movedCount()).toBe(0);
      expect(deg(moveAngleRad({ axis, steps: 2 }))).toBeCloseTo(120, 9);
    }
  });

  it('only layer turns keep the prism shape: no shape-preserving state within two moves mixes layers', () => {
    const key = (s: HexState) => Array.from(s.orients).join(',');
    let frontier = [new HexState()];
    const seen = new Set([key(frontier[0])]);
    let prismStates = 0;
    for (let depth = 1; depth <= 2; depth++) {
      const next: HexState[] = [];
      for (const s of frontier) {
        for (const axis of AXIS_ORDER) {
          if (!s.canTurn(axis)) continue;
          for (const steps of STOPS) {
            const t = s.clone();
            t.applyMut({ axis, steps });
            if (seen.has(key(t))) continue;
            seen.add(key(t));
            next.push(t);
            if (t.isPrismShape()) {
              prismStates++;
              expect(t.mixing().layerChanged).toBe(0);
            }
          }
        }
      }
      frontier = next;
    }
    expect(prismStates).toBe(15 + 75); // layer turns only: 5 stops x 3 layers, then pairs
    expect(frontier.length).toBeGreaterThan(1000); // yet the jumbled space is large
  });

  it('a random walk of free turns followed by its inverse returns to solved', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const t = new HexState();
    const done: HexMove[] = [];
    for (let i = 0; i < 40; i++) {
      const free = t.unlockedAxes();
      const axis = free[Math.floor(rnd() * free.length)];
      const m: HexMove = { axis, steps: STOPS[Math.floor(rnd() * STOPS.length)] };
      if (t.applyMut(m).ok) done.push(m);
    }
    expect(done.length).toBeGreaterThan(30);
    for (const m of done.reverse()) expect(t.applyMut(invertMove(m)).ok).toBe(true);
    expect(t.isSolved()).toBe(true);
    expect(t.movedCount()).toBe(0);
  });
});

describe('Hexastar notation', () => {
  it('round-trips', () => {
    const text = "U E' D.2 B1 B12.2' B7.3 B3'";
    expect(formatAlgorithm(parseAlgorithm(text))).toBe("U E' D.2 B1 B12.2' B7.3 B3'");
    expect(parseAlgorithm('U.3')).toEqual([{ axis: 'U', steps: 3 }]);
    expect(parseAlgorithm("B3.3'")).toEqual([{ axis: 'B3', steps: 3 }]);
    expect(() => parseAlgorithm('X')).toThrow();
    expect(() => parseAlgorithm('A1')).toThrow();
    expect(() => parseAlgorithm('B13')).toThrow();
    expect(() => parseAlgorithm('U.4')).toThrow();
  });
});

describe('Hexastar scramble', () => {
  it('plays only legal moves, is reproducible, really mixes the pieces and is undoable', () => {
    for (const seed of [12345, 1, 99]) {
      const moves = generateHexScramble(seed);
      expect(moves).toEqual(generateHexScramble(seed));
      expect(moves.length).toBeGreaterThanOrEqual(16);
      expect(moves.some((m) => HALF_ORDER.includes(m.axis as never))).toBe(true);
      const s = new HexState();
      for (const m of moves) expect(s.applyMut(m).ok).toBe(true);
      const n = s.pieces.length;
      const { layerChanged, displaced } = s.mixing();
      expect(layerChanged).toBeGreaterThan(0.4 * n);
      expect(displaced).toBeGreaterThan(0.6 * n);
      expect(s.isSolved()).toBe(false);
      for (const m of [...moves].reverse()) expect(s.applyMut(invertMove(m)).ok).toBe(true);
      expect(s.isSolved()).toBe(true);
    }
  });
});
