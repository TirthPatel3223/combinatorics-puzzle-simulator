/** The order of a permutation group, by the Schreier–Sims method. */

type Perm = readonly number[];

/** a after b */
const compose = (a: Perm, b: Perm): number[] => b.map((x) => a[x]);
const inverse = (a: Perm): number[] => {
  const out = new Array<number>(a.length);
  a.forEach((x, i) => (out[x] = i));
  return out;
};
const isIdentity = (a: Perm): boolean => a.every((x, i) => x === i);

interface Level {
  readonly point: number;
  readonly gens: number[][];
  /** For each point of the orbit, an element taking `point` to it. */
  readonly reach: Map<number, number[]>;
}

export function groupOrder(generators: readonly Perm[]): bigint {
  const levels: Level[] = [];

  /** Divide g by coset representatives from level `from` down: what is left, and where it stuck. */
  const sift = (g: number[], from: number): { rest: number[]; level: number } => {
    let rest = g;
    let i = from;
    for (; i < levels.length; i++) {
      const rep = levels[i].reach.get(rest[levels[i].point]);
      if (!rep) break;
      rest = compose(inverse(rep), rest);
    }
    return { rest, level: i };
  };

  const add = (g: number[], at: number): void => {
    if (at === levels.length) {
      const point = g.findIndex((x, i) => x !== i);
      levels.push({ point, gens: [], reach: new Map([[point, g.map((_, i) => i)]]) });
    }
    const level = levels[at];
    level.gens.push(g);
    // extend the orbit, and sift every Schreier generator it gives into the levels below
    const queue = [...level.reach.keys()];
    for (let head = 0; head < queue.length; head++) {
      const p = queue[head];
      const u = level.reach.get(p)!;
      for (let k = 0; k < level.gens.length; k++) {
        const s = level.gens[k];
        const q = s[p];
        const v = level.reach.get(q);
        if (!v) {
          level.reach.set(q, compose(s, u));
          queue.push(q);
          continue;
        }
        const { rest, level: stuck } = sift(compose(inverse(v), compose(s, u)), at + 1);
        if (!isIdentity(rest)) for (let l = stuck; l > at; l--) add(rest, l);
      }
    }
  };

  for (const g of generators) {
    const { rest, level } = sift([...g], 0);
    if (!isIdentity(rest)) for (let l = level; l >= 0; l--) add(rest, l);
  }
  return levels.reduce((n, l) => n * BigInt(l.reach.size), 1n);
}
