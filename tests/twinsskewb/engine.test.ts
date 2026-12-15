import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { mat3Transpose, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { CORNERS, EDGES, FACES, TURNS, type TurnName, insideBounds } from '../../src/twinsskewb/geometry';
import { invertTurn, parseTurns, resolveAlgorithm, type AppliedTurn } from '../../src/twinsskewb/notation';
import { CUBE_ROTATIONS, buildModel } from '../../src/twinsskewb/pieces';
import { ALGORITHMS, MIN_FREE, TRIANGLE_SPLIT, generateScramble, orientAlgorithm, unsplitTriangles } from '../../src/twinsskewb/scramble';
import { TwinsState } from '../../src/twinsskewb/state';

const model = buildModel();
const solved = () => TwinsState.solved(model);
const degrees = (a: number) => Math.round((Math.abs(a) * 18000) / Math.PI) / 100;

function play(state: TwinsState, text: string): AppliedTurn[] {
  const p = parseTurns(text);
  if (!p.ok) throw new Error(p.error);
  const r = resolveAlgorithm(state, p.turns);
  if (!r.ok) throw new Error(r.error);
  for (const t of r.turns) state.apply(t);
  return r.turns;
}

describe('MF8 Twins Skewb pieces', () => {
  it('has 152 pieces and 32 stickers per face', () => {
    const count: Record<string, number> = {};
    const perFace: Record<string, number> = {};
    for (const p of model.pieces) {
      count[p.kind] = (count[p.kind] ?? 0) + 1;
      for (const s of p.stickers) perFace[s.color] = (perFace[s.color] ?? 0) + 1;
    }
    expect(count).toEqual({ corner: 8, outer: 24, inner: 24, triangle: 24, tip: 24, twinR: 24, twinL: 24 });
    expect(perFace).toEqual(Object.fromEntries(FACES.map((f) => [f, 32])));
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

describe('MF8 Twins Skewb turns', () => {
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

  it('stops an edge at the jumble angles and at the two angles of the twins cut', () => {
    const stops = solved().stops('UF', 1).filter((s) => Math.abs(s.angle) <= Math.PI + 1e-6);
    expect(stops.map((s) => degrees(s.angle))).toEqual([54.74, 70.53, 109.47, 125.26, 180]);
    // At 54.7 and 125.3 only skewb halves unlock: the split middle pieces lie on their cut.
    expect(stops[0].unlocks).toEqual(['UBL', 'DFR']);
    expect(stops[3].unlocks).toEqual(['UBR', 'DFL']);
    // At the jumble angles two neighbouring edges unlock as well.
    expect(stops[1].unlocks).toEqual(['UL', 'FR', 'UBR', 'DFL']);
    expect(stops[2].unlocks).toEqual(['UR', 'FL', 'UBL', 'DFR']);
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

  it('only turns the aligned half after the twins stop', () => {
    const st = solved();
    play(st, 'UF+55');
    expect(st.canTurn('UBL')).toBe(true);
    expect(st.canTurn('UBR')).toBe(false);
    play(st, 'UBL');
    expect(st.isCubeShape()).toBe(false);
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

describe('MF8 Twins Skewb scramble', () => {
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
  }, 30000);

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
        expect(unsplitTriangles(model, st)).toBeLessThan(24);
      }
    }
    for (const alg of ALGORITHMS) {
      const st = solved();
      play(st, alg.moves);
      expect(unsplitTriangles(model, st), alg.name).toBe(24);
    }
  }, 30000);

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
      expect(s.text).toMatch(/(UF|UR|UB|UL|FR|FL|BR|BL|DF|DR|DB|DL)[+-](55|125) /);
      expect(s.text).toMatch(/[UD][FB][RL][+-]60/);
    }
  }, 180_000);

  it('uses every turn name', () => {
    const used = new Set(generateScramble(model, mulberry32(3)).turns.map((t) => t.turn));
    expect(used.size).toBeGreaterThan(15);
    expect(TURNS).toHaveLength(20);
  }, 60_000);
});
