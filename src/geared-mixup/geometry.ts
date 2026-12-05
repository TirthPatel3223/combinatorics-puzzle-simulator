import { type Mat3, type Vec3, cross, dot, normalize } from '../puzzle/vec';

/**
 * Slots and frames of Oskar van Deventer's Geared Mixup (2010).
 *
 * Each of the 3 middle rings (M ⟂ X, E ⟂ Y, S ⟂ Z) holds 8 radial slots spaced 45° apart:
 * 4 centre slots (0°, 90°, 180°, 270°) alternating with 4 edge slots (45°, 135°, 225°, 315°).
 * All 6 centres and 12 edges carry 4-tooth bevel gears and freely trade places across the 18 radial slots!
 */

export type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';
export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];

export const FACE_NORMAL: Readonly<Record<Face, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export const FACE_AXIS: Readonly<Record<Face, 0 | 1 | 2>> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
export const RING_NAME = ['M', 'E', 'S'] as const;

const AXES: readonly Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export function frameFromColumns(x: Vec3, y: Vec3, z: Vec3): Mat3 {
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

export interface CornerSlot {
  readonly name: string;
  readonly dir: Vec3;
  readonly faces: readonly Face[];
}

export interface RadialSlot {
  readonly kind: 'centre' | 'edge';
  readonly name: string;
  readonly dir: Vec3;
  /** Orthonormal slot frame (z = outward dir; for edge slots x runs along the cube ridge). */
  readonly frame: Mat3;
  readonly faces: readonly Face[];
  readonly rings: readonly (0 | 1 | 2)[];
}

function cornerName(d: Vec3): string {
  return `${d[1] > 0 ? 'U' : 'D'}${d[2] > 0 ? 'F' : 'B'}${d[0] > 0 ? 'R' : 'L'}`;
}

export const CORNER_SLOTS: readonly CornerSlot[] = (() => {
  const out: CornerSlot[] = [];
  for (const sy of [1, -1]) {
    for (const sz of [1, -1]) {
      for (const sx of [1, -1]) {
        const dir: Vec3 = [sx, sy, sz];
        out.push({ name: cornerName(dir), dir, faces: FACES.filter((f) => dot(FACE_NORMAL[f], dir) > 0) });
      }
    }
  }
  return out;
})();

const FACE_RANK: Readonly<Record<Face, number>> = { U: 0, D: 0, F: 1, B: 1, R: 2, L: 2 };

export const RADIAL_SLOTS: readonly RadialSlot[] = (() => {
  const out: RadialSlot[] = [];
  for (const f of FACES) {
    const z = FACE_NORMAL[f];
    const x = AXES.find((a) => Math.abs(dot(a, z)) < 1e-9)!;
    const axis = FACE_AXIS[f];
    out.push({
      kind: 'centre',
      name: f,
      dir: z,
      frame: frameFromColumns(x, cross(z, x), z),
      faces: [f],
      rings: ([0, 1, 2] as const).filter((a) => a !== axis),
    });
  }
  const seen = new Set<string>();
  for (const f of FACES) {
    for (const g of FACES) {
      if (Math.abs(dot(FACE_NORMAL[f], FACE_NORMAL[g])) > 1e-9) continue;
      const [a, b] = FACE_RANK[f] <= FACE_RANK[g] ? [f, g] : [g, f];
      const name = a + b;
      if (seen.has(name)) continue;
      seen.add(name);
      const z = normalize([
        FACE_NORMAL[a][0] + FACE_NORMAL[b][0],
        FACE_NORMAL[a][1] + FACE_NORMAL[b][1],
        FACE_NORMAL[a][2] + FACE_NORMAL[b][2],
      ]);
      const ring = ([0, 1, 2] as const).find((i) => i !== FACE_AXIS[a] && i !== FACE_AXIS[b])!;
      const x = AXES[ring];
      out.push({
        kind: 'edge',
        name,
        dir: z,
        frame: frameFromColumns(x, cross(z, x), z),
        faces: [a, b],
        rings: [ring],
      });
    }
  }
  return out;
})();

export const CENTRE_SLOT_COUNT = 6;

export function findRadialByDir(v: Vec3): number {
  return RADIAL_SLOTS.findIndex(
    (s) => Math.abs(s.dir[0] - v[0]) < 1e-9 && Math.abs(s.dir[1] - v[1]) < 1e-9 && Math.abs(s.dir[2] - v[2]) < 1e-9,
  );
}

export function inFaceLayer(dir: Vec3, f: Face): boolean {
  return dot(dir, FACE_NORMAL[f]) > 0.2;
}

export function inRingOf(dir: Vec3, f: Face): boolean {
  return Math.abs(dot(dir, FACE_NORMAL[f])) < 1e-9;
}

export const RZ: readonly Mat3[] = [
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
  [0, -1, 0, 1, 0, 0, 0, 0, 1],
  [-1, 0, 0, 0, -1, 0, 0, 0, 1],
  [0, 1, 0, -1, 0, 0, 0, 0, 1],
];
