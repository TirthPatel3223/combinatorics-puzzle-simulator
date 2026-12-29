import { describe, expect, it } from 'vitest';
import { FACE_NORMAL } from '../../src/gear3/geometry';
import { JOINS, bandagedOrbit } from '../../src/gearworks/halves';
import { type Machine, type Move, type State, applyAll, invertMove, mulberry32 } from '../../src/gearworks/machine';
import { parseAlgorithm } from '../../src/gearworks/notation';
import { orbit } from '../../src/gearworks/orbit';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const F = ['U', 'D', 'L', 'R', 'F', 'B'] as const;
const CUBES = { 'Bandaged-2': [bandagedOrbit(JOINS.two), JOINS.two], 'Bandaged-4': [bandagedOrbit(JOINS.four), JOINS.four] } as const;
const free = (k: Machine, s: State): string => F.filter((f) => !k.blocked(s, { name: f, n: 1 })).join('');
const run = (k: Machine, text: string): State => applyAll(k, k.solved(), parseAlgorithm(k, text) as Move[]);
const halves = (k: Machine) => k.bodies.filter((b) => b.part === 'half').map((b) => b.id);

describe('what is joined', () => {
  it('Bandaged-2: 16 halves on two faces, 64 quarters; Bandaged-4: 32 halves on four, 32 quarters', () => {
    const count = (k: Machine, part: string) => k.bodies.filter((b) => b.part === part).length;
    expect(Object.values(CUBES).map(([k]) => [count(k, 'half'), count(k, 'quarter')])).toEqual([[16, 64], [32, 32]]);
  });
  it('every slit runs as in the photos: white to yellow on the first, orange to red on the second', () => {
    for (const [k, along] of [[CUBES['Bandaged-2'][0], 2], [CUBES['Bandaged-4'][0], 1]] as const)
      for (const id of halves(k)) {
        const { m, at = [0, 0, 0] } = k.place(k.solved(), id);
        // two points of the edge of the half along its slit
        const p = ([[0.2, 0.398, 1], [0.6, 0.398, 1]] as Vec3[]).map((v) => mat3Vec(m, v).map((x, i) => x + at[i]));
        expect(Math.abs(p[0][along] - p[1][along])).toBeCloseTo(0.4, 6);
      }
  });
});

describe.each(Object.keys(CUBES) as (keyof typeof CUBES)[])('%s', (name) => {
  const [k, joins] = CUBES[name];
  const turning: readonly string[] = [...joins.quarter, ...joins.half];

  it('only the faces with buttons ever turn, whatever is done', () => {
    // all arrangements of the halves, each with one state that shows it
    const key = (s: State) => halves(k).map((i) => s[i]).sort((a, b) => a - b).join();
    const seen = new Map([[key(k.solved()), k.solved()]]);
    // the plain machine knows only the halves in the way, not which faces are said to be dead
    const plain = orbit({ halves: joins.halves });
    for (const s of seen.values()) for (const f of F) for (const n of [1, 2, -1]) {
      if (plain.blocked(s, { name: f, n })) continue;
      expect(turning).toContain(f);
      const t = applyAll(plain, [...s], [{ name: f, n }]);
      if (!seen.has(key(t))) seen.set(key(t), t);
    }
    expect(seen.size).toBe(name === 'Bandaged-2' ? 4 : 7);
    for (const s of seen.values()) for (const f of F) expect(!k.blocked(s, { name: f, n: 1 })).toBe(!plain.blocked(s, { name: f, n: 1 }));
    expect(k.groups.flatMap((g) => g.rows.flat().map((m) => m.name)).sort()).toEqual([...turning, ...turning].sort());
  });
  it('a quarter turn of a locking face leaves only that face and the opposite one free', () => {
    for (const f of joins.half) {
      const s = applyAll(k, k.solved(), [{ name: f, n: 1 }]);
      expect(free(k, s)).toBe('LR'.includes(f) ? 'LR' : 'FB');
      expect(k.status(s)).toContain(`locked: turn ${f} by another 90°`);
      const both = applyAll(k, [...s], [{ name: 'LR'.includes(f) ? 'LR'.replace(f, '') : 'FB'.replace(f, ''), n: 1 }]);
      expect(k.status(both)).toMatch(/turn \w and \w by another 90°/);
      expect(k.status(applyAll(k, [...s], [{ name: f, n: 1 }]))).toMatch(/^\d+ disc pieces on another face$/);
    }
    for (const f of joins.quarter) expect(free(k, applyAll(k, k.solved(), [{ name: f, n: 1 }]))).toBe(free(k, k.solved()));
  });
  it('says why a face never turns', () => {
    for (const f of F) if (!turning.includes(f)) expect(k.blocked(k.solved(), { name: f, n: 2 })).toContain('never turns');
  });
  it('scrambles move every group of pieces that can move, and undo to solved', () => {
    // groups that the free turns carry into one another, worked out from single turns
    const gens: Move[] = [...joins.quarter.map((n) => ({ name: n, n: 1 })), ...joins.half.map((n) => ({ name: n, n: 2 }))];
    const parent = k.bodies.map((_, i) => i);
    const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    const pose = (s: State, i: number): string => {
      const { m, at = [0, 0, 0] } = k.place(s, i);
      return [...m, ...at].map((x) => Math.round(x * 100) + 0).join();
    };
    /** A point in the middle of the piece, to tell the place from the way the piece lies in it. */
    const MIDDLE: Record<string, Vec3> = { corner: [1, 1, 1], edge: [0, 1, 1], centre: [0, 0, 1], quarter: [0.5, 0.5, 1], half: [0.398, 0.5, 1] };
    const where = (s: State, i: number): string => {
      const { m, at = [0, 0, 0] } = k.place(s, i);
      return `${k.bodies[i].part}|${mat3Vec(m, MIDDLE[k.bodies[i].part]).map((x, c) => Math.round((x + at[c]) * 100) + 0).join()}`;
    };
    const at = new Map(k.bodies.map((b) => [where(k.solved(), b.id), b.id]));
    const canMove = new Set<number>();
    for (const g of gens) {
      const s = applyAll(k, k.solved(), [g]);
      for (const b of k.bodies) {
        if (pose(s, b.id) === pose(k.solved(), b.id) || b.part === 'centre') continue;
        canMove.add(b.id);
        const to = at.get(where(s, b.id));
        expect(to).toBeDefined();
        parent[root(b.id)] = root(to!);
      }
    }
    const groups = new Map<number, number[]>();
    for (const i of canMove) groups.set(root(i), [...(groups.get(root(i)) ?? []), i]);
    const away: number[] = [];
    /** How often each group ends somewhere else. A pair that a half turn swaps is at home after every second one. */
    const ends = new Map([...groups.keys()].map((g) => [g, 0]));
    for (let seed = 0; seed < 40; seed++) {
      const ms = k.scramble(mulberry32(seed));
      expect(ms).toHaveLength(joins.length);
      expect(new Set(ms.map((m) => m.name)).size).toBe(turning.length);
      const s = k.solved();
      const touched = new Set<number>();
      for (const [i, m] of ms.entries()) {
        expect(k.blocked(s, m)).toBeNull();
        if (i) expect(m.name).not.toBe(ms[i - 1].name);
        const before = [...s];
        k.apply(s, m);
        for (const b of canMove) if (s[b] !== before[b]) touched.add(root(b));
      }
      const moved = [...canMove].filter((i) => pose(s, i) !== pose(k.solved(), i));
      expect(touched.size).toBe(groups.size);
      for (const [g, ids] of groups) if (ids.some((x) => moved.includes(x))) ends.set(g, ends.get(g)! + 1);
      away.push(moved.length / canMove.size);
      applyAll(k, s, ms.map(invertMove).reverse());
      expect(s).toEqual(k.solved());
    }
    for (const [g, n] of ends) expect(n, `group of ${k.bodies[g].part} ${g}`).toBeGreaterThan(8);
    expect(away.reduce((a, b) => a + b) / away.length).toBeGreaterThan(name === 'Bandaged-2' ? 0.75 : 0.5);
  });
});

