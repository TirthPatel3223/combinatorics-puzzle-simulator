import { describe, expect, it } from 'vitest';
import { HEX_PIECES, STICKER_COUNT } from '../../src/hexastar/pieces';
import { HexState, invertMove, type HexMove } from '../../src/hexastar/state';
import {
  ALPHA_RAD,
  AXES,
  HALF_ORDER,
  SLICE_ORDER,
  STOP_PRIMARY_RAD,
  STOP_STORED_RAD,
  STOP_WIDE_RAD,
  antipodalHalfId,
} from '../../src/hexastar/geometry';
import { formatAlgorithm, parseAlgorithm, resolveAlgorithm } from '../../src/hexastar/notation';
import {
  D6H_SYMMETRIES,
  FRAME_MANEUVERS,
  ORBIT_ALGORITHMS,
  PRISM_ALGORITHMS,
  analyzeHexScramble,
  conjugateMove,
  generateHexScramble,
} from '../../src/hexastar/scramble';

const deg = (r: number) => (r * 180) / Math.PI;

describe('Hexastar geometry and pieces', () => {
  it('matches the real puzzle sticker counts: 25 per side face, 43 per end face, 194 pieces total', () => {
    const per: Record<string, number> = {};
    for (const p of HEX_PIECES) for (const s of p.stickers) per[s.face] = (per[s.face] ?? 0) + 1;
    for (const f of ['s30', 's90', 's150', 's210', 's270', 's330']) expect(per[f]).toBe(25);
    expect(per.top).toBe(43);
    expect(per.bottom).toBe(43);
    expect(STICKER_COUNT).toBe(43 * 2 + 25 * 6);
    expect(HEX_PIECES.length).toBe(194);
  });

  it('has 12 solid uncut corner pieces (no horizontal U/D layer cuts)', () => {
    const corners = HEX_PIECES.filter((p) => p.kind === 'corner');
    expect(corners.length).toBe(12);
    for (const c of corners) {
      expect(c.stickers.length).toBe(3);
      // Every corner extends continuously down past the stored-cut bands (z = +-0.355) to z = +-sqrt(5)*CUT_B (~0.157).
      const minAbsZ = Math.min(...c.verts.map((v) => Math.abs(v[2])));
      expect(minAbsZ).toBeLessThan(0.2);
    }
  });

  it('each antipodal pair (B_k, M_k, B_opp) cleanly partitions all 194 pieces', () => {
    const s = new HexState();
    for (const slice of SLICE_ORDER) {
      const { pairHalfA, pairHalfB } = AXES[slice];
      expect(antipodalHalfId(pairHalfA)).toBe(pairHalfB);
      const a = s.checkTurn(pairHalfA);
      const m = s.checkTurn(slice);
      const b = s.checkTurn(pairHalfB);
      expect(a.ok && m.ok && b.ok).toBe(true);
      expect(a.moving.length).toBe(83);
      expect(m.moving.length).toBe(28);
      expect(b.moving.length).toBe(83);
      expect(a.moving.length + m.moving.length + b.moving.length).toBe(HEX_PIECES.length);
    }
  });

  it('dipyramid axes satisfy equal neighbour angle arccos(3/5) and exact alignment angle arccos(-1/4)', () => {
    const dot = (u: readonly number[], v: readonly number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const b1 = AXES.B1.normal;
    // B1's three nearest neighbours are B2, B6 (adjacent upper) and B7 (same azimuth lower).
    expect(dot(b1, AXES.B2.normal)).toBeCloseTo(0.6, 10);
    expect(dot(b1, AXES.B6.normal)).toBeCloseTo(0.6, 10);
    expect(dot(b1, AXES.B7.normal)).toBeCloseTo(0.6, 10);
    expect(deg(ALPHA_RAD)).toBeCloseTo(104.4775, 4);
    expect(deg(STOP_STORED_RAD)).toBeCloseTo(46.5675, 4);
    expect(deg(STOP_WIDE_RAD)).toBeCloseTo(151.045, 4);
  });
});

describe('Hexastar dynamic cut-alignment stops', () => {
  it('discovers all real stops for a half from solved: 104.48 deg (8 halves free) and 151.05 deg (4 halves free)', () => {
    const s = new HexState();
    const cw = s.stops('B1', 1);
    expect(cw.map((x) => deg(x.angleRad))).toEqual([
      expect.closeTo(104.4775, 3),
      expect.closeTo(151.045, 3),
      expect.closeTo(208.955, 3),
      expect.closeTo(255.5225, 3),
    ]);
    expect(cw[0].freeHalves).toBe(8);
    expect(cw[1].freeHalves).toBe(4);
    expect(cw[2].freeHalves).toBe(4);
    expect(cw[3].freeHalves).toBe(8);

    // Turning B1 by +104.48 deg unlocks 8 halves (4 slices).
    const t = s.apply({ axis: 'B1', angleRad: STOP_PRIMARY_RAD });
    expect(t.unlockedHalves().length).toBe(8);
    expect(t.unlockedSlices().length).toBe(4);
  });

  it('discovers stored-cut stops for a slice from solved: 46.57, 104.48 (10 halves free!), 151.05 deg', () => {
    const s = new HexState();
    const cw = s.stops('M1', 1);
    expect(cw.map((x) => deg(x.angleRad))).toEqual([
      expect.closeTo(46.5675, 3),
      expect.closeTo(104.4775, 3),
      expect.closeTo(151.045, 3),
      expect.closeTo(208.955, 3),
      expect.closeTo(255.5225, 3),
      expect.closeTo(313.4325, 3),
    ]);
    expect(cw[0].freeHalves).toBe(4);
    expect(cw[1].freeHalves).toBe(10);
    expect(cw[2].freeHalves).toBe(6);

    const t47 = s.apply({ axis: 'M1', angleRad: STOP_STORED_RAD });
    expect(t47.unlockedHalves().length).toBe(4);
    expect(t47.unlockedSlices().length).toBe(2);

    const t104 = s.apply({ axis: 'M1', angleRad: STOP_PRIMARY_RAD });
    expect(t104.unlockedHalves().length).toBe(10);
    expect(t104.unlockedSlices().length).toBe(5);
  });

  it('stepping nextStop around a full circle hits every intermediate alignment (including 57.91 deg) and returns to solved', () => {
    // Half B1: 5 steps around 360 deg (104.48, +46.57, +57.91, +46.57, +104.48)
    const hb = new HexState();
    const bAngles: number[] = [];
    for (let i = 0; i < 5; i++) {
      const st = hb.nextStop('B1', 1);
      expect(st).not.toBeNull();
      bAngles.push(deg(st!.angleRad));
      expect(hb.applyMut({ axis: 'B1', angleRad: st!.angleRad }).ok).toBe(true);
    }
    expect(bAngles).toEqual([
      expect.closeTo(104.4775, 2),
      expect.closeTo(46.5675, 2),
      expect.closeTo(57.91, 2),
      expect.closeTo(46.5675, 2),
      expect.closeTo(104.4775, 2),
    ]);
    expect(hb.isSolved()).toBe(true);
    expect(hb.movedCount()).toBe(0);

    // Slice M1: 7 steps around 360 deg (46.57, 57.91, 46.57, 57.91, 46.57, 57.91, 46.57)
    const hm = new HexState();
    const mAngles: number[] = [];
    for (let i = 0; i < 7; i++) {
      const st = hm.nextStop('M1', 1);
      expect(st).not.toBeNull();
      mAngles.push(deg(st!.angleRad));
      expect(hm.applyMut({ axis: 'M1', angleRad: st!.angleRad }).ok).toBe(true);
    }
    expect(mAngles.reduce((a, b) => a + b, 0)).toBeCloseTo(360, 4);
    expect(hm.isSolved()).toBe(true);
    expect(hm.movedCount()).toBe(0);
  });
});

describe('Hexastar moves, prism-preserving 3-cycles, and chaining', () => {
  it("supports prism-preserving slice 3-cycles [M1', M5] and [M1', M6]", () => {
    for (const alg of ["M1' M5 M1 M5'", "M1' M6 M1 M6'"]) {
      const s = new HexState();
      const res = resolveAlgorithm(alg, s);
      expect(res.error).toBeUndefined();
      for (const m of res.moves) expect(s.applyMut(m).ok).toBe(true);
      expect(s.isPrismShape()).toBe(true);
      expect(s.isSolved()).toBe(false);
      expect(s.movedCount()).toBe(6);

      // Order 3: repeating two more times returns to solved.
      for (let rep = 0; rep < 2; rep++) {
        for (const m of res.moves) expect(s.applyMut(m).ok).toBe(true);
      }
      expect(s.isSolved()).toBe(true);
      expect(s.movedCount()).toBe(0);
    }
  });

  it('a 40-move random walk using dynamic stops followed by its inverse returns exactly to solved', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const t = new HexState();
    const done: HexMove[] = [];
    for (let i = 0; i < 40; i++) {
      const free = t.unlockedAxes();
      // Pick a free axis that has at least one alignment stop.
      const dir: 1 | -1 = rnd() < 0.5 ? 1 : -1;
      const start = Math.floor(rnd() * free.length);
      let picked: HexMove | null = null;
      for (let k = 0; k < free.length; k++) {
        const axis = free[(start + k) % free.length];
        const stops = t.stops(axis, dir, 4);
        if (stops.length > 0) {
          const st = stops[Math.floor(rnd() * Math.min(stops.length, 3))];
          picked = { axis, angleRad: st.angleRad };
          break;
        }
      }
      if (!picked) break;
      if (t.applyMut(picked).ok) done.push(picked);
    }
    expect(done.length).toBe(40);
    for (const m of [...done].reverse()) expect(t.applyMut(invertMove(m)).ok).toBe(true);
    expect(t.isSolved()).toBe(true);
    expect(t.movedCount()).toBe(0);
  });
});

