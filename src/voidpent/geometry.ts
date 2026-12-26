/**
 * The Void Pentultimate on the dodecahedron of src/megaminx/geometry.ts (same faces, names, rotation group
 * and turn directions). Six planes through the centre, one across each axis, cut it in 12 centres and 20
 * corners. Turning face f turns the half beyond the plane n_f·x = 0.
 */

import { FACES, FACE_COUNT, type Move, adjacent, opposite } from '../megaminx/geometry';
import { type Plane, halfSpace } from '../puzzle/planes';
import { type Vec3, add, cross, dot, normalize, scale, solve3, sub } from '../puzzle/vec';

export {
  FACES,
  FACE_COUNT,
  FACE_NAMES,
  GROUP,
  GROUP_SIZE,
  INVERSE,
  MUL,
  SOLID_HALFSPACES,
  adjacent,
  faceIndex,
  faceOfPoint,
  invertMove,
  moveAngle,
  moveElement,
  moveRotation,
  opposite,
  type Move,
} from '../megaminx/geometry';

/** Is the point in the half that face f turns? */
export const inHalf = (p: Vec3, f: number): boolean => dot(FACES[f].n, p) > 1e-6;
export const carries = (p: Vec3, m: Pick<Move, 'face'>): boolean => inHalf(p, m.face);

/** Both faces of an axis share this number. */
export const axisOf = (f: number): number => Math.min(f, opposite(f));

export const neighbours = (f: number): number[] =>
  Array.from({ length: FACE_COUNT }, (_, g) => g).filter((g) => adjacent(f, g));

export interface Vertex {
  readonly faces: readonly [number, number, number];
  readonly at: Vec3;
}

export const VERTICES: readonly Vertex[] = (() => {
  const out: Vertex[] = [];
  for (let a = 0; a < FACE_COUNT; a++) {
    for (let b = a + 1; b < FACE_COUNT; b++) {
      for (let c = b + 1; c < FACE_COUNT; c++) {
        if (!(adjacent(a, b) && adjacent(b, c) && adjacent(a, c))) continue;
        const at = solve3(FACES[a].n, FACES[b].n, FACES[c].n, [1, 1, 1])!;
        out.push({ faces: [a, b, c], at });
      }
    }
  }
  return out;
})();

/** The middle of the edge between two adjacent faces. */
export function edgeMiddle(a: number, b: number): Vec3 {
  const sum = add(FACES[a].n, FACES[b].n);
  return scale(sum, 2 / dot(sum, sum));
}

/** In the plane of face f: the unit direction from its middle to the edge shared with face g. */
export function towards(f: number, g: number): Vec3 {
  return normalize(sub(FACES[g].n, scale(FACES[f].n, dot(FACES[f].n, FACES[g].n))));
}

/**
 * The half-spaces of a piece's cell (cut planes through the centre only, without the solid). A centre lies
 * on the near side of its five neighbours' cuts; a corner on its own side of all six.
 */
export function cutPlanes(piece: { kind: 'centre' | 'corner'; faces: readonly number[] }): Plane[] {
  if (piece.kind === 'centre') return neighbours(piece.faces[0]).map((g) => halfSpace(scale(FACES[g].n, -1), 0));
  const v = VERTICES.find((q) => q.faces.join() === piece.faces.join())!;
  const out: Plane[] = [];
  for (let f = 0; f < FACE_COUNT; f++) {
    if (dot(FACES[f].n, v.at) > 0) out.push(halfSpace(scale(FACES[f].n, -1), 0));
  }
  return out;
}

/** A corner's sticker polygon on one of its faces: the vertex and the two edge middles, anticlockwise. */
export function tipPolygon(v: Vertex, face: number): Vec3[] {
  const [g, h] = v.faces.filter((f) => f !== face);
  const poly: Vec3[] = [v.at, edgeMiddle(face, g), edgeMiddle(face, h)];
  const turn = dot(cross(sub(poly[1], poly[0]), sub(poly[2], poly[0])), FACES[face].n);
  return turn > 0 ? poly : [poly[0], poly[2], poly[1]];
}
