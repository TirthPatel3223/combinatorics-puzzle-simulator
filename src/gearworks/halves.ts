/**
 * The Bandaged Gear Orbits: on some faces the quarters of a disc are joined in pairs, so a disc is two halves. A half that lies across a cut
 * blocks that turn. A search over the places of the halves (tools/gearworks/halves.gen.ts) shows what is left: there are only 4 arrangements of
 * them on the Bandaged-2 and 7 on the Bandaged-4. Two opposite faces have a half across their cut in every one, so they never turn.
 * Some faces can stop after a quarter turn, but then only they and the opposite face can turn on: for all others they make half turns.
 */
import type { Face } from '../gear3/geometry';
import { mat3Vec } from '../puzzle/vec';
import type { Machine, Move, State } from './machine';
import { CUT, orbit } from './orbit';

export interface Joins {
  /** Faces with half discs, and the axis (0 = x, 1 = y, 2 = z) that the two halves of a disc lie apart on. */
  readonly halves: Partial<Record<Face, 0 | 1 | 2>>;
  /** Faces that turn by 90° without locking the others. */
  readonly quarter: readonly Face[];
  /** Faces that lock the others until they have made a half turn. */
  readonly half: readonly Face[];
  /** Turns in a scramble. */
  readonly length: number;
}
/**
 * The pattern on the faces against that of the Gear Orbit. In 11 photos of three faces each, the faces stand 1.026 to 1.035 of the Gear Orbit's
 * pattern away from the middle, 1.030 on average (tools/gearworks/halves_layover.py lift).
 */
export const PATTERN = 1 / 1.03;
/** Read from photos of all six faces (docs/gearworks.md). */
export const JOINS = {
  /** Orange and red in halves, slits from white to yellow. */
  two: { halves: { U: 0, D: 0 }, quarter: ['U', 'D'], half: ['L', 'R'], length: 30 },
  /** White, green, yellow and blue in halves, slits from orange to red. */
  four: { halves: { F: 0, B: 0, L: 2, R: 2 }, quarter: [], half: ['L', 'R', 'F', 'B'], length: 20 },
} as const satisfies Record<string, Joins>;

export function bandagedOrbit(joins: Joins): Machine {
  const k = orbit({ halves: joins.halves, cut: CUT * PATTERN });
  const turning: readonly Face[] = [...joins.quarter, ...joins.half];
  const dead = (f: string): boolean => !(turning as readonly string[]).includes(f);
  const home = k.solved();
  const side = (s: State, i: number): string => mat3Vec(k.place(s, i).m, [0, 0, 1]).map(Math.round).join();
  const away = (s: State, i: number): boolean => k.bodies[i].part !== 'corner' && k.bodies[i].part !== 'edge' && k.bodies[i].part !== 'centre' && side(s, i) !== side(home, i);
  const axis = (f: string): number => 'RLUDFB'.indexOf(f) >> 1;
  return {
    ...k,
    groups: k.groups.map((g) => ({ ...g, rows: g.rows.map((r) => r.filter((m) => !dead(m.name))) })),
    blocked: (s, m) => (dead(m.name) ? `${m.name} never turns: half discs always lie across its cut.` : k.blocked(s, m)),
    status(s) {
      const stuck = turning.filter((f) => k.blocked(s, { name: f, n: 1 }));
      if (!stuck.length) return `${k.bodies.filter((b) => away(s, b.id)).length} disc pieces on another face`;
      // The faces that stand half way: turning them on sets the others free.
      const free = turning.filter((f) => !stuck.includes(f));
      const on = [[free[0]], [free[1]], free].find((fs) => {
        const t = [...s];
        for (const name of fs) k.apply(t, { name, n: 1 });
        return stuck.every((f) => !k.blocked(t, { name: f, n: 1 }));
      });
      return `${stuck.join(', ')} locked: turn ${(on ?? free).join(' and ')} by another 90°`;
    },
    scramble(rnd) {
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
      const out: Move[] = [];
      while (out.length < joins.length) {
        const [a, b] = [out.at(-2)?.name ?? '', out.at(-1)?.name ?? ''];
        // never the same face twice, nor a third turn about one axis
        const name = pick(turning.filter((f) => f !== b && !(a && axis(a) === axis(b) && axis(f) === axis(b))));
        out.push({ name, n: (joins.half as readonly Face[]).includes(name) ? 2 : pick([1, -1, 2]) });
      }
      return out;
    },
    scrambleTag: joins.quarter.length ? `${joins.length} turns, ${joins.half.join(' and ')} by 180°` : `${joins.length} half turns`,
  };
}
