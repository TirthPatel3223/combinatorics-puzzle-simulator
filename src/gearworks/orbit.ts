/**
 * The Gear Orbit: a 3x3x3 with a disc where two cuts cross, four on every face, each disc cut in quarters by those two cuts. A quarter turn of a face
 * spins its four discs a quarter turn more, the same way, so every disc hands on its quarters. On the City Cube the discs of one face
 * are towers cut in halves only, and a half in the way of a cut blocks the turn.
 *
 * State: the rotation of every corner, edge and centre (index into CUBE_GROUP), then the place of every disc piece as 4 g + j: the disc that the
 * rotation g brings the disc at the upper right of the front face to, and the quarter j of it, counted anticlockwise from the cube's corner.
 */
import { CUBE_GROUP, FACES, FACE_NORMAL, FACE_QUARTER_ROT, type Face } from '../gear3/geometry';
import { type Mat3, type Vec3, axisAngleMat3, dot, mat3Equal, mat3Mul, mat3Vec, normalize, sub } from '../puzzle/vec';
import { PIECES } from './gearcube';
import { type Body, type Machine, type Move, type State, short, way } from './machine';

/**
 * The pattern on the faces was first measured on photos of one face, which made it 3% too large for the cube. Photos of three faces show how far
 * the faces stand from the middle: 1.03 to 1.04 of that pattern, on all four Gear Orbits (tools/gearworks/orbit_layover.py lift, docs/gearworks.md).
 */
export const PATTERN = 1 / 1.03;
/** Distance of the cuts from the middle, which is where the discs stand. */
export const CUT = 0.398 * PATTERN;
export interface OrbitSpec {
  /** The face whose discs are towers in halves. */
  readonly towers?: Face;
  /** Faces whose discs are flat halves, with the axis (0 = x, 1 = y, 2 = z) that the two halves of a disc lie apart on. */
  readonly halves?: Partial<Record<Face, 0 | 1 | 2>>;
}
const G = CUBE_GROUP.elements;
const N = PIECES.length;
const Z: Vec3 = [0, 0, 1];
const quarter = (j: number): Mat3 => axisAngleMat3(Z, (j * Math.PI) / 2);
const same = (a: Vec3, b: Vec3): boolean => dot(sub(a, b), sub(a, b)) < 1e-6;
/** The quarter j of the disc g: where it is on the cube. */
const spot = (g: number, j: number): Vec3 => {
  const q = mat3Vec(quarter(j), [0.1, 0.1, 0]);
  return mat3Vec(G[g], [CUT + q[0], CUT + q[1], 1]);
};
const SPOTS: readonly Vec3[] = Array.from({ length: 96 }, (_, x) => spot(x >> 2, x & 3));
const faceOf = (x: number): Vec3 => mat3Vec(G[x >> 2], Z);
const inLayer = (p: Vec3, f: Face): boolean => dot(p, FACE_NORMAL[f]) > CUT + 1e-9;
/** Where a disc piece goes in a quarter turn: [face][way][place]. */
const NEXT = Object.fromEntries(FACES.map((f) => [f, [1, -1].map((d) => SPOTS.map((p, x) => {
  if (!inLayer(p, f)) return x;
  const turn = G[d > 0 ? FACE_QUARTER_ROT[f].cw : FACE_QUARTER_ROT[f].ccw];
  const own = same(faceOf(x), FACE_NORMAL[f]);
  // the disc's own quarter turn first, then the turn of the face; the piece also has to point the right way
  const [g, j] = [x >> 2, (x & 3) - (own ? d : 0) + 4];
  const to = mat3Vec(turn, spot(g, j % 4));
  return SPOTS.findIndex((q) => same(q, to));
}))])) as unknown as Record<Face, readonly (readonly number[])[]>;

