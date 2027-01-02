/**
 * The 148 puzzles of src/gridmods, one adapter each: an N x N x M mechanism (three axes at right angles, each with its
 * cuts) inside a body that need not be a cube. Fisher, windmill, axis, mirror and ghost cubes, Mastermorphixes, houses,
 * prisms, 3x5x7 mods, duo cubes and the rest.
 *
 * Played with the app's own engine and nothing else: a state is gridmods/state.ts `State` (one interned rotation about
 * the mechanism's centre for every piece), a turn is one step of a grip of the puzzle's spec (`State.apply`), and a turn
 * is blocked exactly when the engine says so (a piece lies across a cut of the grip). No rule is repeated here.
 *
 * Tokens: every grip of the spec that is not a line-up grip, one step each way (`U`, `U'`); a grip of 180 degrees is one
 * token that undoes itself. Turns of several layers (`2Rw`) and of half layers (`1F`) are grips of their own in the app and
 * are listed. Names are those of the engine's notation (`formatTurn`).
 *
 * Line-up grips (`Grip.odd`, the small letters): on a ghost or wall puzzle the solved shape is a position in mid-turn. The
 * app has one grip for each layer that stands askew, which turns it by the odd angle that lines it up; its scrambles
 * always begin with these turns (`spec.lead`) and never use them again. Such a grip may be turned any number of times, so
 * with it the puzzle has no end of states, all but one family of them of no use. So for a puzzle that has such grips the
 * home state here is the engine's solved state after its whole lead, and the line-up grips are no tokens: what is exported
 * is the puzzle as it is scrambled and solved, and the solved shape is reached from home by undoing the lead (given in
 * the notes of the export). A puzzle whose lead is made of plain quarter turns only keeps the engine's solved state.
 *
 * Stickers: one for every coloured face of its body that a piece shows (`Piece.faces`; what the engine's own solved test
 * looks at), key `${piece}:${face}`. A sticker of several colours (a banded supercube sticker) is one sticker for each
 * colour. Colours are the spec's, two of the same paint being one colour. The frame of a sticker is computed once, in the
 * piece's home pose, and turned with the piece's interned rotation matrix, so a place always gives the same numbers:
 *   - on a flat face: the area centroid of the face's polygon on the engine's own solid (`Piece.solid`, exact), and the
 *     plane's normal;
 *   - on a curved face (dome, ball, cylinder, round edge, wave, twisted strip, outline, roof): the engine's solid is cut
 *     out of planes that touch the surface in directions with no symmetry, so two pieces of the same form would get
 *     centroids that differ in the third decimal. Instead the real surface (`surface.ts` gap and normalAt) is sampled
 *     where a family of lines crosses it: the lines run along the three axes of the mechanism through a square grid,
 *     a family that every turn of the mechanism maps onto itself. The mean of the crossing points and of their normals is
 *     the frame: the same for pieces of the same form, in every place, to the last bits of a float.
 * A sticker needs a tangent only if its piece can turn in place: every sticker of the piece lies on one line through the
 * centre, square to that line. Then the turns of the mechanism about that line are tried on the sticker (and on what the
 * engine blocks with, `Piece.reach`, where that is exact): if one of them changes it, the sticker gets a tangent, a
 * direction taken from the sticker's own moments, free of the turns that do not change it. A square or a regular sticker
 * so gets none, the 1x3 bar in the middle of a 5x5 burr's side gets one that two of its four turns share.
 */
