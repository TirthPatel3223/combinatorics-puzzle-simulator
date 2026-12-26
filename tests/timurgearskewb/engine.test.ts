import { describe, expect, it } from 'vitest';
import { type Vec3, axisAngleMat3, dot, mat3Vec } from '../../src/puzzle/vec';
import { CORNERS, FACES, carry, faceOf, opposite, unit } from '../../src/timurgearskewb/geometry';
import { type Move, SPIN, formatMove, invertMove, parseAlgorithm } from '../../src/timurgearskewb/notation';
import { CENTRE0, PIECES, PRONGED_IDS, STICKER_COUNT } from '../../src/timurgearskewb/pieces';
import { generateScramble } from '../../src/timurgearskewb/scramble';
import { TimurGearSkewbState } from '../../src/timurgearskewb/state';

const alg = (text: string): Move[] => {
  const m = parseAlgorithm(text);
  if ('error' in m) throw new Error(m.error);
  return m;
};
const after = (text: string) => TimurGearSkewbState.solved().applyAll(alg(text));
const id = (name: string) => PIECES.find((p) => p.name === name)!.id;
const ALL: Move[] = [...CORNERS.map((_, corner) => corner), SPIN].flatMap((corner) => [{ corner, dir: 1 }, { corner, dir: -1 }] as Move[]);

describe('Timur Gear Skewb: pieces', () => {
  it('has 14 pieces and 66 stickers; UFR, UBL, DFL and DBR are the pronged corners', () => {
    expect(PIECES).toHaveLength(14);
    expect(STICKER_COUNT).toBe(66);
    expect(CORNERS.filter((c) => c.pronged).map((c) => c.name).sort()).toEqual(['DBR', 'DFL', 'UBL', 'UFR']);
    for (let c = 0; c < 8; c++) expect(CORNERS[opposite(c)].pronged).toBe(!CORNERS[c].pronged);
  });
  it('turns half of the pieces at a time: a corner, three of the other kind and three centres', () => {
    for (let c = 0; c < 8; c++) {
      const kinds = after("UFL DFR' UBL").half(c).map((i) => PIECES[i].kind);
      expect(kinds.filter((k) => k === 'centre')).toHaveLength(3);
      expect(kinds.filter((k) => k === (CORNERS[c].pronged ? 'tall' : 'pronged'))).toHaveLength(3);
      expect(kinds).toHaveLength(7);
    }
  });
});

describe('Timur Gear Skewb: gears', () => {
  it('a third of a turn drives one pronged gear and three suns, five teeth each', () => {
    const s = after('UFR');
    expect(s.teeth[id('UFR')]).toBe(1); // five of six teeth clockwise
    for (const f of ['U', 'F', 'R']) expect(s.teeth[id(f)]).toBe(5);
    for (const n of ['UBL', 'DFL', 'DBR', 'D', 'B', 'L']) expect(s.teeth[id(n)]).toBe(0);
  });
  it('the same turn from the tall end drives the same gears', () => {
    const [a, b] = [after('UFR'), after('DBL')];
    expect([...b.teeth]).toEqual([...a.teeth]);
    expect(b.key()).toBe(a.key());
    expect([...b.turn]).not.toEqual([...a.turn]);
  });
  it('three turns of a corner turn its gear over and leave the rest alone, six bring all home', () => {
    const s = after('(UFR)3');
    expect(s.isSolved()).toBe(false);
    expect(s.raised()).toBe(1);
    expect([...s.turn]).toEqual([...TimurGearSkewbState.solved().turn]);
    expect(s.teeth[id('UFR')]).toBe(3);
    for (const c of CORNERS) {
      expect(after(`(${c.name})3`).isSolved(), c.name).toBe(false);
      expect(after(`(${c.name})6`).isSolved(), c.name).toBe(true);
    }
  });
  it('the sun beside the gear sees the edge between two stickers after one turn, as on RedKB\'s video (17 to 18.5 s)', () => {
    // Stickers of a gear lie at 0, 120, 240 degrees; after an odd number of teeth an edge between two of them points at each sun.
    for (const [text, teeth] of [['UFR', 1], ["UFR'", 5], ['UFR UFR', 2]] as const) expect(after(text).teeth[0]).toBe(teeth);
  });
  it('all gears run together by one tooth without a turn, and are home after six', () => {
    const s = after('G');
    expect(PRONGED_IDS.every((i) => s.teeth[i] === 5)).toBe(true);
    expect(PIECES.slice(CENTRE0).every((p) => s.teeth[p.id] === 1)).toBe(true);
    expect(s.raised()).toBe(4);
    expect(after('G3').isSolved()).toBe(false);
    expect(after('G6').isSolved()).toBe(true);
    expect(after("G UFL G' UFL'").isSolved()).toBe(true);
  });
  it('meshing gears always run against each other: teeth of a pronged gear and its suns pass one for one', () => {
    for (const m of ALL) {
      const s = after("UFL' DFR UBL");
      const driven = s.driven(m);
      const before = s.clone();
      s.apply(m);
      for (const i of driven) {
        const n = i < CENTRE0 ? 6 : 8;
        const ran = (s.teeth[i] - before.teeth[i] + n) % n;
        const want = (m.corner === SPIN ? 1 : 5) * m.dir * (i < CENTRE0 ? -1 : 1);
        expect(ran).toBe(((want % n) + n) % n);
      }
    }
  });
  it('part of the way through a move, the last pose is the next state', () => {
    for (const m of ALL) {
      const s = after("UFL' DFR G UBL");
      const next = s.clone();
      next.apply(m);
      for (const p of PIECES) {
        next.carrier(p.id).forEach((v, i) => expect(s.carrier(p.id, m, 1)[i]).toBeCloseTo(v, 9));
        next.gear(p.id).forEach((v, i) => expect(s.gear(p.id, m, 1)[i]).toBeCloseTo(v, 9));
      }
    }
  });
});

