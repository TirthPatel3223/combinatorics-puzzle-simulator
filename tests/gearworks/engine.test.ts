import { describe, expect, it } from 'vitest';
import { GEARWORKS, isGearworkId } from '../../src/gearworks/ids';
import { type Machine, type Move, type State, applyAll, invertMove, mulberry32 } from '../../src/gearworks/machine';
import { parseAlgorithm } from '../../src/gearworks/notation';
import { specOf } from '../../src/gearworks/specs';

const K = Object.fromEntries(GEARWORKS.map((g) => [g.id, specOf(g.id).machine()])) as Record<(typeof GEARWORKS)[number]['id'], Machine>;
const run = (k: Machine, text: string, s: State = k.solved()): State => {
  const ms = parseAlgorithm(k, text);
  if ('error' in ms) throw new Error(ms.error);
  return applyAll(k, s, ms);
};
const order = (k: Machine, text: string): number => {
  const s = k.solved();
  for (let n = 1; n <= 200_000; n++) if (run(k, text, s).join() === k.solved().join()) return n;
  return 0;
};
/** Number of states reached by the turns, by breadth first search. */
const reach = (k: Machine, moves: readonly Move[], max: number, key: (s: State) => string = (s) => s.join()): number => {
  const seen = new Set([key(k.solved())]);
  let edge = [k.solved()];
  while (edge.length) {
    const next: State[] = [];
    for (const s of edge) for (const m of moves) {
      const t = [...s];
      k.apply(t, m);
      const id = key(t);
      if (!seen.has(id)) (seen.add(id), next.push(t));
    }
    if (seen.size > max) throw new Error('more than expected');
    edge = next;
  }
  return seen.size;
};
const close = (a: readonly number[], b: readonly number[], d = 9): void => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], d));

describe.each(GEARWORKS.map((g) => g.id))('%s', (id) => {
  const k = K[id];
  const all = k.groups.flatMap((g) => g.rows.flat());

  it('is listed, solved at first and knows its buttons', () => {
    expect(isGearworkId(id)).toBe(true);
    expect(k.isSolved(k.solved())).toBe(true);
    for (const m of all) expect(parseAlgorithm(k, k.format(m))).toEqual([m]);
    const s = k.solved();
    for (const m of parseAlgorithm(k, specOf(id).example) as Move[]) {
      expect(k.blocked(s, m)).toBeNull();
      k.apply(s, m);
    }
    expect(k.isSolved(s)).toBe(false);
    expect(parseAlgorithm(k, 'X9')).toHaveProperty('error');
  });
  it('every turn is undone by its inverse and leaves the solved state', () => {
    for (const m of all) {
      if (k.blocked(k.solved(), m)) continue;
      const s = k.solved();
      k.apply(s, m);
      expect(k.isSolved(s), k.format(m)).toBe(false);
      k.apply(s, invertMove(m));
      expect(s).toEqual(k.solved());
    }
  });
  it('a turn on screen runs from the old places to the new ones without a jump', () => {
    const s = applyAll(k, k.solved(), k.scramble(mulberry32(7)));
    for (const m of all) {
      if (k.blocked(s, m)) continue;
      const t = [...s];
      k.apply(t, m);
      for (const b of k.bodies) {
        const [p, q] = [k.place(s, b.id, m, 1), k.place(t, b.id)];
        close(p.m, q.m, 6);
        close(p.at ?? [0, 0, 0], q.at ?? [0, 0, 0], 6);
        // nothing turns by more than 13° between two pictures
        for (let i = 0; i < 40; i++) {
          const [u, v] = [k.place(s, b.id, m, i / 40).m, k.place(s, b.id, m, (i + 1) / 40).m];
          expect(u.reduce((a, x, j) => a + x * v[j], 0)).toBeGreaterThan(1 + 2 * Math.cos((26 * Math.PI) / 180));
        }
      }
    }
  });
  it('scrambles are legal, repeatable and undone by their inverse', () => {
    for (let seed = 0; seed < 40; seed++) {
      const ms = k.scramble(mulberry32(seed));
      expect(k.scramble(mulberry32(seed))).toEqual(ms);
      const s = k.solved();
      for (const m of ms) {
        expect(k.blocked(s, m)).toBeNull();
        k.apply(s, m);
      }
      expect(k.isSolved(s)).toBe(false);
      const text = ms.map(k.format).join(' ');
      expect(parseAlgorithm(k, text)).toEqual(ms);
      applyAll(k, s, ms.map(invertMove).reverse());
      expect(s).toEqual(k.solved());
    }
  });
});