import { areaOf } from '../../../../src/gridmods/convex';
import { BARE, GRID_MODS, type GridModId } from '../../../../src/gridmods/ids';
import { Model, type Piece, partsOf, wallsOf } from '../../../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../../../src/gridmods/notation';
import type { Spec } from '../../../../src/gridmods/spec';
import { specOf } from '../../../../src/gridmods/specs';
import { State, type Turn, stepsOf } from '../../../../src/gridmods/state';
import { type Surf, gap, normalAt } from '../../../../src/gridmods/surface';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Transpose, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** The puzzles of this engine in the library's order (export id = library id). */
export const GRIDMOD_IDS = [
  'yj-diamond-cube', 'ghost-hand-phoenix-3x3', 'qiyi-sail-3x3', 'qiyi-sail-4x4', 'qiyi-sail-5x5', 'qiyi-sail-7x7',
  'qiyi-2x2-mirror-cube', 'z-3x3-mirror-blocks', 'mfjs-asymmetric-cube', 'yj-inequilateral-3x3', 'calvins-irregular-cube',
  'calvins-horror-mirror-3x3x3-cube', 'lee-3x3x2-split-mirror-cube', 'lee-mirror-4x4x4-cube', 'lee-super-mirror-4x4',
  'xu-ai-bandaged-mirror-4x4', 'lee-mirror-5x5x5-magnetic-cube', 'lee-mirror-7x7-cube', 'manqube-3x5x7-mirror-cube',
  'manqube-4x4-burr-mirror', 'manqube-5x5-burr-mirror', 'manqube-4x4-penrose-mirror', 'manqube-4x4-curvy-mirror',
  'manqube-3x5x7-curvy-mirror-cube', 'ziina-mirror-illusion-3x3', 'bump-meson-cube-6x6-xu-mod',
  'fangshi-limcube-2x2-ghost-cube-v1', 'fangshi-limcube-2x2-ghost-cube-v2', 'limcube-2x2-ghost-cube', 'lee-ghost-fisher-2x2',
  'lee-ghost-windmill-2x2', 'calvins-ghost-heart-2x2', 'lee-ghost-cube-3x3x2', 'ninja-ghost-cube', 'aj-duo-ghost-cube',
  'lee-ghost-cube-4x4', 'lee-ghost-cube-5x5', 'lee-ghost-cube-6x6', 'lee-ghost-cube-7x7', 'mefferts-ghost-hedgehog',
  'manqube-3x3-hexagonal-ghost', 'manqube-3x3-hexagonal-bipyramid-ghost', 'manqube-4x4-hexagonal-bipyramid-ghost',
  'manqube-3x3-octahedron-ghost', 'manqube-4x4-octahedron-ghost', 'manqube-4x4-dodecahedron-ghost', 'manqube-4x4-icosahedron-ghost',
  'lee-2x2-fisher-cube-1', 'lee-dual-fisher-2x2', 'yj-fisher-cube', 'calvins-lite-super-fisher-cube-v1',
  'calvins-lite-super-fisher-cube-v2', 'super-fisher-3x3-cube', 'calvins-4x4-fisher-cube', 'chester-4x4-halfish-cube',
  'chester-4x4-halfish-cube-ii', 'lee-dual-fisher-5x5', 'lee-dual-fisher-6x6', 'calvins-3x3x5-fisher-barrel-cuboid',
  'calvins-3x3x5-fisher-rocket-v1', 'calvins-3x3x5-fisher-star-cuboid', 'calvins-4x4x5-fisher-cuboid-center-shifted',
  'crazybad-4x4x6-fisher-cuboid', 'lee-5x5x5-fisher-cuboid-tiled', 'lee-6x6-fisher-cuboid', 'manqube-3x5x7-fisher-cube',
  'sidgman-2x4x6-fisher-cuboid', 'sidgman-2x4x6-fisher-brick-wall-cube', 'sidgman-2x4x6-fisher-spiral-cube',
  'lee-2x2-windmill-cube', 'yj-windmill-cube', 'lefun-4x4-windmill-cube', 'chester-4x4-windmill-ultimate-cube',
  'calvins-4x4-windmill-cube-extreme', 'calvins-fisher-wall-cube-i', 'calvins-fisher-wall-cube-ii', 'calvins-fisher-wall-cube-iii',
  'calvins-windmill-wall-cube-i', 'calvins-windmill-wall-cube-ii', 'calvins-windmill-wall-cube-iii', 'lee-2x2-axis-cube-1',
  'z-axis-cube', 'cubestyle-4x4-axis-cube', 'lee-axis-cube-5x5', 'lee-axis-cube-6x6', 'manqube-3x5x7-axis-cube',
  'wu-duo-axis-cube-ii', 'wu-duo-trapezoid-edge-cube', 'wu-duo-slice-cube', 'wu-duo-hexagonal-cylinder',
  'diansheng-galaxy-squished-3x3', 'diansheng-galaxy-squished-4x4', 'diansheng-blade-cube', 'lanlan-ddr-pillowed-3x3-rhombohedron',
  'diansheng-spiral-3x3', 'z-penrose-3x3', 'yj-mastermorphix', 'aj-pyramid', 'aj-domino-pyramid', 'lefun-megamorphix',
  'shengshou-gigamorphix', 'shengshou-6x6-mastermorphix', 'shengshou-7x7-mastermorphix', 'shengshou-8x8-mastermorphix',
  'shengshou-9x9-mastermorphix', 'shengshou-10x10-mastermorphix', 'aj-tower-triangle-prism', 'aj-triangle-domino',
  'aj-triangular-prism', 'aj-master-triangular-prism', 'fanxin-hexagonal-prism', 'diansheng-shield-cube',
  'diansheng-3x3-hexagonal-dipyramid', 'diansheng-3x3-4-corner-hexagonal-dipyramid', 'diansheng-4x4-hexagonal-dipyramid',
  'aj-master-hexagonal-prism', 'aj-master-hexagonal-prism-iii', 'maru-octagonal-prism', 'yj-star-cube',
  'calvins-lite-super-star-cube', 'zoneden-octic', 'lanlan-3x3-diamond', 'lanlan-rhombic-dodecahedron', 'z-barrel-cube',
  'z-3x3-cylinder', 'lefun-3x3x2-pie', 'diansheng-ufo-cube', 'hunter-pillowed-2x4x6-cuboid', 'z-wave-3x3',
  'fangcun-house-cube-i', 'fangcun-house-cube-ii', 'fangcun-house-cube-iii', 'calvins-inverted-house-cube',
  'calvins-monster-house-cube', 'calvins-4x4-glassy-house-cube-i', 'calvins-4x4-inverted-glassy-house-cube-i',
  'calvins-4x4-inverted-glassy-house-cube-v3', 'calvins-4x4-inverted-glassy-house-cube-v4', 'calvins-sydney-opera-house-3x3-v1',
  'calvins-sydney-opera-house-3x3-v2', 'calvins-sydney-opera-house-4x4-i', 'chester-4x4-megamorphix-in-cube',
  'tony-ufo-cube-5x5', 'tony-pineapple-cube', 'mfjs-geo-cube-a', 'mfjs-geo-cube-b', 'mfjs-geo-cube-c', 'fanxin-3x3-octahedron',
] as const satisfies readonly GridModId[];