const DISC: Vec3 = [CUT, CUT, 0];
export function orbit(spec: OrbitSpec = {}): Machine {
  const bodies: Body[] = PIECES.map((p, i) => ({ id: i, part: p.kind }));
  const START: number[] = [];
  /** Quarters in a body: 2 for the halves of a tower. */
  const span: number[] = [];
  for (let x = 0; x < 96; x++) {
    const tower = spec.towers && same(faceOf(x), FACE_NORMAL[spec.towers]);
    // The slits of the solved City Cube run along z: a half has two quarters on the same side in x.
    const apart = tower ? 0 : spec.halves?.[FACES.find((f) => same(faceOf(x), FACE_NORMAL[f]))!];
    if (apart !== undefined) {
      const next = SPOTS[4 * (x >> 2) + ((x + 1) & 3)];
      if (Math.abs(SPOTS[x][apart] - next[apart]) > 1e-6) continue;
    }
    bodies.push({ id: bodies.length, part: tower ? 'tower' : apart === undefined ? 'quarter' : 'half' });
    START.push(x);
    span.push(apart === undefined ? 1 : 2);
  }
  const quartersOf = (s: State, k: number): number[] => {
    const x = s[N + k];
    return span[k] === 1 ? [x] : [x, 4 * (x >> 2) + ((x + 1) & 3)];
  };
  const blocked = (s: State, m: Move): string | null => {
    for (let k = 0; k < START.length; k++) {
      if (span[k] === 1) continue;
      const [a, b] = quartersOf(s, k);
      if (inLayer(SPOTS[a], m.name as Face) !== inLayer(SPOTS[b], m.name as Face)) return `${m.name} is blocked: a ${spec.towers ? 'tower stands' : 'half disc lies'} across the cut.`;
    }
    return null;
  };
  const apply = (s: State, m: Move): void => {
    const f = m.name as Face;
    const q = FACE_QUARTER_ROT[f];
    for (let r = 0; r < Math.abs(m.n); r++) {
      for (let i = 0; i < N; i++) if (dot(mat3Vec(G[s[i]], PIECES[i].home), FACE_NORMAL[f]) > 0.5) s[i] = CUBE_GROUP.mul(m.n > 0 ? q.cw : q.ccw, s[i]);
      for (let k = 0; k < START.length; k++) s[N + k] = NEXT[f][m.n > 0 ? 0 : 1][s[N + k]];
    }
  };
  const colour = (s: State, k: number): Vec3 => faceOf(START[k] + 0 * s.length);
  const row = (n: number): Move[] => (['U', 'D', 'L', 'R', 'F', 'B'] as const).map((name) => ({ name, n }));
  return {
    bodies,
    groups: [{ label: 'Clockwise', tag: '90°', rows: [row(1)] }, { label: 'Anticlockwise', tag: '90°', rows: [row(-1)] }],
    labels: (['U', 'D', 'L', 'R', 'F', 'B'] as const).map((f) => ({ name: f, at: FACE_NORMAL[f] })),
    solved: () => [...PIECES.map(() => 0), ...START],
    blocked,
    apply,
    place(s, body, m = null, t = 0) {
      const f = m && t ? (m.name as Face) : null;
      const turn = f && m ? axisAngleMat3(FACE_NORMAL[f], (-m.n * t * Math.PI) / 2) : null;
      if (body < N) {
        const p = PIECES[body];
        const here = G[s[body]];
        const r = mat3Mul(here, G[p.from]);
        return { m: turn && dot(mat3Vec(here, p.home), FACE_NORMAL[f!]) > 0.5 ? mat3Mul(turn, r) : r };
      }
      const x = s[N + body - N];
      const [g, j] = [x >> 2, x & 3];
      const moves = turn !== null && inLayer(SPOTS[x], f!);
      const own = moves && same(faceOf(x), FACE_NORMAL[f!]) ? -m!.n * t : 0;
      const spin = axisAngleMat3(Z, ((j + own) * Math.PI) / 2);
      // about the middle of the disc
      const shift = sub(DISC, mat3Vec(spin, DISC));
      const [r, at] = [mat3Mul(G[g], spin), mat3Vec(G[g], shift)];
      return moves ? { m: mat3Mul(turn!, r), at: mat3Vec(turn!, at) } : { m: r, at };
    },
    isSolved(s) {
      // Every face shows the colour of its centre; the quarters of one colour are alike.
      const to = new Map(PIECES.flatMap((p, i) => (p.kind === 'centre' ? [[mat3Vec(G[s[i]], p.home).map(Math.round).join(), p.home]] : [])));
      const whole = G[s[0]];
      return (
        PIECES.every((p, i) => (p.kind === 'centre' ? same(mat3Vec(G[s[i]], p.home), mat3Vec(whole, p.home)) : mat3Equal(G[s[i]], whole))) &&
        START.every((_, k) => same(to.get(faceOf(s[N + k]).map(Math.round).join())!, colour(s, k)))
      );
    },
    status(s) {
      const stuck = FACES.filter((f) => blocked(s, { name: f, n: 1 }));
      const away = START.filter((x, k) => !same(faceOf(s[N + k]), faceOf(x))).length;
      return stuck.length ? `${stuck.join(', ')} blocked by the ${spec.towers ? 'towers' : 'half discs'}` : `${away} disc pieces on another face`;
    },
    format: (m) => `${m.name}${Math.abs(m.n) === 1 ? '' : Math.abs(m.n)}${way(m.n)}`,
    effort: (m) => 0.4 + 0.4 * Math.abs(m.n),
    read: (word, count) => ((FACES as readonly string[]).includes(word) ? { name: word, n: short(count, 4) } : null),
    touch(_, __, p) {
      const q = normalize(p);
      return { name: FACES.reduce((a, b) => (dot(FACE_NORMAL[b], q) > dot(FACE_NORMAL[a], q) + 1e-9 ? b : a)), n: 1 };
    },
    scramble(rnd) {
      const s = this.solved();
      const out: Move[] = [];
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
      const play = (m: Move) => (apply(s, m), out.push(m));
      const axis = (f: string): number => 'RLUDFB'.indexOf(f) >> 1;
      const free = (at: State): Face[] => FACES.filter((f) => axis(f) > 0 && !blocked(at, { name: f, n: 1 }));
      while (out.length < 25) {
        const last = out.at(-1)?.name ?? '';
        if (!spec.towers) {
          play({ name: pick(FACES.filter((f) => f !== last)), n: pick([1, -1, 2]) });
          continue;
        }
        // The towers never stop R and L, but often the other four. So R and L are played to set those free, never one after the other for long.
        const side = free(s).filter((f) => f !== last);
        if (side.length && (axis(last) === 0 || rnd() < 0.55)) {
          play({ name: pick(side), n: pick([1, -1, 2]) });
          continue;
        }
        const ways = [0, 1, 2, -1].flatMap((r) => [0, 1, 2, -1].map((l) => [{ name: 'R', n: r }, { name: 'L', n: l }].filter((m) => m.n))).filter((ms) => {
          const t = [...s];
          ms.forEach((m) => apply(t, m));
          return ms.length > 0 && free(t).length > 0;
        });
        pick(ways).forEach(play);
      }
      return out;
    },
    scrambleTag: spec.towers ? '25 turns past the towers' : '25 random turns',
  };
}

