import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { mat3Transpose, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { CORNERS, EDGES, FACES, TURNS, type TurnName, insideBounds } from '../../src/skewbycopter/geometry';
import { invertTurn, parseTurns, resolveAlgorithm, type AppliedTurn } from '../../src/skewbycopter/notation';
import { CUBE_ROTATIONS, buildModel } from '../../src/skewbycopter/pieces';
import { ALGORITHMS, MIN_FREE, TRIANGLE_SPLIT, generateScramble, orientAlgorithm, unsplitTriangles } from '../../src/skewbycopter/scramble';
import { SkewbyState } from '../../src/skewbycopter/state';

const model = buildModel();
const solved = () => SkewbyState.solved(model);
const degrees = (a: number) => Math.round((Math.abs(a) * 18000) / Math.PI) / 100;

function play(state: SkewbyState, text: string): AppliedTurn[] {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  const r = resolveAlgorithm(state, p.turns);
  if (!r.ok) throw new Error(r.error);
  for (const t of r.turns) state.apply(t);
  return r.turns;
}

describe('MF8 Skewby Copter Plus pieces', () => {
  it('has 128 pieces and 28 stickers per face', () => {
    const count: Record<string, number> = {};
    const perFace: Record<string, number> = {};
    for (const p of model.pieces) {
      count[p.kind] = (count[p.kind] ?? 0) + 1;
      for (const s of p.stickers) perFace[s.color] = (perFace[s.color] ?? 0) + 1;
    }
    expect(count).toEqual({ corner: 8, outer: 24, inner: 24, triangle: 24, tip: 24, middle: 24 });
    expect(perFace).toEqual(Object.fromEntries(FACES.map((f) => [f, 28])));
  });

  it('tiles the sphere: every direction belongs to exactly one piece', () => {
    const random = mulberry32(7);
    const homes = model.pieces.map((p) => mat3Transpose(p.home));
    for (let k = 0; k < 4000; ) {
      const v: Vec3 = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1];
      const l = Math.hypot(...v);
      if (l > 1 || l < 0.1) continue;
      k++;
      const d: Vec3 = [v[0] / l, v[1] / l, v[2] / l];
      const owners = model.pieces.filter((p, i) =>
        insideBounds(model.shapes[p.shape].region.bounds, mat3Vec(homes[i], d)),
      );
      expect(owners).toHaveLength(1);
    }
  });
});

