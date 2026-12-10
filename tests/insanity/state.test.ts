import { describe, expect, it } from 'vitest';
import { AXIS_ORDER, PUZZLE_INFO } from '../../src/insanity/config';
import { SOLVED_STOP_RADIANS } from '../../src/insanity/geometry';
import { INSANITY_CORE, INSANITY_PIECES } from '../../src/insanity/pieces';
import { invertTurn, parseTurns, resolveTurn } from '../../src/insanity/notation';
import {
  SCRAMBLE_ALGORITHMS,
  algorithmTurns,
  generateScramble,
  LINERPZ_CORNER_TWIST,
  QUUADOR_EDGE_SWAP,
  runAlgorithm,
} from '../../src/insanity/scramble';
import { InsanityState } from '../../src/insanity/state';

describe('Pitcher Insanity Cube engine', () => {
  it('builds 17 moving pieces, 1 trigonal-bipyramid core, and 42 stickers (7 per face)', () => {
    expect(INSANITY_PIECES.length).toBe(PUZZLE_INFO.movingPieces);
    expect(INSANITY_CORE.poly.vertices.length).toBe(5);
    expect(INSANITY_CORE.poly.faces.length).toBe(6);

    const stickerCount = INSANITY_PIECES.reduce((s, p) => s + p.stickers.length, 0);
    expect(stickerCount).toBe(PUZZLE_INFO.totalStickers);

    const byKind = INSANITY_PIECES.reduce<Record<string, number>>((acc, p) => {
      acc[p.kind] = (acc[p.kind] ?? 0) + 1;
      return acc;
    }, {});
    expect(byKind).toEqual({
      corner: 2,
      long_edge: 3,
      short_edge: 6,
      center: 6,
    });

    const perFace = INSANITY_PIECES.reduce<Record<string, number>>((acc, p) => {
      for (const st of p.stickers) acc[st.face] = (acc[st.face] ?? 0) + 1;
      return acc;
    }, {});
    for (const f of AXIS_ORDER) expect(perFace[f]).toBe(PUZZLE_INFO.stickersPerFace);
  });

  it('exhibits 4 stoppable states per axis matching David Pitcher 1-2-2-1 adjacency rule', () => {
    const st = InsanityState.solved();
    expect(st.isSolved()).toBe(true);
    expect(st.isCubic()).toBe(true);
    expect(st.freeAxes()).toEqual([...AXIS_ORDER]);
    expect(SOLVED_STOP_RADIANS.length).toBe(4);

    for (const ax of AXIS_ORDER) {
      const cwStops = st.stops(ax, 1);
      const ccwStops = st.stops(ax, -1);
      expect(cwStops.length).toBe(4);
      expect(ccwStops.length).toBe(4);
      // David Pitcher rule: 1st and 4th stops unlock 1 intersecting turn; 2nd and 3rd unlock 2.
      expect(cwStops.map((s) => s.unlocks.length)).toEqual([1, 2, 2, 1]);
      expect(ccwStops.map((s) => s.unlocks.length)).toEqual([1, 2, 2, 1]);
    }
  });

  it("executes Quuador's 11-move edge-swap parity algorithm and undoes cleanly back to solved", () => {
    const res = runAlgorithm(QUUADOR_EDGE_SWAP);
    expect(res.turns.length).toBe(11);
    expect(res.state.isCubic()).toBe(true);
    expect(res.state.isSolved()).toBe(false);

    // Count non-identity pieces: Quuador swaps 2 long edges + 2 corners + 2 short edges = 6 pieces
    const st = res.state.clone();
    const moved = INSANITY_PIECES.filter((p) => st.orient[p.id] !== 0);
    expect(moved.length).toBe(6);

    for (let i = res.turns.length - 1; i >= 0; i--) {
      st.apply(invertTurn(res.turns[i]), true);
    }
    expect(st.isSolved(true)).toBe(true);
  });

  it('parses and resolves stop-indexed and target notation symmetrically', () => {
    const parsed = parseTurns("U2 F' R3' U'R Uc");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.turns.length).toBe(5);

    const st = InsanityState.solved();
    const r = resolveTurn(st, parsed.turns[0]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.stop.index).toBe(2);
      expect(r.stop.absDeg).toBeCloseTo((Math.acos(-3 / 4) * 180) / Math.PI, 2);
    }
  });

  it('scrambles with legal cube-shape algorithms first and shape-shifting turns after', () => {
    for (const [name, alg] of Object.entries(SCRAMBLE_ALGORITHMS)) {
      const st = InsanityState.solved();
      for (const t of algorithmTurns(alg)) st.apply(t, true); // throws if any turn is blocked
      expect(st.isCubic(), name).toBe(true);
      expect(st.isSolved(), name).toBe(false);
    }

    for (const seed of [1, 7, 99, 12345]) {
      const scr = generateScramble(14, seed);
      const st = InsanityState.solved();
      for (const t of scr.turns.slice(0, scr.mixed)) st.apply(t, true);
      expect(st.isCubic(), `seed ${seed}`).toBe(true);
      expect(st.orient.filter((o) => o !== 0).length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      for (const t of scr.turns.slice(scr.mixed)) st.apply(t, true);
      expect(st.isCubic(), `seed ${seed}`).toBe(false);
      // The printed scramble, typed back into the algorithm box, gives the same position.
      const typed = runAlgorithm(scr.text).state;
      for (let i = 0; i < scr.state.orient.length; i++) {
        scr.state.matrix(i).forEach((v, k) => expect(typed.matrix(i)[k], `seed ${seed} piece ${i}`).toBeCloseTo(v, 4));
      }
    }
  }, 60000);

  it("tests LinerPZ's 16-move 2-corner twist and random scramble invertibility", () => {
    const scr = generateScramble(20, 42);
    expect(scr.turns.length - scr.mixed).toBeGreaterThanOrEqual(20);
    expect(scr.state.isSolved()).toBe(false);

    const undo = scr.state.clone();
    for (let i = scr.turns.length - 1; i >= 0; i--) {
      undo.apply(invertTurn(scr.turns[i]), true);
    }
    expect(undo.isSolved(true)).toBe(true);

    // Execute LinerPZ's 16-move 2-corner twist and verify ONLY the 2 polar corners rotate in place
    const lpz = runAlgorithm(LINERPZ_CORNER_TWIST);
    expect(lpz.turns.length).toBe(16);
    expect(lpz.state.isCubic()).toBe(true);
    const moved = INSANITY_PIECES.filter((p) => lpz.state.orient[p.id] !== 0);
    const trace = lpz.turns.map((t) => `${t.axis}${t.dir < 0 ? "'" : ''}:${((t.angle * 180) / Math.PI).toFixed(2)}`).join(' ');
    expect(moved.map((p) => p.kind), trace).toEqual(['corner', 'corner']);
    for (let i = lpz.turns.length - 1; i >= 0; i--) {
      lpz.state.apply(invertTurn(lpz.turns[i]), true);
    }
    expect(lpz.state.isSolved(true)).toBe(true);
  }, 15000);
});
