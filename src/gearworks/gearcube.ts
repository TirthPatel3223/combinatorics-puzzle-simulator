/**
 * The Gear Cube: a 3x3x3 whose middle layers are driven. Half a turn of a face takes the middle layer next to it a quarter turn along, and the
 * edges of that layer roll on the corners of both sides, `teeth` of their six teeth in that quarter turn.
 *
 * State: the rotation of every corner, edge and centre (an index into CUBE_GROUP), then the teeth each edge gear has run (0 to 5,
 * counterclockwise seen from outside).
 */
import { CENTRE_SLOTS, CORNER_SLOTS, CUBE_GROUP, EDGE_SLOTS, FACES, FACE_NORMAL, FACE_QUARTER_ROT, FACE_AXIS, type Face } from '../gear3/geometry';
import { type Mat3, type Vec3, IDENTITY3, axisAngleMat3, dot, mat3Equal, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { type Body, type Machine, type Move, type State, type TurnGroup, mod, short, way } from './machine';

export interface GearCubeSpec {
  /** Teeth in a quarter turn of the middle layer; 0: the edges are plain cubies. */
  readonly teeth: number;
  /** Top and bottom turn freely by 90° past a middle layer without gears. */
  readonly plainMiddle?: boolean;
  /** How the mechanism stands in the cube. */
  readonly core?: Mat3;
  /** The way a centre points matters. */
  readonly pointedCentres?: boolean;
  /** Bodies under the edge gears that do not spin with them. */
  readonly brackets?: boolean;
}

export type Kind = 'corner' | 'edge' | 'centre';
export interface Piece {
  readonly kind: Kind;
  readonly name: string;
  /** Place on the solved puzzle, in the frame of the mechanism. */
  readonly home: Vec3;
  /** Index into CUBE_GROUP: takes the piece of this kind at UFR, UF or F there. */
  readonly from: number;
  /** Number of its gear, or -1. */
  readonly gear: number;
}
export const PIECES: readonly Piece[] = [
  ...CORNER_SLOTS.map((c): Piece => ({ kind: 'corner', name: c.name, home: c.pos, from: c.homeOri, gear: -1 })),
  ...EDGE_SLOTS.map((e, i): Piece => ({ kind: 'edge', name: e.name, home: e.pos, from: e.homeOri, gear: i })),
  ...CENTRE_SLOTS.map((c): Piece => ({ kind: 'centre', name: c.face, home: c.normal, from: c.homeOri, gear: -1 })),
];
const N = PIECES.length;
const G = CUBE_GROUP.elements;
const ON: readonly Vec3[] = PIECES.map((p) => p.home);

export function gearCube(spec: GearCubeSpec): Machine {
  const core = spec.core ?? IDENTITY3;
  const back = mat3Transpose(core);
  const free = (f: Face): boolean => !!spec.plainMiddle && FACE_AXIS[f] === 'Y';
  const geared = (i: number): boolean => spec.teeth > 0 && PIECES[i].kind === 'edge' && !(spec.plainMiddle && PIECES[i].home[1] === 0);
  const bodies: Body[] = [];
  const pieceOf: number[] = [];
  const spins: boolean[] = [];
  const add = (piece: number, part: string, spin: boolean) => {
    bodies.push({ id: bodies.length, part });
    pieceOf.push(piece);
    spins.push(spin);
  };
  PIECES.forEach((p, i) => {
    add(i, spec.core ? `${p.kind}:${p.name}` : p.kind === 'edge' && !geared(i) && spec.plainMiddle ? 'middle' : p.kind, geared(i));
    if (geared(i) && spec.brackets) add(i, 'bracket', false);
  });
  const at = (s: State, i: number): Vec3 => mat3Vec(G[s[i]], ON[i]);
  const layer = (s: State, i: number, f: Face): number => Math.sign(Math.round(dot(at(s, i), FACE_NORMAL[f])));

  const turn = (f: Face, quarters: number): Mat3 => axisAngleMat3(FACE_NORMAL[f], (-quarters * Math.PI) / 2);
  /** Displacement of a body from its solved place, in the frame of the mechanism. */
  const moved = (s: State, body: number, m: Move | null, t: number): Mat3 => {
    const i = pieceOf[body];
    const { home } = PIECES[i];
    let r: Mat3 = G[s[i]];
    let teeth = spins[body] ? s[N + PIECES[i].gear] : 0;
    let lead: Mat3 | null = null;
    if (m && t) {
      const f = m.name as Face;
      const l = layer(s, i, f);
      if (l === 1) lead = turn(f, m.n * t * (free(f) ? 1 : 2));
      else if (l === 0 && !free(f)) {
        lead = turn(f, m.n * t);
        if (spins[body]) teeth += spec.teeth * m.n * t;
      }
    }
    if (teeth) {
      // about the edge's own axis, on the solved puzzle
      r = mat3Mul(r, axisAngleMat3(normalize(home), (teeth * Math.PI) / 3));
    }

    return lead ? mat3Mul(lead, r) : r;
  };
  /** The part's drawing on the solved puzzle: drawn at UFR, UF or F, or in place when every piece has its own shape. */
  const HOME: readonly Mat3[] = bodies.map((b) => (spec.core ? IDENTITY3 : b.part === 'middle' ? middleHome(PIECES[pieceOf[b.id]].home) : G[PIECES[pieceOf[b.id]].from]));

  const place = (s: State, body: number, m: Move | null = null, t = 0) => {
    const d = moved(s, body, m, t);
    return { m: spec.core ? mat3Mul(mat3Mul(core, d), back) : mat3Mul(d, HOME[body]) };
  };
  const name = (f: Face, n: number): string => {
    const q = Math.abs(n) * (free(f) ? 1 : 2);
    return `${f}${q === 1 ? '' : q}${way(n)}`;
  };
  const row = (fs: readonly Face[], n: number): Move[] => fs.map((f) => ({ name: f, n }));
  const all: readonly Face[] = ['U', 'D', 'L', 'R', 'F', 'B'];
  const sides: readonly Face[] = ['L', 'R', 'F', 'B'];
  const groups: TurnGroup[] = spec.plainMiddle
    ? [
        { label: 'Top and bottom', tag: '90°', rows: [row(['U', 'D'], 1), row(['U', 'D'], -1)] },
        { label: 'Sides, with the middle', tag: '180°', rows: [row(sides, 1), row(sides, -1)] },
      ]
    : [{ label: 'Clockwise', tag: '180°', rows: [row(all, 1)] }, { label: 'Anticlockwise', tag: '180°', rows: [row(all, -1)] }];
  /** A corner of the turned puzzle says how the whole thing is held. */
  const upright = (s: State): Mat3 => G[CUBE_GROUP.inv[s[0]]];

  return {
    bodies,
    groups,
    labels: all.map((f) => ({ name: f, at: mat3Vec(core, FACE_NORMAL[f]) })),
    solved: () => [...PIECES.map(() => 0), ...EDGE_SLOTS.map(() => 0)],
    blocked: () => null,
    apply(s, m) {
      const f = m.name as Face;
      const q = FACE_QUARTER_ROT[f];
      const one = m.n > 0 ? q.cw : q.ccw;
      for (let k = 0; k < Math.abs(m.n); k++) {
        const l = PIECES.map((_, i) => layer(s, i, f));
        l.forEach((side, i) => {
          if (side === 1) s[i] = CUBE_GROUP.mul(free(f) ? one : q.half, s[i]);
          else if (side === 0 && !free(f)) {
            s[i] = CUBE_GROUP.mul(one, s[i]);
            if (geared(i)) s[N + PIECES[i].gear] = mod(s[N + PIECES[i].gear] + spec.teeth * Math.sign(m.n), 6);
          }
        });
      }
    },
    place,
    isSolved(s) {
      const whole = upright(s);
      return bodies.every((b) => {
        if (b.part === 'bracket') return true;
        const d = mat3Mul(whole, moved(s, b.id, null, 0));
        const p = PIECES[pieceOf[b.id]];
        return p.kind === 'centre' && !spec.pointedCentres ? dot(mat3Vec(d, p.home), p.home) > 0.99 : mat3Equal(d, IDENTITY3, 1e-6);
      });
    },
    status(s) {
      const tilted = s.slice(N).filter((k) => k % 3).length;
      if (!spec.teeth) return 'Every piece lies flush';
      return tilted ? `${tilted} of ${spec.plainMiddle ? 8 : 12} gears stand out` : 'Every gear lies flush';
    },
    format: (m) => name(m.name as Face, m.n),
    effort: (m) => Math.abs(m.n) * (free(m.name as Face) ? 0.6 : 1),
    read(word, count) {
      if (!(FACES as readonly string[]).includes(word)) return null;
      const f = word as Face;
      if (free(f)) return { name: f, n: short(count, 4) };
      if (count % 2) return `${f} turns by half turns only: write ${f}2 or ${f}2'.`;
      return { name: f, n: short(count / 2, 12) };
    },
    touch(_, __, p) {
      const q = mat3Vec(back, p);
      const f = FACES.reduce((a, b) => (dot(FACE_NORMAL[b], q) > dot(FACE_NORMAL[a], q) + 1e-9 ? b : a));
      return { name: f, n: 1 };
    },
    scramble(rnd) {
      const out: Move[] = [];
      let last: Face | null = null;
      const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
      while (out.length < (spec.plainMiddle ? 28 : 20)) {
        // Opposite faces drive the same middle layer: one after the other they are one turn and a turn of the whole cube.
        const f = pick(FACES.filter((x) => last === null || (free(x) ? x !== last : FACE_AXIS[x] !== FACE_AXIS[last])));
        out.push({ name: f, n: free(f) ? pick([1, -1, 2]) : pick([1, -1, 2, -2, 3]) });
        last = f;
      }
      return out;
    },
    scrambleTag: spec.plainMiddle ? '28 random turns' : '20 random turns',
  };
}
/** The plain edges of the middle layer are drawn at FR. */
function middleHome(at: Vec3): Mat3 {
  return axisAngleMat3([0, 1, 0], Math.atan2(at[0], at[2]) - Math.PI / 4);
}
