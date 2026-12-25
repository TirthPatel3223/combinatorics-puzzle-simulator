import { type Mat3, type Vec3, axisAngleMat3, cross, dot, mat3Mul, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { SPIN_TEETH, TEETH } from './config';

/** x = R, y = U, z = F: the corners of the octahedron. */
export const CORNERS = ['U', 'D', 'F', 'B', 'R', 'L'] as const;
export type CornerId = (typeof CORNERS)[number];
export const CORNER_AXIS: Readonly<Record<CornerId, Vec3>> = { U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], R: [1, 0, 0], L: [-1, 0, 0] };

/** A frame as a rotation matrix whose columns are its axes; the third points outwards. */
const frameOf = (x: Vec3, z: Vec3): Mat3 => {
  const y = cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
};
const axis = (id: string): Vec3 => CORNER_AXIS[id as CornerId];
const sum = (id: string): Vec3 => normalize([...id].reduce<Vec3>((s, c) => [s[0] + axis(c)[0], s[1] + axis(c)[1], s[2] + axis(c)[2]], [0, 0, 0]));

export interface Slot {
  readonly id: string;
  /** Direction from the centre. */
  readonly dir: Vec3;
  readonly frame: Mat3;
}

export const CORNER_SLOTS: readonly Slot[] = CORNERS.map((id) => {
  const z = axis(id);
  const x = axis(CORNERS.find((c) => dot(axis(c), z) === 0)!);
  return { id, dir: z, frame: frameOf(x, z) };
});
/** x along the edge of the octahedron, from its second corner to its first. */
export const EDGE_SLOTS: readonly Slot[] = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL'].map((id) => {
  const [a, b] = [axis(id[0]), axis(id[1])];
  return { id, dir: sum(id), frame: frameOf(normalize([a[0] - b[0], a[1] - b[1], a[2] - b[2]]), sum(id)) };
});
/** x towards the first corner. Names read counterclockwise from U or D. */
export const FACE_SLOTS: readonly Slot[] = ['UFR', 'URB', 'UBL', 'ULF', 'DRF', 'DBR', 'DLB', 'DFL'].map((id) => {
  const z = sum(id);
  const a = axis(id[0]);
  const t = dot(a, z);
  return { id, dir: z, frame: frameOf(normalize([a[0] - t * z[0], a[1] - t * z[1], a[2] - t * z[2]]), z) };
});

export const STEP = (2 * Math.PI) / TEETH;
export const spinZ = (k: number): Mat3 => axisAngleMat3([0, 0, 1], k * STEP);

/** Turns `k` teeth counterclockwise (seen from outside) needed to take the slot's own frame to `m`. */
function spinOf(slot: Slot, m: Mat3): number {
  const r = mat3Mul(mat3Transpose(slot.frame), m);
  const k = Math.atan2(r[3], r[0]) / STEP;
  if (Math.abs(k - Math.round(k)) > 1e-6) throw new Error('not a whole tooth');
  return ((Math.round(k) % TEETH) + TEETH) % TEETH;
}

export interface Step {
  readonly from: number;
  readonly to: number;
  /** Teeth the piece has turned in its slot's frame. */
  readonly dk: number;
}
export interface Quarter {
  readonly corner: number;
  readonly edges: readonly Step[];
  /** The corner gear itself stays and turns this many teeth. */
  readonly cornerDk: number;
  readonly faces: readonly Step[];
}

/** One clockwise quarter turn (seen from outside) of each corner. */
export const QUARTERS: readonly Quarter[] = CORNER_SLOTS.map((c, corner) => {
  const q = axisAngleMat3(c.dir, -Math.PI / 2);
  const move = (slots: readonly Slot[], spin: number): Step[] =>
    slots.flatMap((s, from) => {
      if (dot(s.dir, c.dir) < 0.3) return [];
      const d = mat3Vec(q, s.dir);
      const to = slots.findIndex((t) => dot(t.dir, d) > 0.999);
      return [{ from, to, dk: spin === 0 ? 0 : spinOf(slots[to], mat3Mul(mat3Mul(q, s.frame), spinZ(spin))) }];
    });
  // The edge gears roll on the teeth of the layer below, which stands still, so they spin against the turn;
  // the corner gear between them is driven ahead of it.
  return { corner, edges: move(EDGE_SLOTS, SPIN_TEETH), faces: move(FACE_SLOTS, 0), cornerDk: (((-SPIN_TEETH - TEETH / 4) % TEETH) + TEETH) % TEETH };
});
