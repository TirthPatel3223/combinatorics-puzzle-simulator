import { describe, expect, it } from 'vitest';
import { CLOCKS, type ClockId } from '../../src/clocks/ids';
import { parseMoves, turnMove } from '../../src/clocks/notation';
import { Basis, independentDials, scramble, tiedDials, vectorOf } from '../../src/clocks/scramble';
import { specOf } from '../../src/clocks/specs';
import { Clock, halfTurnDials, invertMove } from '../../src/clocks/state';

/** Small repeatable generator (mulberry32). */
function seeded(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dials a side, pins, wheels, and how many dials the pins reach. Counted on the photos. */
const COUNTS: Record<ClockId, [number, number, number, number[]]> = {
  'qiyi-magnetic-clock': [9, 4, 4, [4]],
  'cube4you-4x4-clock': [16, 9, 4, [4]],
  'cube4you-5x5-clock': [25, 16, 4, [4]],
  'cube4you-6x6-clock': [36, 25, 4, [4]],
  'cube4you-7x7-clock': [49, 36, 4, [4]],
  'cube4you-8x8-clock': [64, 49, 4, [4]],
  'cube4you-clock-21': [21, 12, 4, [3, 4]],
  'cube4you-3x3-clock-plus': [13, 12, 4, [3, 4]],
  'cube4you-5x5-clock-plus': [25, 24, 4, [3, 4]],
  'cube4you-7x7-plus-clock': [41, 40, 4, [3, 4]],
  'cube4you-maze-4x4-clock': [16, 9, 4, [4]],
  'cube4you-8x8-maze-clock': [64, 49, 4, [4]],
  'cube4you-4x4-uni-wheel-clock': [12, 9, 1, [3, 4]],
  'cube4you-5x5-uni-wheel-clock': [21, 16, 1, [3, 4]],
  'cube4you-6x6-uni-wheel-clock': [24, 21, 1, [3, 4]],
  'cube4you-hexagram-19-uni-wheel-clock': [19, 24, 1, [3]],
  'cube4you-hexagram-13-clock': [13, 9, 6, [3]],
  'cube4you-hexagram-19-clock': [19, 24, 6, [3]],
  'cube4you-hexagram-22-clock': [22, 28, 4, [3]],
  'cube4you-hexagram-37-clock': [37, 54, 6, [3]],
  'qiyi-pentagram-clock': [10, 5, 5, [3]],
  'qiyi-triangle-clock': [6, 3, 3, [3]],
  'cube4you-triangle-10-clock': [10, 9, 3, [3]],
  'cube4you-pentagon-clock': [16, 20, 5, [2]],
};

describe.each(CLOCKS.map((c) => [c.id, c.title] as const))('%s', (id, title) => {
  const spec = specOf(id);

  it('has the dials, pins and wheels of the real one', () => {
    const [dials, pins, wheels, reach] = COUNTS[id];
    expect(spec.name).toBe(title);
    expect([spec.dials.length, spec.pins.length, spec.wheels.length]).toEqual([dials, pins, wheels]);
    expect([...new Set(spec.mesh.map((m) => m.length))].sort()).toEqual(reach);
    // The library says the same.
    const text = CLOCKS.find((c) => c.id === id)!.subtitle;
    const said = (re: RegExp) => re.exec(text)?.[1];
    expect(said(/(\d+) dials a side/) ?? String(dials)).toBe(String(dials));
    expect(said(/(\d+) pins/) ?? String(pins)).toBe(String(pins));
    expect(said(/(\d+) wheels/) ?? String(wheels)).toBe(String(wheels));
    expect(said(/(\d+) independent/) ?? String(independentDials(spec))).toBe(String(independentDials(spec)));
  });

  it('keeps gears that mesh turning together', () => {
    const rng = seeded(1);
    for (let k = 0; k < 40; k++) {
      const c = Clock.solved(spec);
      spec.pins.forEach((_, p) => (c.up[p] = rng() < 0.5));
      const w = Math.floor(rng() * spec.wheels.length);
      const t = c.train(w);
      spec.wheels.forEach((d) => expect(t.front.has(d)).toBe(t.back.has(d)));
      spec.mesh.forEach((m, p) => {
        // On the layer the pin is on, it turns with all its dials or none.
        const face = c.up[p] ? t.front : t.back;
        expect(m.filter((d) => face.has(d)).length).toBe(t.pins.has(p) ? m.length : 0);
      });
      c.apply({ wheel: w, hours: 5 });
      expect(c.front).toEqual(c.front.map((_, d) => (t.front.has(d) ? 5 : 0)));
      expect(c.back).toEqual(c.back.map((_, d) => (t.back.has(d) ? 5 : 0)));
    }
  });

  it('scrambles with real moves, each position equally likely', () => {
    for (const seed of [1, 2, 3]) {
      const moves = scramble(spec, seeded(seed));
      const c = Clock.solved(spec);
      const basis = new Basis();
      let turns = 0;
      for (const m of moves)
        for (const s of m.steps) {
          if ('wheel' in s) {
            turns++;
            expect(basis.add(vectorOf(spec, c.train(s.wheel)))).toBe(true);
            expect(Math.abs(s.hours)).toBeLessThanOrEqual(6);
          }
          c.apply(s);
        }
      expect(c.isSolved()).toBe(false);
      // One turn for every independent dial, but for those that came out as no hours.
      expect(turns).toBeLessThanOrEqual(independentDials(spec));
      expect(turns).toBeGreaterThan(independentDials(spec) * 0.6);
      // The written form plays the same.
      const read = parseMoves(Clock.solved(spec), moves.map((m) => m.name).join(' '));
      const d = Clock.solved(spec);
      read.forEach((m) => d.play(m));
      expect([d.front, d.back, d.up, d.flipped]).toEqual([c.front, c.back, c.up, c.flipped]);
      // Taken back, it is solved with every pin where it was.
      for (const m of [...moves].reverse()) c.play(invertMove(m));
      expect(c).toEqual(Clock.solved(spec));
    }
  });
});

describe('the ordinary clock', () => {
  const spec = specOf('qiyi-magnetic-clock');
  const after = (text: string) => {
    const c = Clock.solved(spec);
    parseMoves(c, text).forEach((m) => c.play(m));
    return c;
  };

  it('turns what the competition rules say', () => {
    // UR up: the four dials at the top right turn, and at the back only the wheels among... the one corner that is a wheel.
    expect(after('UR3+').front).toEqual([0, 3, 3, 0, 3, 3, 0, 0, 0]);
    expect(after('UR3+').back).toEqual([0, 0, 3, 0, 0, 0, 0, 0, 0]);
    expect(after('U2-').front).toEqual([10, 10, 10, 10, 10, 10, 0, 0, 0]);
    expect(after('ALL6+').front).toEqual(new Array(9).fill(6));
    expect(after('ALL6+').back).toEqual([6, 0, 6, 0, 0, 0, 6, 0, 6]);
    // Turned over, clockwise is the other way round seen from the front, and right is left.
    expect(after('y2 UR1+').back).toEqual([11, 11, 0, 11, 11, 0, 0, 0, 0]);
  });

  it('can turn the back by a wheel beside a pin that is down', () => {
    const c = after('UR3+ W3:2+');
    expect(c.front).toEqual([2, 3, 3, 0, 3, 3, 2, 0, 2]);
    expect(c.back).toEqual([2, 2, 3, 2, 2, 2, 2, 2, 2]);
  });

  it('writes its scramble like a competition one', () => {
    const names = scramble(spec, seeded(5)).map((m) => m.name).join(' ');
    expect(names).toMatch(/^UR\d[+-] DR\d[+-] DL\d[+-] UL\d[+-] U\d[+-] R\d[+-] D\d[+-] L\d[+-] ALL\d[+-] y2 U\d[+-] R\d[+-] D\d[+-] L\d[+-] ALL\d[+-]$/);
  });

  it('refuses what it cannot read', () => {
    for (const bad of ['UR7+', 'W9:1+', 'W:1+', 'XX', '5^', '']) expect(() => after(bad), bad).toThrow();
  });
});

describe('maze clocks', () => {
  it.each(['cube4you-maze-4x4-clock', 'cube4you-8x8-maze-clock'] as const)('%s has one line through every dial', (id) => {
    const { maze, dials } = specOf(id);
    expect([...maze!].sort((a, b) => a - b)).toEqual(dials.map((_, i) => i));
    maze!.slice(1).forEach((d, i) => expect(Math.hypot(dials[d][0] - dials[maze![i]][0], dials[d][1] - dials[maze![i]][1])).toBeCloseTo(1));
  });

  it('count a straight piece either way up, a corner only one way', () => {
    const c = Clock.solved(specOf('cube4you-maze-4x4-clock'));
    const free = halfTurnDials(c.spec);
    expect(free.size).toBeGreaterThan(0);
    c.front[[...free][0]] = 6;
    expect(c.isSolved()).toBe(true);
    c.front[c.spec.maze![0]] = 6;
    expect(c.isSolved()).toBe(false);
  });
});

it('a full turn changes no hand', () => {
  const c = Clock.solved(specOf('cube4you-pentagon-clock'));
  c.play(turnMove(c, 0, 12));
  expect(c.isSolved()).toBe(true);
});

it('ties the two faces of a side dial of Clock-21 to the wheel beside it', () => {
  const spec = specOf('cube4you-clock-21');
  const tied = tiedDials(spec);
  expect(tied).toHaveLength(8);
  for (const { id } of CLOCKS) if (id !== spec.id) expect(tiedDials(specOf(id)), id).toEqual([]);
  const c = Clock.solved(spec);
  scramble(spec, seeded(9)).forEach((m) => c.play(m));
  for (const d of tied) {
    const wheel = spec.mesh.find((m) => m.includes(d))!.find((e) => spec.wheels.includes(e))!;
    expect((c.front[d] + c.back[d]) % 12).toBe(c.front[wheel]);
  }
});
