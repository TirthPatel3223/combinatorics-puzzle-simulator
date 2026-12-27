/**
 * The 2x2x2 of gears. Four corners have nine teeth, the four between them six, and every gear meshes with its three neighbours. Closed, all eight run
 * together (G). Pulled apart along an axis, the four gears of either half run on their own.
 *
 * State: teeth run by each corner, large ones clockwise (0 to 8), small ones anticlockwise (0 to 5).
 */
import { CORNER_SLOTS, CUBE_GROUP, FACES, FACE_NORMAL, type Face } from '../gear3/geometry';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec, normalize, scale } from '../puzzle/vec';
import { type Machine, type Move, type Pose, mod, short, way } from './machine';

export const TEETH = { large: 9, small: 6 } as const;
/** A turn comes back after so many teeth. */
export const ORDER = 18;
/** Pull apart, run the gears, push together: shares of the time. */
const [PULLED, PUSH] = [0.24, 0.76];
const ease = (x: number): number => x * x * (3 - 2 * x);

export interface ShiftSpec {
  /** How far each half is pulled out. */
  readonly pull: number;
  /** The small gears have one colour all over. */
  readonly plainSmall?: boolean;
}

export function gearShift(spec: ShiftSpec): Machine {
  const large = CORNER_SLOTS.map((c) => c.pos[0] * c.pos[1] * c.pos[2] > 0);
  const teeth = large.map((l) => (l ? TEETH.large : TEETH.small));
  /** The large part is drawn at UFR, the small one at UFL. */
  const HOME: readonly Mat3[] = CORNER_SLOTS.map((c, i) => CUBE_GROUP.elements.find((g) => dot(mat3Vec(g, large[i] ? [1, 1, 1] : [-1, 1, 1]), c.pos) > 2.9)!);
  const on = (i: number, name: string): boolean => name === 'G' || dot(CORNER_SLOTS[i].pos, FACE_NORMAL[name as Face]) > 0;
  const faces: readonly Face[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const row = (n: number): Move[] => faces.map((name) => ({ name, n }));
  return {
    bodies: CORNER_SLOTS.map((_, i) => ({ id: i, part: large[i] ? 'large' : 'small' })),
    groups: [
      { label: 'All eight gears, closed', tag: '1 tooth', rows: [[{ name: 'G', n: 1 }, { name: 'G', n: -1 }]] },
      { label: 'Pulled apart, clockwise', tag: '1 tooth', rows: [row(1)] },
      { label: 'Pulled apart, anticlockwise', tag: '1 tooth', rows: [row(-1)] },
    ],
    labels: [...faces.map((f) => ({ name: f as string, at: FACE_NORMAL[f] }))],
    solved: () => CORNER_SLOTS.map(() => 0),
    blocked: () => null,
    apply(s, m) {
      s.forEach((x, i) => {
        if (on(i, m.name)) s[i] = mod(x + m.n, teeth[i]);
      });
    },
    place(s, i, m = null, t = 0): Pose {
      let run = s[i];
      let at: Vec3 | undefined;
      if (m && t) {
        if (m.name === 'G') run += m.n * t;
        else {
          const n = FACE_NORMAL[m.name as Face];
          const open = t < PULLED ? ease(t / PULLED) : t > PUSH ? ease((1 - t) / (1 - PUSH)) : 1;
          at = scale(n, (on(i, m.name) ? 1 : -1) * spec.pull * open);
          if (on(i, m.name)) run += m.n * ease(Math.max(0, Math.min(1, (t - PULLED) / (PUSH - PULLED))));
        }
      }
      const angle = ((large[i] ? -1 : 1) * run * 2 * Math.PI) / teeth[i];
      return { m: mat3Mul(axisAngleMat3(normalize(CORNER_SLOTS[i].pos), angle), HOME[i]), at };
    },
    isSolved: (s) => s.every((x, i) => x === 0 || (spec.plainSmall && !large[i])),
    status(s) {
      const home = s.filter((x, i) => x === 0 && (!spec.plainSmall || large[i])).length;
      return `${home} of ${spec.plainSmall ? 4 : 8} ${spec.plainSmall ? 'large gears' : 'gears'} at home`;
    },
    format: (m) => `${m.name}${Math.abs(m.n) === 1 ? '' : Math.abs(m.n)}${way(m.n)}`,
    effort: (m) => (m.name === 'G' ? 0.35 * Math.abs(m.n) : 1 + 0.15 * (Math.abs(m.n) - 1)),
    read: (word, count) => (word === 'G' || (FACES as readonly string[]).includes(word) ? { name: word, n: short(count, ORDER) } : null),
    touch: (_, i) => ({ name: 'G', n: large[i] ? 1 : -1 }),
    scramble(rnd) {
      const out: Move[] = [];
      let last = '';
      while (out.length < 9) {
        const name = faces[Math.floor(rnd() * 6)];
        if (name === last) continue;
        last = name;
        const n = 1 + Math.floor(rnd() * 8);
        out.push({ name, n: rnd() < 0.5 ? n : -n });
      }
      out.push({ name: 'G', n: 1 + Math.floor(rnd() * 5) });
      return out;
    },
    scrambleTag: '10 random turns',
  };
}