describe('Timur Gear Skewb: whole cube, notation, scramble', () => {
  it('a whole-cube turn is still solved', () => {
    expect(after("UFR DBL'").isSolved()).toBe(true);
    expect(after("UFR DBL").isSolved()).toBe(false);
  });
  it('every move is undone by its inverse', () => {
    const start = after("UFL G DBR' UBR");
    for (const m of ALL) {
      const s = start.clone().applyAll([m, invertMove(m)]);
      expect([...s.turn, ...s.teeth]).toEqual([...start.turn, ...start.teeth]);
    }
  });
  it('reads and writes moves', () => {
    expect(alg("UFR frd' G2 (UFL DBL')2 [UBR, G]").map(formatMove).join(' ')).toBe("UFR DFR' G G UFL DBL' UFL DBL' UBR G UBR' G'");
    expect(alg('UFR5').map(formatMove)).toEqual(["UFR'"]);
    for (const bad of ['UFX', '(UFR', 'UF', 'UFR)', 'UDF']) expect(parseAlgorithm(bad)).toHaveProperty('error');
  });
  it('scrambles with moves that can be listed, and never ends solved', () => {
    for (let seed = 0; seed < 200; seed++) {
      const ms = generateScramble(seed);
      expect(ms.filter((m) => m.corner !== SPIN)).toHaveLength(24);
      expect(TimurGearSkewbState.solved().applyAll(ms).isSolved()).toBe(false);
      expect(alg(ms.map(formatMove).join(' '))).toEqual(ms);
    }
  });
  it('blocks and suns of a centre never part, and every colour of a solved cube sits on one face', () => {
    for (const p of PIECES) expect(mat3Vec(carry(p.kind === 'centre' ? [0, 0, 1] : p.kind === 'pronged' ? [1, 1, 1] : [-1, 1, 1], p.home), p.kind === 'centre' ? [0, 0, 1] : p.kind === 'pronged' ? [1, 1, 1] : [-1, 1, 1])).toEqual(p.home);
    expect(new Set(FACES.map((f) => faceOf(PIECES.find((p) => p.name === f)!.home))).size).toBe(6);
  });
});