it("a shop's photo of both cubes in a pattern shows what R2 L2 and the other free half turns do", () => {
  /** Colour letters of a face row by row, corners and edges and centre, seen from outside with `up` at the top. */
  const face = (k: Machine, s: State, f: 'U' | 'F' | 'L'): string => {
    const FRAMES: Record<string, readonly [Vec3, Vec3, Vec3]> = { U: [[0, 1, 0], [1, 0, 0], [0, 0, -1]], F: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], L: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]] };
    const [n, right, up] = FRAMES[f];
    const letter = (v: Vec3): string => 'ORBGWY'['UDRLFB'.split('').findIndex((g) => dot(v, FACE_NORMAL[g as 'U']) > 0.5)];
    return [1, 0, -1].map((y) => [-1, 0, 1].map((x) => {
      const p = n.map((c, i) => c + x * right[i] + y * up[i]) as unknown as Vec3;
      for (let b = 0; b < 26; b++) {
        const home = k.place(k.solved(), b).m;
        const now = k.place(s, b).m;
        // the turn the piece has made since the start, and with it where the sticker on this face came from
        const back = (v: Vec3): Vec3 => mat3Vec(home, [0, 1, 2].map((c) => now[c] * v[0] + now[3 + c] * v[1] + now[6 + c] * v[2]) as unknown as Vec3).map(Math.round) as unknown as Vec3;
        const from = back(p);
        const kind = { corner: 3, edge: 2, centre: 1 }[k.bodies[b].part as 'edge'];
        const at = mat3Vec(home, kind === 3 ? [1, 1, 1] : kind === 2 ? [0, 1, 1] : [0, 0, 1]).map(Math.round);
        if (at.every((v, i) => v === from[i] + 0)) return letter(back(n));
      }
      return '?';
    }).join('')).join('/');
  };
  const two = CUBES['Bandaged-2'][0];
  const a = run(two, 'R2 L2 U2 D2');
  // Los Mundos de Rubik, photo 4969: stripes on orange and green, a checkerboard only between white and yellow
  expect([face(two, a, 'U'), face(two, a, 'F'), face(two, a, 'L')]).toEqual(['ROR/ROR/ROR', 'WYW/YWY/WYW', 'BBB/GGG/BBB']);
  const four = CUBES['Bandaged-4'][0];
  const b = run(four, 'R2 L2 F2 B2');
  expect([face(four, b, 'U'), face(four, b, 'F'), face(four, b, 'L')]).toEqual(['ORO/ROR/ORO', 'YWY/YWY/YWY', 'BGB/BGB/BGB']);
});
