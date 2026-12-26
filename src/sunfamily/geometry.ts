/**
 * The core of one puzzle: twelve axes, who neighbours whom, and the exact and the real geometry.
 *
 * The Sunminx's pieces fit together exactly when neighbouring axes are 63.43° apart and a face's
 * neighbours sit at multiples of 36° around it. Here the axes are only nearly so (60° apart, and
 * 54.7° for 54° on the Heaven's Eyes). So every face has a CHART: the Sunminx's own coordinates, with
 * the face as the Sunminx's U and its neighbours in exact SLOTS, whole multiples of 36° around it.
 * All logic (which pieces a turn carries, what blocks it, where they go) is done in charts, exactly.
 * Going from the chart of a face to that of a neighbour is an exact rotation too (`crossing`). Three
 * faces around a corner agree with each other exactly; a loop around a four-face corner does not
 * close, and never has to, because no piece reaches further than two neighbouring faces there.
 *
 * Only drawing uses the real axes: `FaceGeometry.frame` says where a chart really is.
 */

import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Mul, normalize, scale, sub } from '../puzzle/vec';
import { BALL_CENTRES, FACE_APOTHEM } from '../sunminx/geometry';
import { NEIGHBOUR_ANGLE } from './config';
import type { SunSpec } from './spec';

export const SLOTS = 10;
const mod = (k: number) => ((k % SLOTS) + SLOTS) % SLOTS;

/** Rotation of a chart about its face by `k` slots, towards higher slots. */
export const SLOT_TURN: readonly Mat3[] = Array.from({ length: SLOTS }, (_, k) =>
  axisAngleMat3([0, 1, 0], (k * Math.PI) / 5),
);
export const slotTurn = (k: number): Mat3 => SLOT_TURN[mod(k)];

/** Outward normal, in a chart, of a neighbour in slot `k` (slot 0 is the Sunminx's F). */
export const slotNormal = (k: number): Vec3 => {
  const a = (k * Math.PI) / 5;
  return [(Math.sin(a) * 2) / Math.sqrt(5), 1 / Math.sqrt(5), (Math.cos(a) * 2) / Math.sqrt(5)];
};
export const slotBall = (k: number): Vec3 => scale(slotNormal(k), Math.hypot(...BALL_CENTRES[0]));

/** Half a turn about the middle of the edge between U and F: swaps the two. */
const SWAP: Mat3 = axisAngleMat3(normalize([0, 1 + 1 / Math.sqrt(5), 2 / Math.sqrt(5)]), Math.PI);

export interface Neighbour {
  readonly face: number;
  /** Its slot in this face's chart. */
  readonly slot: number;
  /** Where the real neighbour is minus where the slot is, degrees: the fudge. */
  readonly fudge: number;
}

export interface FaceGeometry {
  readonly name: string;
  readonly normal: Vec3;
  readonly distance: number;
  readonly neighbours: readonly Neighbour[];
  /** Real position of a chart: world = frame · chart + shift. */
  readonly frame: Mat3;
  readonly shift: Vec3;
}

export interface Cluster {
  /** The four faces in order around the corner. */
  readonly faces: readonly number[];
  readonly color: number;
}

export interface Geometry {
  readonly spec: SunSpec;
  readonly faces: readonly FaceGeometry[];
  readonly clusters: readonly Cluster[];
  /** Three-face corners [f, g, h] with h two slots after g around f. */
  readonly corners: readonly (readonly [number, number, number])[];
  /** Slot of face g in the chart of face f, or -1. */
  slotOf(f: number, g: number): number;
  /** Rotation from the chart of f to the chart of its neighbour g. */
  crossing(f: number, g: number): Mat3;
  faceIndex(name: string): number;
}