describe('Hexastar notation', () => {
  it('parses, resolves, and formats halves, slices, next-stop +/-, and degree stops', () => {
    const moves = parseAlgorithm("M1' M5 M1 M5'");
    expect(formatAlgorithm(moves)).toBe("M1' M5 M1 M5'");

    const s = new HexState();
    const r = resolveAlgorithm('M1+47 M2+104 M1-47', s);
    expect(r.error).toBeUndefined();
    expect(r.moves.length).toBe(3);
    expect(formatAlgorithm(r.moves)).toBe('M1+47 M2 M1-47');

    // Dynamic next-stop '+' chaining on B1
    const r2 = resolveAlgorithm('B1+ B1+', new HexState());
    expect(r2.error).toBeUndefined();
    expect(deg(r2.moves[0].angleRad)).toBeCloseTo(104.4775, 2);
    expect(deg(r2.moves[1].angleRad)).toBeCloseTo(46.5675, 2);

    expect(() => parseAlgorithm('U')).toThrow();
    expect(() => parseAlgorithm('D')).toThrow();
    expect(() => parseAlgorithm('E')).toThrow();
    expect(() => parseAlgorithm('B13')).toThrow();
    expect(() => parseAlgorithm('M7')).toThrow();
  });
});

describe('Hexastar scramble', () => {
  it('verifies all built-in PRISM_ALGORITHMS preserve exact prism shape and 12/12 free halves across all 24 D6h symmetries', () => {
    expect(D6H_SYMMETRIES.length).toBe(24);
    for (const alg of PRISM_ALGORITHMS) {
      const res = resolveAlgorithm(alg.moves, new HexState());
      expect(res.error).toBeUndefined();
      for (const sym of D6H_SYMMETRIES) {
        const s = new HexState();
        for (const m of res.moves) {
          expect(s.applyMut(conjugateMove(m, sym)).ok).toBe(true);
        }
        expect(s.isPrismShape()).toBe(true);
        expect(s.unlockedHalves().length).toBe(12);
        expect(s.unlockedSlices().length).toBe(6);
        expect(s.movedCount()).toBeGreaterThan(0);
      }
    }
    // Specifically verify the stored-trapezoid extractor splits a size-5 stored-cut clump in prism shape.
    const ext = resolveAlgorithm(PRISM_ALGORITHMS[3].moves, new HexState()).moves;
    const sExt = new HexState();
    for (const m of ext) sExt.applyMut(m);
    const aExt = analyzeHexScramble(sExt);
    expect(aExt.splitSize5).toBeGreaterThanOrEqual(1);
    expect(aExt.extractedStoredTrapezoids).toBeGreaterThanOrEqual(1);
  });

  it('verifies all built-in ORBIT_ALGORITHMS keep 12/12 halves free and FRAME_MANEUVERS shatter corners & centers', () => {
    for (const alg of ORBIT_ALGORITHMS) {
      const res = resolveAlgorithm(alg.moves, new HexState());
      expect(res.error).toBeUndefined();
      const s = new HexState();
      for (const m of res.moves) expect(s.applyMut(m).ok).toBe(true);
      expect(s.unlockedHalves().length).toBe(12);
      expect(s.unlockedSlices().length).toBe(6);
      expect(s.movedCount()).toBeGreaterThan(0);
    }

    for (const man of FRAME_MANEUVERS) {
      const res = resolveAlgorithm(man.moves, new HexState());
      expect(res.error).toBeUndefined();
      const s = new HexState();
      for (const m of res.moves) expect(s.applyMut(m).ok).toBe(true);
      expect(s.unlockedHalves().length).toBeGreaterThanOrEqual(4);
      const a = analyzeHexScramble(s);
      expect(a.cornerOrients).toBeGreaterThanOrEqual(7);
      expect(a.centerOrients).toBeGreaterThanOrEqual(5);
    }
  });

  it('produces a deeply mixed 3-phase scramble breaking stored-cut clumps, separating orbits & core-frame pieces, and remaining 100% undoable', () => {
    const seeds = [12345, 1, 99, 2026, 77777];
    const seenFinal = new Set<string>();
    for (const seed of seeds) {
      const moves = generateHexScramble(seed);
      expect(moves).toEqual(generateHexScramble(seed));
      expect(moves.length).toBeGreaterThanOrEqual(120);
      expect(moves.some((m) => HALF_ORDER.includes(m.axis as never))).toBe(true);
      expect(moves.some((m) => SLICE_ORDER.includes(m.axis as never))).toBe(true);

      const s = new HexState();
      for (const m of moves) expect(s.applyMut(m).ok).toBe(true);
      const { displaced, farDisplaced } = s.mixing();
      const a = analyzeHexScramble(s);

      expect(displaced).toBeGreaterThan(0.85 * s.pieces.length);
      expect(farDisplaced).toBeGreaterThan(0.75 * s.pieces.length);
      expect(s.isSolved()).toBe(false);
      expect(s.isPrismShape()).toBe(false);
      expect(s.unlockedHalves().length).toBeGreaterThanOrEqual(4);

      // Deep separation metrics: break all 6 size-5 clumps, extract stored trapezoids, break size-3 clumps,
      // shatter corners & centers, and break >85% of all 336 solved face-adjacent piece pairs.
      expect(a.splitSize5).toBe(6);
      expect(a.extractedStoredTrapezoids).toBeGreaterThanOrEqual(9);
      expect(a.splitSize3).toBeGreaterThanOrEqual(21);
      expect(a.cornerOrients).toBeGreaterThanOrEqual(7);
      expect(a.centerOrients).toBeGreaterThanOrEqual(5);
      expect(a.intactAdjacencies).toBeLessThan(0.15 * a.totalAdjacencies);
      expect(a.maxClumpSize).toBeLessThanOrEqual(24);
      expect(a.distinctOrients).toBeGreaterThanOrEqual(50);

      seenFinal.add(Array.from(s.orients).join(','));

      for (const m of [...moves].reverse()) expect(s.applyMut(invertMove(m)).ok).toBe(true);
      expect(s.isSolved()).toBe(true);
      expect(s.movedCount()).toBe(0);
    }
    expect(seenFinal.size).toBe(seeds.length);
  });
});