// ------------------------------------------------------------------------------------------------------ geometry

/** One sticker in its piece's home pose. */
export interface Patch {
  readonly piece: number;
  /** Index into the faces of the piece's body. */
  readonly face: number;
  readonly colour: number;
  centre: Vec3;
  normal: Vec3;
  readonly flat: boolean;
  /** Flat: the corners of its polygons. Curved: the points where the lines cross it. */
  readonly pts: readonly Vec3[];
  /** Flat only: the polygons themselves. */
  readonly polys: readonly (readonly Vec3[])[];
  /** Curved only: how the frame was found ('lines/<level>' or 'spots', the engine's own points, if no line met it). */
  readonly how: string;
  /** In the home pose: the directions that a turn in place cannot tell apart; empty if no tangent is needed. */
  tangents: Vec3[];
}

/** What the in-place test found for a piece whose stickers all lie on one line through the centre. */
export interface InPlace {
  readonly piece: number;
  /** Turns of the mechanism about that line (with the identity), and how many of them leave the piece as it is. */
  readonly about: number;
  readonly same: number;
  /** Whether what the engine blocks with was looked at too. */
  readonly reach: boolean;
  /** What the tangent was taken from. */
  readonly from: string;
}

/** A sticker whose middle and normal lie this near a line through the centre is taken to lie on it. */
const AXIS_TOL = 1e-3;
/**
 * Two outlines that differ by no more than this are one: the engine lets a piece reach 2e-3 over a cut and still pass
 * (state.ts EPS), so what is smaller than that is not a difference of shape to it, nor to the eye.
 */
const SAME_TOL = 3e-3;
const TWO_PI = 2 * Math.PI;

/** Two vectors no mechanism is laid along: the canonical one of several equal tangents is the one that looks most along the first. */
const GENERIC: readonly Vec3[] = [normalize([0.3623, 0.7701, 0.5252]), normalize([-0.6141, 0.2233, 0.7569])];

function centroidOf(polys: readonly (readonly Vec3[])[]): Vec3 {
  let area = 0;
  let acc: Vec3 = [0, 0, 0];
  for (const pts of polys) {
    for (let t = 1; t + 1 < pts.length; t++) {
      const a = length(cross(sub(pts[t], pts[0]), sub(pts[t + 1], pts[0]))) / 2;
      area += a;
      acc = add(acc, scale(add(add(pts[0], pts[t]), pts[t + 1]), a / 3));
    }
  }
  return scale(acc, 1 / area);
}

const meanOf = (pts: readonly Vec3[]): Vec3 => scale(pts.reduce((s: Vec3, p) => add(s, p), [0, 0, 0]), 1 / pts.length);