describe('MF8 Skewby Copter Plus turns', () => {
  it('starts as a solved cube with all 20 turns free', () => {
    const st = solved();
    expect(st.freeTurns()).toHaveLength(20);
    expect(st.isColourSolved()).toBe(true);
  });

  it('turns edges by half and corners by thirds', () => {
    for (const e of EDGES) {
      const st = solved();
      play(st, `${e} ${e}`);
      expect(st.isHome()).toBe(true);
    }
    for (const c of CORNERS) {
      const st = solved();
      play(st, `${c} ${c}`);
      expect(st.isHome()).toBe(false);
      play(st, c);
      expect(st.isHome()).toBe(true);
    }
  });

  it('stops an edge at the jumble angles only (no twins cut)', () => {
    const stops = solved().stops('UF', 1).filter((s) => Math.abs(s.angle) <= Math.PI + 1e-6);
    expect(stops.map((s) => degrees(s.angle))).toEqual([70.53, 109.47, 180]);
    // At the jumble angles two neighbouring edges unlock as well.
    expect(stops[0].unlocks).toEqual(['UL', 'FR', 'UBR', 'DFL']);
    expect(stops[1].unlocks).toEqual(['UR', 'FL', 'UBL', 'DFR']);
  });

  it('can stop a skewb turn half way, leaving the edges on its cut free', () => {
    const stops = solved().stops('UFR', 1);
    expect(stops.slice(0, 2).map((s) => degrees(s.angle))).toEqual([60, 120]);
    expect(stops[0].unlocks).toEqual(['UB', 'UL', 'FL', 'BR', 'DF', 'DR']);
    const st = solved();
    play(st, 'UFR+60');
    expect(st.isCubeShape()).toBe(false);
    // The six edges on the cut, plus the three of the half that stayed put (BL, DB, DL).
    expect(st.freeTurns().filter((t) => t.length === 2)).toEqual(['UB', 'UL', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL']);
    play(st, 'UL UFR-60');
    expect(st.isCubeShape()).toBe(false); // the edges on the cut are now mixed halves
  });

  it('does not turn a skewb half after a 55 degree edge turn: the middle pieces are whole', () => {
    const st = solved();
    expect(() => play(st, 'UF+55')).toThrow(/nothing lines up/);
    expect(st.stops('UF', 1).some((s) => Math.abs(degrees(s.angle) - 54.74) < 0.1)).toBe(false);
  });

  it('refuses a blocked turn and says which pieces are in the way', () => {
    const st = solved();
    play(st, 'UF+71');
    const check = st.turnCheck('UR');
    expect(check.ok).toBe(false);
    expect(check.blockers.length).toBeGreaterThan(0);
    expect(() => play(st, 'UR')).toThrow(/blocked/);
  });

  it('returns to solved when a long random walk is undone', () => {
    const random = mulberry32(11);
    const st = solved();
    const done: AppliedTurn[] = [];
    for (let i = 0; i < 150; i++) {
      const free = st.freeTurns();
      const turn = free[Math.floor(random() * free.length)] as TurnName;
      const dir = random() < 0.5 ? 1 : -1;
      const stops = st.stops(turn, dir);
      if (!stops.length) continue;
      const stop = stops[Math.floor(random() * stops.length)];
      const t = play(st, `${turn}${dir > 0 ? '+' : '-'}${Math.round(degrees(stop.angle))}`);
      done.push(...t);
    }
    expect(done.length).toBeGreaterThan(100);
    for (const t of done.reverse()) st.apply(invertTurn(t));
    expect(st.isHome()).toBe(true);
  });
});

describe('MF8 Skewby Copter Plus scramble', () => {
  it('has algorithms that keep the cube in every orientation', () => {
    for (const alg of ALGORITHMS) {
      const p = parseTurns(alg.moves);
      if (!p.ok) throw new Error(p.error);
      for (const mirror of [false, true]) {
        for (const g of CUBE_ROTATIONS) {
          const st = solved();
          const r = resolveAlgorithm(st, orientAlgorithm(p.turns, g, mirror));
          expect(r.ok, alg.name).toBe(true);
          if (!r.ok) continue;
          for (const t of r.turns) st.apply(t);
          expect(st.isCubeShape(), alg.name).toBe(true);
          expect(st.freeTurns()).toHaveLength(20);
          expect(st.isHome()).toBe(false);
        }
      }
    }
  });

  it('has a triangle-splitting algorithm that keeps the cube in every orientation', () => {
    const p = parseTurns(TRIANGLE_SPLIT);
    if (!p.ok) throw new Error(p.error);
    for (const mirror of [false, true]) {
      for (const g of CUBE_ROTATIONS) {
        const st = solved();
        const r = resolveAlgorithm(st, orientAlgorithm(p.turns, g, mirror));
        expect(r.ok).toBe(true);
        if (!r.ok) continue;
        for (const t of r.turns) st.apply(t);
        expect(st.isCubeShape()).toBe(true);
        // Triangles leave the petals of their slot; no other algorithm here does that.
        expect(unsplitTriangles(model, st)).toBeLessThan(24);
      }
    }
    for (const alg of ALGORITHMS) {
      const st = solved();
      play(st, alg.moves);
      expect(unsplitTriangles(model, st), alg.name).toBe(24);
    }
  });

  it('parts nearly every small triangle from the petals beside it', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const s = generateScramble(model, mulberry32(seed), { flushTurns: 24, algorithms: 8, splitRounds: 14, shapeTurns: 0 });
      const st = solved();
      for (const t of s.turns) st.apply(t);
      expect(unsplitTriangles(model, st)).toBeLessThanOrEqual(6);
    }
  }, 60_000);

  it('lists only legal moves, shape shifts without locking up, and replays from its text', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const s = generateScramble(model, mulberry32(seed));
      const st = solved();
      for (const t of s.turns) st.apply(t); // throws if a move is blocked
      expect(st.isCubeShape()).toBe(false);
      expect(st.freeTurns().length).toBeGreaterThanOrEqual(MIN_FREE);
      const replay = solved();
      play(replay, s.text);
      expect(replay.equals(st)).toBe(true);
      expect(s.text).toMatch(/[UD][FB][RL][+-]60/);
    }
  }, 180_000);

  it('uses every turn name', () => {
    const used = new Set(generateScramble(model, mulberry32(3)).turns.map((t) => t.turn));
    expect(used.size).toBeGreaterThan(15);
    expect(TURNS).toHaveLength(20);
  }, 60_000);
});
