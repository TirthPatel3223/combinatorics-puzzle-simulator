/** Several puzzles joined into one: each keeps its own middle and layers, and the pieces they share carry one along with the other. */

import { type Vec3, add, cross, dot, scale } from '../puzzle/vec';
import { CUT, cornersOf } from './geom';
import { type Cell, FACES, type FaceId, NORMAL, cubeGrips, gridPieces } from './grids';
import type { Grip, Half, Piece, Spec } from './spec';

export interface BodyPlan {
  /** Letter before the names of its turns. */
  readonly prefix: string;
  /** "Left cube". */
  readonly title: string;
  readonly centre: Vec3;
  readonly radius: number;
  /** Its turns as if it stood alone round the origin. */
  readonly grips: readonly Grip[];
}

/** A piece and the puzzles it is a part of. `hulls` when they see different corner points. */
export type Joint = Piece & { readonly of: readonly number[]; readonly hulls?: readonly (readonly Vec3[])[] };

export function join(plans: readonly BodyPlan[], joints: readonly Joint[], balance?: readonly number[]): Pick<Spec, 'pieces' | 'grips' | 'bodies' | 'balance' | 'middle'> {
  const pieces: Piece[] = joints.map(({ of, hulls, ...p }) => {
    const all = [...p.cells.flatMap(cornersOf), ...(p.reach ?? [])];
    return { ...p, parts: of.map((body, i) => ({ body, hull: hulls?.[i] ?? all })) };
  });
  const bodies = plans.map((b, k) => ({ title: b.title, centre: b.centre, radius: b.radius, core: pieces.length + k }));
  for (const b of plans) pieces.push({ kind: 'core', cells: [], tiles: [], reach: [b.centre], hidden: true });
  const shift = ([n, d]: Half, c: Vec3): Half => [n, d + dot(n, c)];
  const grips = plans.flatMap((b, k) => b.grips.map((g): Grip => ({
    ...g, name: b.prefix + g.name, label: `${g.label} of the ${b.title.toLowerCase()}`, group: `${b.title}${g.group ? ` · ${g.group.toLowerCase()}` : ''}`,
    centre: add(b.centre, g.centre ?? [0, 0, 0]), region: g.region.map((h) => shift(h, b.centre)), frame: bodies[k].core, body: k,
  })));
  const w = balance ?? evenOut(plans);
  return { pieces, grips, bodies, balance: w, middle: plans.map((b, i) => scale(b.centre, w[i])).reduce(add) };
}

/** Two bodies of different size stand out equally far on both sides. */
function evenOut(plans: readonly BodyPlan[]): number[] {
  if (plans.length !== 2) return plans.map(() => 1 / plans.length);
  const [a, b] = plans;
  const far = Math.hypot(...a.centre.map((x, i) => x - b.centre[i]));
  const t = Math.max(0, Math.min(1, (far + b.radius - a.radius) / (2 * far)));
  return [1 - t, t];
}

export interface CubePlan {
  readonly prefix: string;
  readonly title: string;
  readonly n: number;
  /** Its low corner, in cubies. */
  readonly at: Vec3;
}

export interface CubesOptions {
  readonly color?: (body: number, f: FaceId) => number;
  /** Cells of different cubes glued side by side. */
  readonly glue?: readonly (readonly Cell[])[];
}

/** Turns of an n×n×n cube round the origin, the middle layers of a 3×3×3 too. */
export function layersOf(n: number): Grip[] {
  const grips = cubeGrips(n).map((g) => ({ ...g, group: g.group === 'Faces' ? '' : g.group }));
  if (n !== 3) return grips;
  return [...grips, ...([['M', [-1, 0, 0]], ['E', [0, -1, 0]], ['S', [0, 0, 1]]] as [string, Vec3][]).map(([name, axis]): Grip => ({
    name, label: 'middle layer', group: 'Middle layers', axis, degrees: 90, region: [[axis, -0.5], [scale(axis, -1), -0.5]],
  }))];
}

/** Cuts of a cube about its centre, as many layers as `n`. */
export const evenly = (n: number, centre: Vec3, size: number) => [0, 1, 2].map((a) => Array.from({ length: n + 1 }, (_, i) => centre[a] + (i - n / 2) * size)) as unknown as [number[], number[], number[]];

/** Boxes of one cube with cuts of its own; `without` the ones that another cube stands for. */
export function looseCube(at: readonly [readonly number[], readonly number[], readonly number[]], body: number, color: (f: FaceId) => number, without: (c: Cell) => boolean): Joint[] {
  const n = at[0].length - 1;
  const outside = (f: FaceId, c: Cell) => c.map((x, a) => x + NORMAL[f][a]).some((x) => x < 0 || x >= n);
  return gridPieces({ at, without, color }).map((p): Joint => {
    const c = p.own[0];
    // Where a cubie is left out its neighbours show a cut, not a colour.
    const open = (d: Vec3) => FACES.find((f) => dot(NORMAL[f], d) > 0.99 && outside(f, c));
    return {
      ...p, of: [body],
      tiles: p.tiles.filter((t) => open(cross(t.plane.u, t.plane.v))),
      cells: p.cells.map((poly) => poly.map((f) => (f.tag >= 0 && !open(f.n) ? { ...f, tag: CUT } : f))),
    };
  });
}

/** Cubes whose cubies fall on one grid; where they overlap they share the cubies. */
export function cubes(plans: readonly CubePlan[], o: CubesOptions = {}): ReturnType<typeof join> {
  const lo = [0, 1, 2].map((a) => Math.min(...plans.map((p) => p.at[a])));
  const hi = [0, 1, 2].map((a) => Math.max(...plans.map((p) => p.at[a] + p.n)));
  const line = (a: number) => Array.from({ length: hi[a] - lo[a] + 1 }, (_, i) => lo[a] + i);
  const cell = (c: Cell): Cell => c.map((x, a) => x - lo[a]) as unknown as Cell;
  const owners = (c: Cell) => plans.flatMap((p, k) => (c.every((x, a) => x + lo[a] >= p.at[a] && x + lo[a] < p.at[a] + p.n) ? [k] : []));
  const shared = new Map<string, Cell[]>();
  for (let x = 0; x < hi[0] - lo[0]; x++) for (let y = 0; y < hi[1] - lo[1]; y++) for (let z = 0; z < hi[2] - lo[2]; z++) {
    const of = owners([x, y, z]);
    if (of.length > 1) shared.set(of.join(), [...(shared.get(of.join()) ?? []), [x, y, z]]);
  }
  const own = gridPieces({
    at: [line(0), line(1), line(2)], without: (c) => !owners(c).length, glue: [...shared.values(), ...(o.glue ?? []).map((g) => g.map(cell))],
    color: (f, c) => o.color?.(owners(c)[0], f) ?? FACES.indexOf(f),
  });
  return join(
    plans.map((p) => ({ prefix: p.prefix, title: p.title, centre: p.at.map((x) => x + p.n / 2) as unknown as Vec3, radius: (p.n * Math.sqrt(3)) / 2, grips: layersOf(p.n) })),
    own.map((p): Joint => {
      const of = [...new Set(p.own.flatMap(owners))];
      return { ...p, of, hulls: of.map((k) => p.cells.filter((_, i) => owners(p.own[i]).includes(k)).flatMap(cornersOf)) };
    }),
  );
}