export function createGeometry(spec: SunSpec): Geometry {
  const normals = spec.faces.map((f) => normalize(f.normal));
  const n = normals.length;
  if (n !== 12) throw new Error(`${spec.id}: ${n} faces, expected 12`);
  const angle = (f: number, g: number) => (Math.acos(Math.min(1, dot(normals[f], normals[g]))) * 180) / Math.PI;
  const names = spec.faces.map((f) => f.name);
  const faceIndex = (name: string): number => {
    const i = names.indexOf(name);
    if (i < 0) throw new Error(`${spec.id}: no face "${name}"`);
    return i;
  };

  const faces = normals.map((normal, f): FaceGeometry => {
    const near = normals.map((_, g) => g).filter((g) => g !== f && angle(f, g) > NEIGHBOUR_ANGLE[0] && angle(f, g) < NEIGHBOUR_ANGLE[1]);
    // real azimuths of the neighbours, turning from z0 to x0 = normal × z0 as the slots do
    const z0 = normalize(sub(normals[near[0]], scale(normal, dot(normals[near[0]], normal))));
    const x0 = cross(normal, z0);
    const ring = near
      .map((g) => ({ g, a: ((Math.atan2(dot(normals[g], x0), dot(normals[g], z0)) * 180) / Math.PI + 360.001) % 360 }))
      .sort((p, q) => p.a - q.a);
    const slots: number[] = [];
    let slot = 0;
    ring.forEach((r, i) => {
      slots.push(slot);
      const gap = Math.round(((i + 1 < ring.length ? ring[i + 1].a : ring[0].a + 360) - r.a) / 36);
      if (gap !== 2 && gap !== 3) throw new Error(`${spec.id}: neighbours of ${names[f]} are ${gap} slots apart`);
      slot += gap;
    });
    if (slot !== SLOTS) throw new Error(`${spec.id}: the slots of ${names[f]} add up to ${slot}`);
    // turn the chart so that the misfit is shared evenly
    const offset = ring.reduce((s, r, i) => s + r.a - 36 * slots[i], 0) / ring.length;
    const o = (offset * Math.PI) / 180;
    const z = normalize([0, 1, 2].map((c) => z0[c] * Math.cos(o) + x0[c] * Math.sin(o)) as unknown as Vec3);
    const x = cross(normal, z);
    const distance =
      spec.faces[f].distance ??
      near.reduce((s, g) => s + FACE_APOTHEM / Math.tan((angle(f, g) * Math.PI) / 360), 0) / near.length;
    return {
      name: names[f],
      normal,
      distance,
      neighbours: ring.map((r, i) => ({ face: r.g, slot: slots[i], fudge: r.a - 36 * slots[i] - offset })),
      frame: [x[0], normal[0], z[0], x[1], normal[1], z[1], x[2], normal[2], z[2]],
      shift: scale(normal, distance - 1),
    };
  });

  const slotTable = faces.map((f) => {
    const row = new Array<number>(n).fill(-1);
    for (const g of f.neighbours) row[g.face] = g.slot;
    return row;
  });
  const slotOf = (f: number, g: number) => slotTable[f][g];

  const crossings = faces.map((_f, i) =>
    faces.map((_, g): Mat3 | null => {
      const there = slotOf(i, g);
      if (there < 0) return null;
      return mat3Mul(slotTurn(slotOf(g, i)), mat3Mul(SWAP, slotTurn(-there)));
    }),
  );
  const crossing = (f: number, g: number): Mat3 => {
    const m = crossings[f][g];
    if (!m) throw new Error(`${names[f]} and ${names[g]} are not neighbours`);
    return m;
  };

  const corners: [number, number, number][] = [];
  const isCorner = (f: number, g: number, h: number) =>
    slotOf(f, g) >= 0 && slotOf(f, h) >= 0 && slotOf(g, h) >= 0 && mod(slotOf(f, h) - slotOf(f, g)) === 2;
  for (let f = 0; f < n; f++)
    for (let g = f + 1; g < n; g++)
      for (let h = f + 1; h < n; h++)
        if (h !== g && isCorner(f, g, h)) {
          if (!isCorner(g, h, f) || !isCorner(h, f, g)) throw new Error(`${spec.id}: corner ${names[f]} ${names[g]} ${names[h]} is not three-fold`);
          corners.push([f, g, h]);
        }

  const clusters = spec.clusters.map((c): Cluster => {
    const [a, ...rest] = c.faces.map(faceIndex);
    const order = [a];
    while (rest.length) {
      const last = order[order.length - 1];
      const i = rest.findIndex((g) => slotOf(last, g) >= 0);
      if (i < 0) throw new Error(`${spec.id}: cluster ${c.faces.join(' ')} is not a ring`);
      order.push(...rest.splice(i, 1));
    }
    order.forEach((f, i) => {
      const [g, h] = [order[(i + 1) % 4], order[(i + 3) % 4]];
      const gap = mod(slotOf(f, g) - slotOf(f, h));
      if (slotOf(f, g) < 0 || slotOf(f, h) < 0 || (gap !== 3 && gap !== 7)) throw new Error(`${spec.id}: ${c.faces.join(' ')} does not make a four-face corner`);
    });
    return { faces: order, color: faceIndex(c.color) };
  });
  const wide = faces.reduce((s, f) => s + f.neighbours.filter((g, i) => mod(f.neighbours[(i + 1) % f.neighbours.length].slot - g.slot) === 3).length, 0);
  if (wide !== 4 * clusters.length) throw new Error(`${spec.id}: ${clusters.length} clusters given, the faces have ${wide / 4}`);

  return { spec, faces, clusters, corners, slotOf, crossing, faceIndex };
}
