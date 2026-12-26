/**
 * DaYan's Bermuda puzzles: a 3x3x3 whose layers are all cut at tan 22.5 degrees, so that lines square to a cube's edges and
 * lines slanted by 45 degrees meet its edges in the same points. A face is cut squarely, slanted (a Fisher face), or half and
 * half round a triangle; faces that are not cut squarely turn by 45 degrees.
 */

import { type Vec3, dot } from '../../puzzle/vec';
import { type Draft, type Family, BLUE, CUBE, CUBE_VIEWS, D, FACES, GREEN, ORANGE, RED, STICKERS, WHITE, X, Y, YELLOW, Z, aim, at, diagonal, grip, neg } from '../kit';
import type { Cut, Face, Spec } from '../spec';
import { plane } from '../surface';

/** Half the width of the middle layers, and the distance of every cut from the centre. */
export const BERMUDA_C = Math.tan(22.5 * D);
const C = BERMUDA_C;
const LONG = Math.SQRT2 * C;

type Name = (typeof FACES)[number]['name'];
/**
 * How a face is cut: `slant` all over; `corner`: a triangle with its long side towards the corner those two faces share, slanted
 * beyond it; `side`: a triangle with its long side along that face, square beyond it.
 */
type Cutting = { readonly slant: true } | { readonly corner: readonly [Name, Name] } | { readonly side: Name };
type Plan = Partial<Record<Name, Cutting>>;

const EPS = 1e-9;
/** The part of a face's layer that is cut on the slant. */
function slanted(n: Vec3, cut: Cutting, p: Vec3): boolean {
  if (dot(p, n) <= C) return false;
  if ('slant' in cut) return true;
  if ('side' in cut) return dot(p, at(cut.side)) < C + EPS;
  return cut.corner.every((f) => dot(p, at(f)) > -C - EPS);
}

function cutsFor(plan: Plan): Cut[] {
  const planned = FACES.flatMap(({ name, n }) => (plan[name] ? [{ n, cut: plan[name]! }] : []));
  // The layer under a face ends short of a neighbour's slanted part, unless a side of that part lies in the same plane.
  const reaches = (n: Vec3, p: Vec3) =>
    !planned.some((o) => {
      if (dot(o.n, n) !== 0) return false;
      const away = C - dot(p, n);
      if (!slanted(o.n, o.cut, [p[0] + away * n[0], p[1] + away * n[1], p[2] + away * n[2]])) return false;
      if ('slant' in o.cut) return true;
      return 'side' in o.cut ? dot(at(o.cut.side), n) < 0.5 : !o.cut.corner.some((f) => dot(at(f), n) < -0.5);
    });
  // Past the layer on the other side a cut parts nothing: there it counts as there, whatever lies between.
  const cuts: Cut[] = FACES.map(({ n }) => ({ s: plane(n, C), where: (p) => reaches(n, p) || (dot(p, n) < -C && reaches(neg(n), p)) }));
  for (const { n, cut } of planned) {
    const inside = (p: Vec3) => slanted(n, cut, p);
    const line = (v: Vec3, where: (p: Vec3) => boolean = inside) => cuts.push({ s: plane(v, C), where });
    if ('slant' in cut) {
      const [u, w] = [X, Y, Z].filter((a) => dot(a, n) === 0);
      for (const i of [1, -1]) for (const j of [1, -1]) line(diagonal(u, i, w, j));
    } else if ('corner' in cut) {
      const [a, b] = cut.corner.map(at);
      // The long side, then the two lines beyond it.
      line(diagonal(a, 1, b, 1));
      const beyond = (p: Vec3) => inside(p) && dot(p, a) + dot(p, b) > LONG;
      line(diagonal(a, 1, b, -1), beyond);
      line(diagonal(a, -1, b, 1), beyond);
    } else {
      const l = at(cut.side);
      const m = [X, Y, Z].find((a) => dot(a, n) === 0 && dot(a, l) === 0)!;
      for (const k of [1, -1]) {
        const leg = diagonal(l, -1, m, k);
        line(leg);
        line(diagonal(l, 1, m, k), (p) => inside(p) && dot(p, leg) > C);
      }
    }
  }
  return cuts;
}

const grips = (plan: Plan) => FACES.map(({ name, label, n }) => grip(name, `${label} layer`, 'Faces', n, [[plane(n, C), 1]], plan[name] ? 45 : 90, 2));

/** The straight stretches between the crossings are short: a border a little narrower than a plain cube's. */
const look: Draft['look'] = { ...STICKERS, border: 0.052, corner: 0.05 };
const base = { cuts: [] as Cut[], look, bandaged: true, shifts: true, scramble: 40, example: "R U2 R'" } as const;

function planet(name: string, plan: Plan, meta: string, about: string, example: string): Draft {
  return { ...CUBE, ...base, group: [[1, 0, 0, 0, 1, 0, 0, 0, 1]], name: `DaYan Bermuda Cube · ${name}`, kind: 'Bermuda Cube', meta, about, cuts: cutsFor(plan), grips: grips(plan), example };
}