/** The 24 turns of a mechanism with these axes. */
function turnsOf(axes: readonly [Vec3, Vec3, Vec3]): Mat3[] {
  const out: Mat3[] = [];
  const perms = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]];
  perms.forEach((p, i) => {
    const even = i < 3 ? 1 : -1;
    for (const sx of [1, -1]) {
      for (const sy of [1, -1]) {
        for (const sz of [1, -1]) {
          if (sx * sy * sz !== even) continue;
          const s = [sx, sy, sz];
          const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
          // axes[k] goes to s[k] * axes[p[k]]
          for (let k = 0; k < 3; k++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[3 * r + c] += s[k] * axes[p[k]][r] * axes[k][c];
          out.push(m as unknown as Mat3);
        }
      }
    }
  });
  return out;
}

interface Hit {
  readonly p: Vec3;
  readonly n: Vec3;
}

/**
 * Where the lines of a grid of width h, run along the three axes of the mechanism, cross the curved faces of a piece.
 * Everything is worked out in the piece's home pose; `ref` is the piece's rotation in the pose where all layers are lined up,
 * in which its walls lie along the grid. `box`: in the mechanism's coordinates of that pose, what the lines must cover.
 */
function crossings(spec: Spec, piece: Piece, ref: Mat3, h: number, far: number, box: readonly [Vec3, Vec3], wanted: ReadonlySet<number>): Map<number, Hit[]> {
  const body = spec.bodies[piece.block.body];
  const surfs: Surf[] = [];
  for (const f of body.faces) if (!surfs.includes(f.s)) surfs.push(f.s);
  const within = body.within ?? [];
  const walls = wallsOf(spec, piece.block);
  const back = mat3Transpose(ref);
  const out = new Map<number, Hit[]>();
  const SAMPLES = 64;

  let best = -1;
  const height = (p: Vec3): number => {
    let g = -Infinity;
    best = -1;
    for (let i = 0; i < surfs.length; i++) {
      const v = gap(surfs[i], p);
      if (v > g) [g, best] = [v, i];
    }
    for (const w of within) {
      const v = dot(w.n, p) - w.d;
      if (v > g) [g, best] = [v, -1];
    }
    return g;
  };

  for (let k = 0; k < 3; k++) {
    const i = (k + 1) % 3;
    const j = (k + 2) % 3;
    const e = mat3Vec(back, spec.axes[k]);
    const from = (v: number) => Math.ceil(v / h - 0.5);
    const to = (v: number) => Math.floor(v / h - 0.5);
    for (let a = from(box[0][i]); a <= to(box[1][i]); a++) {
      for (let b = from(box[0][j]); b <= to(box[1][j]); b++) {
        const o = mat3Vec(back, add(scale(spec.axes[i], (a + 0.5) * h), scale(spec.axes[j], (b + 0.5) * h)));
        let [t0, t1] = [-far, far];
        let outside = false;
        for (const w of walls) {
          const slope = dot(w.n, e);
          const at = dot(w.n, o) - w.d;
          if (Math.abs(slope) < 1e-7) {
            if (at > 0) outside = true;
          } else if (slope > 0) t1 = Math.min(t1, -at / slope);
          else t0 = Math.max(t0, -at / slope);
        }
        if (outside || t0 >= t1) continue;
        const point = (t: number): Vec3 => add(o, scale(e, t));
        let ta = t0;
        let ina = height(point(ta)) <= 0;
        for (let s = 0; s <= SAMPLES; s++) {
          const tb = s === SAMPLES ? t1 : t0 + ((s + 0.5) * (t1 - t0)) / SAMPLES;
          const inb = height(point(tb)) <= 0;
          if (inb !== ina) {
            let [lo, hi] = ina ? [ta, tb] : [tb, ta]; // lo inside, hi outside
            for (let it = 0; it < 60; it++) {
              const mid = (lo + hi) / 2;
              if (height(point(mid)) <= 0) lo = mid;
              else hi = mid;
            }
            const p = point((lo + hi) / 2);
            height(point(hi));
            if (best >= 0) {
              const s1 = surfs[best];
              if (s1.kind !== 'plane') {
                const face = body.faces.findIndex((f) => f.s === s1 && (f.only ?? []).every((x) => gap(x, p) <= 1e-9));
                if (face >= 0 && wanted.has(face)) {
                  const list = out.get(face) ?? [];
                  list.push({ p, n: normalAt(s1, p) });
                  out.set(face, list);
                }
              }
            }
          }
          ta = tb;
          ina = inb;
        }
      }
    }
  }
  return out;
}