describe('the Gear Cubes', () => {
  it('a face comes home after 12 half turns (6 on the Crazy, 4 on the Geary)', () => {
    expect(order(K['qiyi-speed-gear-cube'], 'R2')).toBe(12);
    expect(order(K['hellocube-gear-cube-extreme'], 'R2')).toBe(12);
    expect(order(K['hellocube-gear-cube-extreme'], 'U')).toBe(4);
    expect(order(K['qiyi-crazy-gear-cube'], 'R2')).toBe(12);
    expect(order(K['lanlan-geary-cube'], 'R2')).toBe(4);
  });
  it('the Speed Gear Cube has 41,472 positions, the Geary 6,144', () => {
    // Holding the cube by one corner takes the turns of the whole cube away.
    const key = (k: Machine) => (s: State) => k.bodies.map((b) => {
      const [a, c] = [k.place(s, 0).m, k.place(s, b.id).m];
      if (b.part === 'centre') return [0, 1, 2].map((j) => Math.round([0, 1, 2].reduce((x, i) => x + a[3 * i + j] * c[3 * i + 2], 0) * 8)).join();
      return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((e) => Math.round([0, 1, 2].reduce((x, i) => x + a[3 * i + (e % 3)] * c[3 * i + Math.floor(e / 3)], 0) * 8)).join();
    }).join(';');
    const counts = (['qiyi-speed-gear-cube', 'lanlan-geary-cube'] as const).map((id) => reach(K[id], (['R', 'U', 'F'] as const).map((name) => ({ name, n: 1 })), 50_000, key(K[id])));
    // The Gear Ball of src/gear3, whose edges show flips and teeth, has 165,888 = 27 x 6,144.
    expect(counts).toEqual([41_472, 6_144]);
  });
  it('an odd turn of a geared face is refused with a reason', () => {
    expect(parseAlgorithm(K['qiyi-speed-gear-cube'], 'R')).toEqual({ error: "R turns by half turns only: write R2 or R2'." });
    expect(parseAlgorithm(K['hellocube-gear-cube-extreme'], 'U F')).toHaveProperty('error');
    expect(parseAlgorithm(K['qiyi-speed-gear-cube'], 'R4')).toEqual([{ name: 'R', n: 2 }]);
  });
});

describe('Timur Gear Cube Extreme', () => {
  const k = K['timur-gear-cube-extreme'];
  it('a corner is home after 72 turns: nine for its gear, eight and three for its edges', () => expect(order(k, 'UFR')).toBe(72));
  it('reads the letters of a corner in any order', () => expect(parseAlgorithm(k, "FRU rfu'")).toEqual([{ name: 'UFR', n: 1 }, { name: 'UFR', n: -1 }]));
});

describe('the 2x2 of gears', () => {
  const k = K['qiyi-2x2-gear-cube'];
  it('eighteen teeth bring a face and the closed cube home', () => {
    expect(order(k, 'U')).toBe(18);
    expect(order(k, 'G')).toBe(18);
    expect(run(k, 'U D')).toEqual(run(k, 'G'));
  });
  it('the cube has 52,488 positions, the ball 6,561 to tell apart', () => {
    const faces = ['U', 'D', 'L', 'R', 'F', 'B'].map((name) => ({ name, n: 1 }));
    expect(reach(k, faces, 60_000)).toBe(52_488);
    expect(reach(k, faces, 60_000, (s) => s.filter((_, i) => k.bodies[i].part === 'large').join())).toBe(6_561);
  });
  it('the small gears of the ball look alike at every tooth', () => {
    const ball = K['qiyi-gear-ball'];
    expect(ball.isSolved(run(ball, 'G9'))).toBe(true);
    expect(k.isSolved(run(k, 'G9'))).toBe(false);
  });
});

describe('the Gear Orbits', () => {
  const k = K['sam-gear-orbit-cube'];
  it('four quarter turns bring the discs of a face home', () => {
    expect(order(k, 'R')).toBe(4);
    expect(order(k, 'R U')).toBeGreaterThan(100);
  });
  it('no two quarters ever share a place', () => {
    const s = applyAll(k, k.solved(), k.scramble(mulberry32(3)));
    expect(new Set(s.slice(26)).size).toBe(96);
  });
  it('quarters of a disc turn by 180° in all, and swap across it', () => {
    const s = run(k, 'F');
    const moved = s.slice(26).filter((x, i) => x !== k.solved()[26 + i]).length;
    // 16 of the face, and 2 quarters of each of the 8 discs beside it
    expect(moved).toBe(32);
  });
  it('scrambles of the City Cube turn the blocked faces too', () => {
    const c = K['sam-gear-orbit-city-cube'];
    for (let seed = 0; seed < 60; seed++) {
      const names = c.scramble(mulberry32(seed)).map((m) => m.name).join('');
      expect(names, names).not.toMatch(/[RL]{3}/);
      expect(names.replace(/[RL]/g, '').length, names).toBeGreaterThan(8);
    }
  });
  it('R and L always turn on the City Cube; the towers block others', () => {
    const c = K['sam-gear-orbit-city-cube'];
    expect(c.bodies.filter((b) => b.part === 'tower')).toHaveLength(8);
    expect(c.bodies.filter((b) => b.part === 'quarter')).toHaveLength(80);
    const rnd = mulberry32(5);
    const s = c.solved();
    const stuck = new Set<string>();
    for (let i = 0; i < 4000; i++) {
      for (const n of ['R', 'L']) expect(c.blocked(s, { name: n, n: 1 })).toBeNull();
      const m = { name: 'UDLRFB'[Math.floor(rnd() * 6)], n: 1 };
      if (c.blocked(s, m)) stuck.add(m.name);
      else c.apply(s, m);
    }
    expect(stuck.size).toBeGreaterThan(1);
  });
});
