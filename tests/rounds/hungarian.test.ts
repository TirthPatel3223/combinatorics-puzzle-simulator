import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { formatMove, invertMove, parseSequence } from '../../src/assorted/notation';
import { length, sub } from '../../src/puzzle/vec';
import { BALLS, BLACK, BLUE, LOWER, PLACES, PLACES_PER_RING, RED, SCRAMBLE_TURNS, SHADE, SHAPE, YELLOW, inARow, middleX, placeAt, placeOf } from '../../src/rounds/puzzles/hungarian';
import { PLASTIC, buildHungarian } from '../../src/rounds/render/hungarian';
import { specOf } from '../../src/rounds/specs';
import { Model, State, invertTurn } from '../../src/rounds/state';

const ID = 'hungarian-rings';
const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const fresh = () => State.solved(new Model(specOf(ID)));
const turnsOf = (st: State, text: string) => parseSequence(st.model, text).map((m) => st.step(m.grip, -m.dir * m.steps));
const run = (st: State, text: string) => {
  const turns = turnsOf(st, text);
  for (const t of turns) st.apply(t);
  return turns;
};
const places = (st: State) => BALLS.map((_, i) => placeOf(st.center(i)));
/** Which colour stands on each place. */
const picture = (st: State) => {
  const out: number[] = [];
  places(st).forEach((p, i) => (out[p] = BALLS[i].color));
  return out;
};

