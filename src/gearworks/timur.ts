/**
 * Timur's Gear Cube Extreme. Eight corners turn by thirds. A corner carries three small tiles on each side of it and a gear of nine teeth on its
 * axis; the three edges beside it, gears of eight teeth, go round with it. They roll on the still part by seven teeth, and drive the gear of the
 * corner by seven teeth the same way as the turn: 280° on top of the 120°. So the edges end one tooth askew and the corner gear 40° on.
 *
 * State: turns made by each corner (0 to 8), then the rotation of every edge (index into CUBE_GROUP), then its teeth (0 to 7, counterclockwise).
 */
import { CORNER_SLOTS, CUBE_GROUP, EDGE_SLOTS } from '../gear3/geometry';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';
import { type Body, type Machine, type Move, type State, mod, short, way } from './machine';

export const CORNER_TEETH = 9;
export const EDGE_TEETH = 8;
/** Teeth in one turn. */
export const RUN = 7;

const G = CUBE_GROUP.elements;
const AXES: readonly Vec3[] = CORNER_SLOTS.map((c) => c.dir);
const NAMES = CORNER_SLOTS.map((c) => c.name);
const THIRD = 2 * Math.PI / 3;
const TURN = AXES.map((a) => [1, -1].map((d) => CUBE_GROUP.indexOf(axisAngleMat3(a, -d * THIRD).map(Math.round) as unknown as Mat3)));
const [E0, T0] = [8, 20];

export function timurCube(): Machine {
  const bodies: Body[] = [];
  const which: { kind: 'corner' | 'gear' | 'edge' | 'cog' | 'centre'; i: number }[] = [];
  const add = (kind: (typeof which)[number]['kind'], i: number) => {
    bodies.push({ id: bodies.length, part: kind });
    which.push({ kind, i });
  };
  for (let i = 0; i < 8; i++) (add('corner', i), add('gear', i));
  for (let i = 0; i < 12; i++) (add('edge', i), add('cog', i));
  for (let i = 0; i < 6; i++) add('centre', i);
  const CENTRES: readonly Mat3[] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map((n) => G.find((g) => dot(mat3Vec(g, [0, 0, 1]), n as unknown as Vec3) > 0.9)!);
  const near = (s: State, e: number, c: number): boolean => Math.round(dot(mat3Vec(G[s[E0 + e]], EDGE_SLOTS[e].pos), CORNER_SLOTS[c].pos)) === 2;
  const corner = (name: string): number => {
    const key = [...name].sort().join('');
    return NAMES.findIndex((n) => [...n].sort().join('') === key);
  };
  const row = (n: number): Move[] => NAMES.map((name) => ({ name, n }));

  return {
    bodies,
    groups: [{ label: 'Clockwise', tag: '120°', rows: [row(1)] }, { label: 'Anticlockwise', tag: '120°', rows: [row(-1)] }],
    labels: CORNER_SLOTS.map((c) => ({ name: c.name, at: [c.pos[0] * 1.42, c.pos[1] * 1.42, c.pos[2] * 1.42] })),
    solved: () => [...Array<number>(32).fill(0)],
    blocked: () => null,
    apply(s, m) {
      const c = corner(m.name);
      const d = m.n > 0 ? 1 : -1;
      for (let k = 0; k < Math.abs(m.n); k++) {
        s[c] = mod(s[c] + d, CORNER_TEETH);
        const on = EDGE_SLOTS.map((_, e) => near(s, e, c));
        on.forEach((yes, e) => {
          if (!yes) return;
          s[E0 + e] = CUBE_GROUP.mul(TURN[c][d > 0 ? 0 : 1], s[E0 + e]);
          s[T0 + e] = mod(s[T0 + e] + RUN * d, EDGE_TEETH);
        });
      }
    },
    place(s, body, m = null, t = 0) {
      const { kind, i } = which[body];
      if (kind === 'centre') return { m: CENTRES[i] };
      const c = m && t ? corner(m.name) : -1;
      const go = m && t ? m.n * t : 0;
      if (kind === 'corner' || kind === 'gear') {
        const turns = s[i] + (c === i ? go : 0);
        const angle = kind === 'corner' ? turns * THIRD : turns * (THIRD + (RUN * 2 * Math.PI) / CORNER_TEETH);
        return { m: mat3Mul(axisAngleMat3(AXES[i], -angle), G[CORNER_SLOTS[i].homeOri]) };
      }
      const e = EDGE_SLOTS[i];
      const with_ = c >= 0 && near(s, i, c);
      let r: Mat3 = G[s[E0 + i]];
      if (kind === 'cog') r = mat3Mul(r, axisAngleMat3(e.dir, ((s[T0 + i] + (with_ ? RUN * go : 0)) * 2 * Math.PI) / EDGE_TEETH));
      if (with_) r = mat3Mul(axisAngleMat3(AXES[c], -THIRD * go), r);
      return { m: mat3Mul(r, G[e.homeOri]) };
    },
    isSolved: (s) => s.every((x) => x === 0),
    status(s) {
      const askew = s.slice(T0).filter((k) => k % 4).length;
      const posts = s.slice(0, 8).filter((k) => k % 3).length;
      return askew || posts ? `${askew} edges and ${posts} corners stand askew` : 'Every gear lies flush';
    },
    format: (m) => `${m.name}${Math.abs(m.n) === 1 ? '' : Math.abs(m.n)}${way(m.n)}`,
    effort: (m) => Math.abs(m.n),
    read(word, count) {
      const c = word.length === 3 ? corner(word) : -1;
      return c < 0 ? null : { name: NAMES[c], n: short(count, 72) };
    },
    touch(_, __, p) {
      const q = normalize(p);
      let best = 0;
      AXES.forEach((a, i) => {
        if (dot(a, q) > dot(AXES[best], q)) best = i;
      });
      return { name: NAMES[best], n: 1 };
    },
    scramble(rnd) {
      const out: Move[] = [];
      let last = -1;
      while (out.length < 30) {
        const c = Math.floor(rnd() * 8);
        if (c === last) continue;
        last = c;
        out.push({ name: NAMES[c], n: rnd() < 0.5 ? 1 : -1 });
      }
      return out;
    },
    scrambleTag: '30 random turns',
  };
}