/** Upright bodies: top, bottom, then the walls, each part a convex one. */
const face = (n: Vec3, color: number, part = 0, d = 1): Face => ({ s: plane(n, d), color, part });
const wall = (azimuth: number) => aim(azimuth);
const special = (d: Pick<Spec, 'name' | 'meta' | 'about' | 'body' | 'colors'> & { plan: Plan; views?: Spec['views']; example: string }): Draft => {
  const { plan, views = CUBE_VIEWS, ...rest } = d;
  return { ...base, ...rest, kind: 'Bermuda Cube', group: [[1, 0, 0, 0, 1, 0, 0, 0, 1]], views, cuts: cutsFor(plan), grips: grips(plan) };
};
const ABOUT = 'A layer beside a slanted edge only turns once that face has turned by 45 degrees.';
const R2 = Math.SQRT1_2;
const roof: readonly Vec3[] = [[-R2, R2, 0], [R2, R2, 0]];
/** A gabled house with the square block that stands beside its roof. */
const house = (side: 1 | -1, bottom: number, top: number, right: number, left: number): Face[] => [
  face(roof[0], top), face(roof[1], top), face(neg(Y), bottom), face(Z, 0), face(neg(Z), 1), face(X, right), face(neg(X), left),
  { ...face(Y, top, 1) }, face([side, 0, 0], side > 0 ? right : left, 1),
  { ...face(Z, 0, 1, C), bare: true }, { ...face(neg(Z), 0, 1, C), bare: true }, { ...face([-side, 0, 0], 0, 1, 0.3), bare: true }, { ...face(neg(Y), 0, 1, 0.3), bare: true },
];

export const BERMUDA: Family = {
  'dayan-bermuda-cube-mercury': () => planet('Mercury', { U: { slant: true }, D: { corner: ['B', 'R'] } }, 'One triangle, one slanted face', ABOUT, "U D U2 B'"),
  'dayan-bermuda-cube-venus': () => planet('Venus', { L: { corner: ['U', 'F'] }, R: { side: 'B' } }, 'Two triangles', ABOUT, "B R L2 R2"),
  'dayan-bermuda-cube-earth': () => planet('Earth', { L: { slant: true }, R: { side: 'F' }, F: { side: 'L' } }, 'Two triangles, one slanted face', ABOUT, "L F R2"),
  'dayan-bermuda-cube-mars': () => planet('Mars', { U: { corner: ['R', 'B'] }, D: { corner: ['R', 'F'] }, B: { corner: ['D', 'R'] } }, 'Three triangles', ABOUT, "L U2 L' U'"),
  'dayan-bermuda-cube-jupiter': () => planet('Jupiter', { U: { corner: ['R', 'B'] }, B: { corner: ['L', 'D'] }, R: { side: 'U' } }, 'Three triangles', ABOUT, "U2' R F R'"),
  'dayan-bermuda-cube-saturn': () => planet('Saturn', { L: { corner: ['U', 'B'] }, F: { side: 'R' }, D: { corner: ['B', 'L'] }, R: { side: 'F' } }, 'Four triangles', ABOUT, "F3 R3' F'"),
  'dayan-bermuda-cube-uranus': () => planet('Uranus', { L: { corner: ['F', 'U'] }, D: { corner: ['R', 'F'] }, U: { corner: ['F', 'R'] }, B: { corner: ['R', 'U'] } }, 'Four triangles', ABOUT, "B2' L2 U2' L"),
  'dayan-bermuda-cube-neptune': () => planet('Neptune', { U: { corner: ['F', 'R'] }, L: { corner: ['D', 'F'] }, B: { corner: ['D', 'R'] } }, 'Three triangles', ABOUT, "B2 L D' L"),
  'dayan-bermuda-barrel': () =>
    special({
      name: 'DaYan Bermuda Barrel', meta: 'Eight-sided prism', about: ABOUT, plan: { U: { corner: ['F', 'L'] } }, example: "R U D' U2",
      colors: [GREEN, BLUE, WHITE, YELLOW, ORANGE, RED],
      // Every colour covers a wall and the slanted one after it, clockwise from above.
      body: [face(Y, 0), face(neg(Y), 1), face(wall(0), 2), face(wall(-45), 2), face(wall(-90), 5), face(wall(-135), 5), face(wall(180), 3), face(wall(135), 3), face(wall(90), 4), face(wall(45), 4)],
    }),
  'dayan-bermuda-house-i': () =>
    special({ name: 'DaYan Bermuda House I', meta: 'House with a chimney', about: ABOUT, plan: { F: { side: 'U' } }, example: "B U F2 B'", colors: [WHITE, YELLOW, GREEN, BLUE, ORANGE, RED], body: house(-1, 3, 2, 4, 5) }),
  'dayan-bermuda-house-ii': () =>
    special({ name: 'DaYan Bermuda House II', meta: 'House with a chimney', about: ABOUT, plan: { F: { corner: ['D', 'L'] } }, example: "F L' F R'", colors: [WHITE, YELLOW, RED, ORANGE, GREEN, BLUE], body: house(1, 3, 2, 4, 5) }),
  'dayan-bermuda-sunflower': () =>
    special({
      name: 'DaYan Bermuda Sunflower', meta: 'Eight-pointed star prism', about: ABOUT, plan: { U: { corner: ['F', 'L'] } }, example: "R U D' U2",
      colors: [GREEN, BLUE, RED, ORANGE, WHITE, YELLOW],
      body: [
        face(Y, 0), face(neg(Y), 1), face(Z, 2), face(neg(Z), 3), face(X, 4), face(neg(X), 5),
        face(Y, 0, 1), face(neg(Y), 1, 1), face(wall(45), 2, 1), face(wall(135), 3, 1), face(wall(-135), 3, 1), face(wall(-45), 2, 1),
      ],
    }),
};