/** Integrals over polygons of (x + iy)^2 and of r^2 (x + iy), in a frame of two directions, about a point. */
function momentsOf(polys: readonly (readonly Vec3[])[], at: Vec3, e1: Vec3, e2: Vec3): { second: [number, number]; third: [number, number] } {
  const second: [number, number] = [0, 0];
  const third: [number, number] = [0, 0];
  // A rule for triangles that is exact for polynomials of degree 3.
  const rule: readonly (readonly [number, number, number, number])[] = [
    [1 / 3, 1 / 3, 1 / 3, -27 / 48], [0.6, 0.2, 0.2, 25 / 48], [0.2, 0.6, 0.2, 25 / 48], [0.2, 0.2, 0.6, 25 / 48],
  ];
  for (const pts of polys) {
    const flat = pts.map((p): [number, number] => [dot(sub(p, at), e1), dot(sub(p, at), e2)]);
    for (let t = 1; t + 1 < flat.length; t++) {
      const [a, b, c] = [flat[0], flat[t], flat[t + 1]];
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      for (const [u, v, w, weight] of rule) {
        const x = u * a[0] + v * b[0] + w * c[0];
        const y = u * a[1] + v * b[1] + w * c[1];
        second[0] += area * weight * (x * x - y * y);
        second[1] += area * weight * 2 * x * y;
        third[0] += area * weight * (x * x + y * y) * x;
        third[1] += area * weight * (x * x + y * y) * y;
      }
    }
  }
  return { second, third };
}

/** The same two sums over points. */
function pointMoments(pts: readonly Vec3[], at: Vec3, e1: Vec3, e2: Vec3): { first: [number, number]; second: [number, number]; third: [number, number] } {
  const first: [number, number] = [0, 0];
  const second: [number, number] = [0, 0];
  const third: [number, number] = [0, 0];
  for (const p of pts) {
    const x = dot(sub(p, at), e1);
    const y = dot(sub(p, at), e2);
    first[0] += x;
    first[1] += y;
    second[0] += x * x - y * y;
    second[1] += 2 * x * y;
    third[0] += (x * x + y * y) * x;
    third[1] += (x * x + y * y) * y;
  }
  return { first, second, third };
}

const distinct = (pts: readonly Vec3[], tol = 1e-6): Vec3[] => {
  const out: Vec3[] = [];
  for (const p of pts) if (!out.some((q) => length(sub(p, q)) < tol)) out.push(p);
  return out;
};

/** Whether a turn maps a set of points onto itself. */
const keeps = (m: Mat3, pts: readonly Vec3[], tol: number): boolean => pts.every((p) => {
  const q = mat3Vec(m, p);
  return pts.some((o) => length(sub(o, q)) < tol);
});

// ------------------------------------------------------------------------------------------------------ one puzzle

export interface Kit {
  readonly spec: Spec;
  readonly model: Model;
  /** The engine's solved state, after its lead if that has line-up grips. */
  readonly home: State;
  /** The lead that was played to get there (empty if none was). */
  readonly led: readonly string[];
  readonly tokens: readonly string[];
  readonly inverse: Readonly<Record<string, string>>;
  readonly turns: ReadonlyMap<string, Turn>;
  readonly colours: readonly string[];
  /** The stickers of every piece. */
  readonly patches: readonly (readonly Patch[])[];
  readonly inPlace: readonly InPlace[];
  /** What the app's panel says: stickers that are drawn (0 on a painted puzzle). */
  readonly appStickers: number;
  readonly notes: readonly string[];
  frames(state: State): StickerFrame[];
}