/** Order of the permutation group, by Schreier and Sims. */
function groupOrder(gens: number[][]): bigint {
  const n = gens[0].length;
  const mul = (a: number[], b: number[]) => a.map((x) => b[x]); // a, then b
  const inv = (a: number[]) => {
    const r = new Array<number>(n);
    a.forEach((x, i) => (r[x] = i));
    return r;
  };
  const levels: { base: number; gens: number[][]; reps: Map<number, number[]> }[] = [];
  const one = Array.from({ length: n }, (_, i) => i);
  const sift = (g: number[], from: number): [number[], number] => {
    for (let i = from; i < levels.length; i++) {
      const rep = levels[i].reps.get(g[levels[i].base]);
      if (!rep) return [g, i];
      g = mul(g, inv(rep));
    }
    return [g, levels.length];
  };
  const insert = (g: number[], at: number): void => {
    if (g.every((x, i) => x === i)) return;
    if (at === levels.length) levels.push({ base: g.findIndex((x, i) => x !== i), gens: [], reps: new Map() });
    const l = levels[at];
    if (!l.reps.size) l.reps.set(l.base, one);
    l.gens.push(g);
    const queue = [...l.reps.keys()];
    const checked = new Set<string>();
    for (let q = 0; q < queue.length; q++)
      for (const s of l.gens) {
        const y = s[queue[q]];
        if (!l.reps.has(y)) l.reps.set(y, mul(l.reps.get(queue[q])!, s)), queue.push(y);
      }
    for (const x of queue)
      for (let k = 0; k < l.gens.length; k++) {
        if (checked.has(`${x}:${k}`)) continue;
        const s = l.gens[k];
        const h = mul(mul(l.reps.get(x)!, s), inv(l.reps.get(s[x])!));
        const [rest, level] = sift(h, at + 1);
        if (rest.some((v, i) => v !== i)) for (let j = at + 1; j <= level; j++) insertAt(rest, j, level);
      }
  };
  const insertAt = (g: number[], j: number, level: number) => {
    if (j === level) insert(g, j);
  };
  for (const g of gens) {
    const [rest, level] = sift(g, 0);
    if (rest.some((v, i) => v !== i)) insert(rest, Math.min(level, 0));
  }
  return levels.reduce((a, l) => a * BigInt(l.reps.size), 1n);
}

describe('Timur Gear Skewb: number of positions', () => {
  /** Marks on every part whose turning can be seen, as points in space; a move permutes them. */
  const marks: { id: number; gear: boolean; at: Vec3 }[] = [];
  for (const p of PIECES) {
    if (p.kind === 'centre') {
      marks.push({ id: p.id, gear: false, at: p.home });
      continue;
    }
    const axis = unit(p.home);
    const side = unit([2 * p.home[0], -p.home[1], -p.home[2]]);
    for (let k = 0; k < 3; k++) marks.push({ id: p.id, gear: false, at: add(axis, mat3Vec(axisAngleMat3(axis, (k * 2 * Math.PI) / 3), side), 0.1) });
    if (p.kind === 'pronged') for (let k = 0; k < 6; k++) marks.push({ id: p.id, gear: true, at: add(axis, mat3Vec(axisAngleMat3(axis, (k * Math.PI) / 3), side), 0.2) });
  }
  function add(a: Vec3, b: Vec3, k: number): Vec3 {
    return [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  }
  const perm = (m: Move): number[] => {
    const s = TimurGearSkewbState.solved();
    s.apply(m);
    return marks.map((x) => {
      const q = mat3Vec(x.gear ? s.gear(x.id) : s.carrier(x.id), x.at);
      const to = marks.findIndex((y) => y.gear === x.gear && Math.hypot(q[0] - y.at[0], q[1] - y.at[1], q[2] - y.at[2]) < 1e-6);
      expect(to).toBeGreaterThanOrEqual(0);
      return to;
    });
  };
  // Hold the cube by its corner UFR: every turn is one of the four that leave that corner in place.
  const free = CORNERS.map((_, i) => i).filter((c) => dot(CORNERS[c].vertex, [1, 1, 1]) < 0);
  it('is the Skewb\'s 3,149,280 times 48 for the gears', () => {
    expect(free).toHaveLength(4);
    // The Skewb alone: leave the gears out.
    const few = marks.map((x, i) => (x.gear ? -1 : i)).filter((i) => i >= 0);
    const skewb = groupOrder(free.map((corner) => { const p = perm({ corner, dir: 1 }); return few.map((i) => few.indexOf(p[i])); }));
    expect(skewb).toBe(3149280n);
    const turns = groupOrder(free.map((corner) => perm({ corner, dir: 1 })));
    const all = groupOrder([...free, SPIN].map((corner) => perm({ corner, dir: 1 })));
    console.log('positions by turns alone', turns, 'with the gears run by hand', all);
    expect(all).toBe(3149280n * 48n);
  });
});