describe('the Hungarian Rings', () => {
  it('has 38 balls, ten red, ten black, nine yellow and nine blue', () => {
    expect([RED, BLACK, YELLOW, BLUE].map((c) => BALLS.filter((b) => b.color === c).length)).toEqual([10, 10, 9, 9]);
    expect(PLACES).toHaveLength(38);
  });

  it('has twenty places on a ring, two of them shared, four balls between them the short way and fourteen the long way', () => {
    for (const ring of ['L', 'R'] as const) {
      expect(PLACES.filter((p) => p.on[ring] >= 0)).toHaveLength(PLACES_PER_RING);
      expect(PLACES.filter((p) => p.on[ring] >= 0 && p.on.L >= 0 && p.on.R >= 0)).toHaveLength(2);
      for (let k = 0; k < PLACES_PER_RING; k++) {
        const [x, , z] = placeAt(ring, k);
        expect(Math.hypot(x - middleX(ring), z)).toBeCloseTo(1, 9);
      }
    }
    expect(PLACES_PER_RING - LOWER - 1).toBe(4);
    expect(LOWER - 1).toBe(14);
    for (const k of [0, LOWER]) expect(length(sub(placeAt('L', k), placeAt('R', k)))).toBeCloseTo(0, 9);
    // The two circles cross at right angles.
    expect(middleX('R') - middleX('L')).toBeCloseTo(Math.SQRT2, 12);
  });

  it('starts solved, and a turn carries all twenty balls of a ring along by whole places', () => {
    const st = fresh();
    expect(st.isSolved()).toBe(true);
    for (const name of ['L', 'R'] as const) {
      const g = st.model.gripNamed(name);
      expect(st.members(g)).toHaveLength(PLACES_PER_RING);
      const before = places(st);
      st.apply(st.step(g, 1));
      places(st).forEach((p, i) => {
        const k = PLACES[before[i]].on[name];
        if (k < 0) expect(p).toBe(before[i]);
        // Clockwise from above: onwards on the right ring, backwards on the left one.
        else expect(PLACES[p].on[name]).toBe((k + (name === 'R' ? 1 : PLACES_PER_RING - 1)) % PLACES_PER_RING);
      });
      st.apply(st.step(g, -1));
      expect(places(st)).toEqual(before);
    }
  });

  it('balls never run into each other, at any moment of any turn', () => {
    const solid = 2 * SHAPE.ball;
    let near = Infinity;
    for (let i = 0; i < PLACES.length; i++) {
      for (let j = 0; j < i; j++) near = Math.min(near, length(sub(PLACES[i].at, PLACES[j].at)));
    }
    expect(near).toBeGreaterThan(solid);
    // While a ring turns, its balls keep their spacing and pass the balls that stay on the other ring.
    for (const name of ['L', 'R'] as const) {
      const still = PLACES.filter((p) => p.on[name] < 0);
      for (let step = 0; step <= 400; step++) {
        const turned = (step / 400) * (360 / PLACES_PER_RING);
        for (const moving of PLACES.filter((p) => p.on[name] >= 0)) {
          const a = (-turned * Math.PI) / 180;
          const [x, , z] = sub(moving.at, [middleX(name), 0, 0]);
          const at = [middleX(name) + x * Math.cos(a) + z * Math.sin(a), SHAPE.centre, z * Math.cos(a) - x * Math.sin(a)] as const;
          for (const other of still) expect(length(sub(at, other.at))).toBeGreaterThan(solid);
        }
      }
    }
  });

  it('is solved by any arrangement with every colour in one row on one ring', () => {
    expect(inARow([0, 1, 2])).toBe(true);
    expect(inARow([0, 1, 3])).toBe(false);
    // Turning one ring alone breaks the rows at the crossings of the other.
    const st = fresh();
    run(st, 'L');
    expect(st.isSolved()).toBe(false);
    // Another solved arrangement, as one of the photos shows it (turned by half a turn there): none of its colours is where ours is.
    const on = (ring: 'L' | 'R', from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => PLACES.findIndex((p) => p.on[ring] === from + i));
    for (const row of [[...on('R', 16, 19), ...on('L', 0, 0), ...on('R', 1, 5)], on('R', 6, 14), on('L', 1, 9), on('L', 10, 19)]) expect(inARow(row)).toBe(true);
  });

  it('reads long turns and both ways round', () => {
    const st = fresh();
    const [five] = parseSequence(st.model, 'L5');
    expect(formatMove(st.model, five)).toBe('L5');
    expect(formatMove(st.model, invertMove(five))).toBe("L5'");
    expect(formatMove(st.model, parseSequence(st.model, "R19")[0])).toBe("R'");
    expect(formatMove(st.model, parseSequence(st.model, 'R10')[0])).toBe('R10');
    run(st, 'L20 R40');
    expect(st.isSolved()).toBe(true);
    expect(() => parseSequence(st.model, 'U')).toThrow();
  });

  it('clicks turn the ring of the ball, at a crossing the ring on the side that was hit', () => {
    const { spec } = fresh().model;
    const click = (i: number, dx: number) => spec.click(spec.parts[i], PLACES[i].at, [PLACES[i].at[0] + dx, 0.2, PLACES[i].at[2]], () => true);
    expect(click(2, 0.05)).toBe('L');
    expect(click(PLACES.findIndex((p) => p.on.R === 3 && p.on.L < 0), -0.05)).toBe('R');
    expect(click(0, -0.05)).toBe('L');
    expect(click(0, 0.05)).toBe('R');
  });

  it('scrambles with turns of the two rings that mix them thoroughly and undo back to solved', () => {
    const home: number[] = [];
    const crossed: number[] = [];
    const runs: number[] = [];
    const visited = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const st = fresh();
      const list = st.model.spec.scramble(seeded(seed * 7919), st.model);
      expect(list).toHaveLength(SCRAMBLE_TURNS);
      const turns = run(st, list.join(' '));
      expect(turns).toHaveLength(SCRAMBLE_TURNS);
      const now = picture(st);
      home.push(places(st).filter((p, i) => p === i).length / BALLS.length);
      // Balls that are now on the ring they did not start on.
      crossed.push(places(st).filter((p, i) => (PLACES[i].on.L < 0 ? PLACES[p].on.R < 0 : PLACES[i].on.R < 0 && PLACES[p].on.L < 0)).length / BALLS.length);
      // Neighbours of one colour, along both rings.
      let same = 0;
      for (const ring of ['L', 'R'] as const) {
        for (let k = 0; k < PLACES_PER_RING; k++) {
          const at = (j: number) => PLACES.findIndex((p) => p.on[ring] === j % PLACES_PER_RING);
          if (now[at(k)] === now[at(k + 1)]) same++;
        }
      }
      runs.push(same / 40);
      if (seed <= 3) places(st).forEach((p) => visited.add(p));
      for (const t of [...turns].reverse()) st.apply(invertTurn(st.model, t));
      expect(st.isSolved()).toBe(true);
      expect(places(st)).toEqual(BALLS.map((_, i) => i));
    }
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    // A shuffle of 38 balls leaves one in 38 at home, sends 45% of them to the other ring and puts 23% of neighbours in one colour (80% when solved).
    expect(mean(home)).toBeLessThan(0.05);
    expect(mean(crossed)).toBeGreaterThan(0.35);
    expect(mean(runs)).toBeLessThan(0.33);
    expect(visited.size).toBe(38);
  });

  it('builds 38 balls and one piece of plastic that keeps out of the balls', async () => {
    const wasm = await Module();
    wasm.setup();
    const built = buildHungarian(wasm);
    expect(built).toHaveLength(39);
    for (let i = 0; i < 38; i++) expect(new Set(built[i].paint).size).toBe(1);
    const body = built[38];
    // Bare, or shaded down in a groove.
    expect(body.paint.every((c) => c === -1 || c === SHADE)).toBe(true);
    expect(body.paint.includes(SHADE)).toBe(true);
    // No corner of the plastic reaches into a groove, at whatever place a ball stands.
    let near = Infinity;
    for (let i = 0; i < body.positions.length; i += 3) {
      const p = [body.positions[i], body.positions[i + 1], body.positions[i + 2]];
      for (const ring of ['L', 'R'] as const) {
        const out = Math.hypot(p[0] - middleX(ring), p[2]) - 1;
        near = Math.min(near, Math.hypot(out, p[1] - SHAPE.centre));
      }
    }
    expect(near).toBeGreaterThanOrEqual(SHAPE.ball);
    expect(PLASTIC.groove).toBeGreaterThan(SHAPE.ball);
  });
});