function build(id: GridModId): Kit {
  const spec = specOf(id);
  const model = new Model(spec);
  const { grips } = spec;

  // -- tokens: one step of every plain grip, each way
  const tokens: string[] = [];
  const inverse: Record<string, string> = {};
  const turns = new Map<string, Turn>();
  grips.forEach((g, grip) => {
    if (g.odd) return;
    const fwd = formatTurn(model, { grip, steps: 1 });
    if (stepsOf(g) === 2) {
      turns.set(fwd, { grip, steps: 1 });
      tokens.push(fwd);
      inverse[fwd] = fwd;
      return;
    }
    const rev = formatTurn(model, { grip, steps: -1 });
    turns.set(fwd, { grip, steps: 1 });
    turns.set(rev, { grip, steps: -1 });
    tokens.push(fwd, rev);
    inverse[fwd] = rev;
    inverse[rev] = fwd;
  });
  if (new Set(tokens).size !== tokens.length) throw new Error(`${id}: two grips share a name`);

  // -- home: the solved state, lined up if the puzzle has line-up grips
  const home = State.solved(model);
  const led: string[] = [];
  if (grips.some((g) => g.odd)) {
    for (const name of spec.lead) {
      for (const t of parseTurns(model, name)) if (!home.apply(t)) throw new Error(`${id}: the lead turn ${name} is blocked`);
      led.push(name);
    }
  }

  // -- colours: the spec's, one index for each different paint
  const colours: string[] = [];
  const colourOf = spec.colors.map((c) => {
    const k = c.toLowerCase();
    if (!colours.includes(k)) colours.push(k);
    return colours.indexOf(k);
  });

  // -- stickers in the home pose
  const far = model.pieces.reduce((m, p) => Math.max(m, ...p.hull.map((q) => length(q))), 0) + 0.1;
  const inner = spec.cuts.flatMap((c) => c.slice(1).map((v, i) => v - c[i])).filter((v) => v > 1e-9);
  const open = spec.cuts.flatMap((c) => (c.length ? [far - Math.abs(c[0]), far - Math.abs(c[c.length - 1])] : [2 * far]));
  const h0 = Math.min(0.0917, Math.min(...inner, ...open) / TWO_PI);
  const coords = (p: Vec3): Vec3 => [dot(spec.axes[0], p), dot(spec.axes[1], p), dot(spec.axes[2], p)];
  const boxOf = (pts: readonly Vec3[], margin: number): [Vec3, Vec3] => {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of pts) coords(p).forEach((v, k) => {
      lo[k] = Math.min(lo[k], v - margin);
      hi[k] = Math.max(hi[k], v + margin);
    });
    return [lo as unknown as Vec3, hi as unknown as Vec3];
  };
  let fallbacks = 0;
  const patches = model.pieces.map((piece, index): Patch[] => {
    const body = spec.bodies[piece.block.body];
    const ref = home.matrix(index);
    const polys = new Map<number, Vec3[][]>();
    for (const facet of piece.solid) {
      for (const { face, pts } of partsOf(spec, piece.block.body, facet)) {
        if (areaOf(pts) < 1e-12) continue;
        const list = polys.get(face) ?? [];
        list.push(pts);
        polys.set(face, list);
      }
    }
    const curved = piece.faces.filter((f) => body.faces[f].s.kind !== 'plane');
    const found = new Map<number, { hits: Hit[]; how: string }>();
    if (curved.length) {
      let left = new Set(curved);
      for (let level = 0; level < 4 && left.size; level++) {
        const h = h0 / 4 ** level;
        // The first grid covers the piece; a finer one only what is still without points, found by the engine's own facets and spots.
        const near = level === 0
          ? piece.hull
          : [...left].flatMap((f) => [...(polys.get(f) ?? []).flat(), ...piece.spots.filter((s) => s.face === f).map((s) => s.p)]);
        const box = boxOf(near.map((p) => mat3Vec(ref, p)), level === 0 ? 0.03 : 0.08);
        const hits = crossings(spec, piece, ref, h, far, box, left);
        const next = new Set<number>();
        for (const f of left) {
          const list = hits.get(f) ?? [];
          if (list.length >= 6 || (level === 3 && list.length)) found.set(f, { hits: list, how: `lines/${level}` });
          else next.add(f);
        }
        left = next;
      }
      for (const f of left) {
        // No line met it: the engine's own points on it.
        const spots = piece.spots.filter((s) => s.face === f);
        fallbacks++;
        found.set(f, { hits: spots.map((s) => ({ p: s.p, n: normalAt(body.faces[f].s, s.p) })), how: 'spots' });
      }
    }
    return piece.faces.map((face): Patch => {
      const { s, color } = body.faces[face];
      if (s.kind === 'plane') {
        const list = polys.get(face);
        if (!list) throw new Error(`${id}: piece ${index} shows face ${face} but has no facet of it`);
        return { piece: index, face, colour: colourOf[color], centre: centroidOf(list), normal: s.n, flat: true, pts: distinct(list.flat()), polys: list, how: 'polygon', tangents: [] };
      }
      const { hits, how } = found.get(face)!;
      if (!hits.length) throw new Error(`${id}: piece ${index} shows the curved face ${face} but no point of it was found`);
      const centre = meanOf(hits.map((x) => x.p));
      const sum = hits.reduce((a: Vec3, x) => add(a, x.n), [0, 0, 0]);
      const normal = length(sum) > 1e-6 ? normalize(sum) : normalize(centre);
      return { piece: index, face, colour: colourOf[color], centre, normal, flat: false, pts: hits.map((x) => x.p), polys: [], how, tangents: [] };
    });
  });

  // -- pieces that can turn in place
  const group = turnsOf(spec.axes);
  /** The lines through the centre that a turn of the mechanism can be about. */
  const lines: Vec3[] = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (x || y || z) lines.push(normalize(add(add(scale(spec.axes[0], x), scale(spec.axes[1], y)), scale(spec.axes[2], z))));
  }
  const exactReach = (piece: Piece) => !!spec.thin || spec.bodies[piece.block.body].faces.every((f) => f.s.kind === 'plane' || f.s.kind === 'scoop');
  const inPlace: InPlace[] = [];
  model.pieces.forEach((piece, index) => {
    const own = patches[index];
    const ref = home.matrix(index);
    const back = mat3Transpose(ref);
    const c = own.map((p) => mat3Vec(ref, p.centre));
    const n = own.map((p) => mat3Vec(ref, p.normal));
    if (length(c[0]) < 1e-9) return;
    const axis = lines.find((l) => length(cross(c[0], l)) < AXIS_TOL * length(c[0]) && dot(c[0], l) > 0);
    if (!axis) return;
    const onAxis = own.every((_, i) => length(cross(c[i], axis)) < AXIS_TOL * length(c[i]) && length(cross(n[i], axis)) < AXIS_TOL);
    if (!onAxis) return;
    const about = group.filter((m) => length(sub(mat3Vec(m, axis), axis)) < 1e-9);
    if (about.length < 2) return;
    // Exactly on the line, so that a turn in place gives the very same numbers.
    const home1 = mat3Vec(back, axis);
    for (const p of own) {
      p.centre = scale(home1, dot(p.centre, home1));
      p.normal = scale(home1, dot(p.normal, home1) > 0 ? 1 : -1);
    }
    const withReach = exactReach(piece);
    const reach = withReach ? distinct(piece.reach.map((p) => mat3Vec(ref, p))) : [];
    const sets = own.map((p) => p.pts.map((q) => mat3Vec(ref, q)));
    const same = about.filter((m) => sets.every((s) => keeps(m, s, SAME_TOL)) && keeps(m, reach, SAME_TOL));
    if (same.length === about.length) {
      inPlace.push({ piece: index, about: about.length, same: same.length, reach: withReach, from: 'none needed' });
      return;
    }
    if (same.length > 2) throw new Error(`${id}: piece ${index} looks the same after ${same.length} of ${about.length} turns in place`);
    // A direction square to the axis that the turns in `same` cannot tell from its images, from the sticker's own moments.
    const e1 = normalize(cross(Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], axis));
    const e2 = cross(axis, e1);
    const zero: Vec3 = [0, 0, 0];
    const order = same.length;
    const tries: { name: string; z: [number, number] }[] = [];
    const flat = own.filter((p) => p.flat).flatMap((p) => p.polys.map((poly) => poly.map((q) => mat3Vec(ref, q))));
    const round = sets.filter((_, i) => !own[i].flat).flat();
    // A curved sticker may differ only in how it bulges: its points weighted by their height along the line.
    const bulge = (power: 1 | 2): [number, number] => {
      const high = round.map((p) => dot(p, axis));
      const mean = high.reduce((a, b) => a + b, 0) / Math.max(1, high.length);
      const z: [number, number] = [0, 0];
      round.forEach((p, i) => {
        const [x, y] = [dot(p, e1), dot(p, e2)];
        z[0] += (high[i] - mean) * (power === 2 ? x * x - y * y : x);
        z[1] += (high[i] - mean) * (power === 2 ? 2 * x * y : y);
      });
      return z;
    };
    if (order === 2) {
      if (flat.length) tries.push({ name: 'sticker second moment', z: momentsOf(flat, zero, e1, e2).second });
      if (round.length) tries.push({ name: 'sticker second moment (points)', z: pointMoments(round, zero, e1, e2).second }, { name: 'sticker bulge, second moment', z: bulge(2) });
      if (reach.length) tries.push({ name: 'reach second moment', z: pointMoments(reach, zero, e1, e2).second });
    } else {
      if (flat.length) tries.push({ name: 'sticker third moment', z: momentsOf(flat, zero, e1, e2).third });
      if (round.length) tries.push({ name: 'sticker third moment (points)', z: pointMoments(round, zero, e1, e2).third }, { name: 'sticker bulge, first moment', z: bulge(1) });
      if (flat.length) tries.push({ name: 'sticker corners', z: pointMoments(sets.flat(), zero, e1, e2).first });
      if (reach.length) tries.push({ name: 'reach first moment', z: pointMoments(reach, zero, e1, e2).first }, { name: 'reach third moment', z: pointMoments(reach, zero, e1, e2).third });
    }
    const hit = tries.find((t) => Math.hypot(t.z[0], t.z[1]) > 1e-7);
    if (!hit) throw new Error(`${id}: piece ${index} turns in place but nothing on it gives a direction`);
    const angle = Math.atan2(hit.z[1], hit.z[0]) / order;
    const list = Array.from({ length: order }, (_, k): Vec3 => {
      const a = angle + (TWO_PI * k) / order;
      return mat3Vec(back, add(scale(e1, Math.cos(a)), scale(e2, Math.sin(a))));
    });
    for (const p of own) p.tangents = list;
    inPlace.push({ piece: index, about: about.length, same: same.length, reach: withReach, from: hit.name });
  });

  // -- frames, kept for every rotation a piece has been seen in
  const seen: Map<number, StickerFrame[]>[] = model.pieces.map(() => new Map());
  const canonical = (list: readonly Vec3[]): Vec3 => {
    if (list.length === 1) return list[0];
    for (const g of GENERIC) {
      const score = list.map((t) => dot(g, t));
      const top = Math.max(...score);
      if (score.filter((v) => top - v < 1e-6).length === 1) return list[score.indexOf(top)];
    }
    throw new Error(`${id}: no canonical tangent`);
  };
  const framesOf = (index: number, at: number, m: Mat3): StickerFrame[] => {
    let hit = seen[index].get(at);
    if (!hit) {
      hit = patches[index].map((p): StickerFrame => {
        const tangent = p.tangents.length ? canonical(p.tangents.map((t) => mat3Vec(m, t))) : undefined;
        return { key: `${index}:${p.face}`, colour: p.colour, centre: mat3Vec(m, p.centre), normal: mat3Vec(m, p.normal), ...(tangent ? { tangent } : {}) };
      });
      seen[index].set(at, hit);
    }
    return hit;
  };

  const shown = patches.reduce((s, p) => s + p.length, 0);
  const app = model.stickerCount && model.stickerCount - (BARE[id] ?? 0);
  const skins = new Set(spec.bodies.map((b) => b.skin ?? spec.look.skin ?? 'stickers'));
  const notes = [
    `mechanism: ${spec.cuts.map((c) => c.length + 1).join('x')} layers, ${model.pieces.length} pieces, ${grips.filter((g) => !g.odd).length} grips (${grips.filter((g) => g.wide).length} of several layers)`,
    `stickers: ${shown} coloured faces of pieces; the app counts ${app ? `${app} stickers` : `none (${[...skins].join(' and ')})`}`,
    led.length
      ? `home is the engine's solved state after its lead ${led.join(' ')} (the layers lined up); the line-up grips ${grips.filter((g) => g.odd).map((g) => `${g.name} (${Math.round(g.degrees * 100) / 100} deg)`).join(', ')} are not tokens; the solved shape is home with the lead undone`
      : spec.lead.length
        ? `home is the engine's solved state; its scrambles begin with ${spec.lead.join(' ')}, plain turns that are tokens`
        : "home is the engine's solved state",
    ...(inPlace.some((x) => x.same < x.about) ? [`tangents on ${inPlace.filter((x) => x.same < x.about).length} pieces that can turn in place and show it`] : []),
    ...(fallbacks ? [`${fallbacks} curved faces that no sampling line met have the mean of the engine's own points as their frame`] : []),
    ...(spec.thin ? ['half layers turn only while no piece of the core lies across their cut: the engine blocks by the box of the mechanism, not by the visible shape'] : []),
  ];

  return {
    spec, model, home, led, tokens, inverse, turns, colours, patches, inPlace, appStickers: app, notes,
    frames(state) {
      const out: StickerFrame[] = [];
      for (let i = 0; i < model.pieces.length; i++) for (const f of framesOf(i, state.turnOf(i), state.matrix(i))) out.push(f);
      return out;
    },
  };
}

const kits = new Map<GridModId, Kit>();
/** Everything about one puzzle, built when first asked for. */
export function kitOf(id: GridModId): Kit {
  let hit = kits.get(id);
  if (!hit) kits.set(id, (hit = build(id)));
  return hit;
}

function gridmodAdapter(id: GridModId): EngineAdapter<State> {
  const entry = GRID_MODS.find((p) => p.id === id);
  return {
    id,
    title: entry?.title ?? id,
    app: 'gridmods',
    get colours() {
      return kitOf(id).colours;
    },
    get tokens() {
      return kitOf(id).tokens;
    },
    get inverse() {
      return kitOf(id).inverse;
    },
    get notes() {
      return kitOf(id).notes;
    },
    solved: () => kitOf(id).home.clone(),
    apply(state, token) {
      const next = state.clone();
      return next.apply(kitOf(id).turns.get(token)!) ? next : null;
    },
    stickers: (state) => kitOf(id).frames(state),
  };
}

export const adapters: EngineAdapter<State>[] = GRIDMOD_IDS.map(gridmodAdapter);
