/**
 * Exact 5×5×5 exterior piece catalog (98 pieces, 150 stickers) and exact integer cube-group math
 * for Oskar's Geared 5×5×5.
 */

import { type Mat3, type Vec3, mat3Mul, mat3Vec } from '../puzzle/vec';

export type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';
export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];

export const FACE_NORMAL: Readonly<Record<Face, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  L: [-1, 0, 0],
  R: [1, 0, 0],
};

export type PieceKind = 'corner' | 'midge' | 'wing' | 'center' | 'tcenter' | 'xcenter';
export type GridCoord = readonly [number, number, number];

export interface PieceSlot {
  readonly id: number;
  readonly kind: PieceKind;
  readonly grid: GridCoord;
  /** Exact proper rotation in the 24-element cube group mapping the kind's canonical prototype onto this slot. */
  readonly homeOri: Mat3;
  /** Solved stickers as [outward face normal, face color] pairs in the solved cube. */
  readonly stickers: readonly { readonly normal: Vec3; readonly face: Face }[];
}

export const MAT_I: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const RX90: Mat3 = [1, 0, 0, 0, 0, -1, 0, 1, 0];
const RY90: Mat3 = [0, 0, 1, 0, 1, 0, -1, 0, 0];
const RZ90: Mat3 = [0, -1, 0, 1, 0, 0, 0, 0, 1];

function matKey(m: Mat3): string {
  return m.map((v) => Math.round(v)).join(',');
}

/** Generate all 24 proper cube rotations once. */
export const CUBE_GROUP: readonly Mat3[] = (() => {
  const seen = new Map<string, Mat3>();
  const queue: Mat3[] = [MAT_I];
  seen.set(matKey(MAT_I), MAT_I);
  const gens = [RX90, RY90, RZ90];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const g of gens) {
      const nxt = mat3Mul(g, cur).map((v) => Math.round(v)) as unknown as Mat3;
      const k = matKey(nxt);
      if (!seen.has(k)) {
        seen.set(k, nxt);
        queue.push(nxt);
      }
    }
  }
  return [...seen.values()];
})();

/** Exact CW 90° rotation matrix viewed from outside `face` (-90° around outward normal). */
export function faceRot90(face: Face, dir: 1 | -1): Mat3 {
  const n = FACE_NORMAL[face];
  // Find exact element of CUBE_GROUP that fixes n and rotates perpendicular vector by -dir * 90°
  const [nx, ny, nz] = n;
  const ref: Vec3 = ny === 0 ? [0, 1, 0] : [1, 0, 0];
  // -dir * 90° around n maps ref -> -dir * (n × ref)
  const expected: Vec3 = [
    -dir * (ny * ref[2] - nz * ref[1]),
    -dir * (nz * ref[0] - nx * ref[2]),
    -dir * (nx * ref[1] - ny * ref[0]),
  ];
  for (const m of CUBE_GROUP) {
    const mn = mat3Vec(m, n);
    if (mn[0] !== nx || mn[1] !== ny || mn[2] !== nz) continue;
    const mr = mat3Vec(m, ref);
    if (mr[0] === expected[0] && mr[1] === expected[1] && mr[2] === expected[2]) return m;
  }
  throw new Error(`No rotation found for ${face}`);
}

export function faceRot180(face: Face): Mat3 {
  const r = faceRot90(face, 1);
  return mat3Mul(r, r).map((v) => Math.round(v)) as unknown as Mat3;
}

/** Exact 180° flip matrix around a wing edge's outward radial diagonal perpendicular to `faceNormal`. */
export function wingFlip180(grid: GridCoord, face: Face): Mat3 {
  const n = FACE_NORMAL[face];
  // Project grid perpendicular to n -> diagonal (±2, ±2, 0) normalized to (±1, ±1, 0)
  const dot = grid[0] * n[0] + grid[1] * n[1] + grid[2] * n[2];
  const dx = Math.sign(grid[0] - dot * n[0]);
  const dy = Math.sign(grid[1] - dot * n[1]);
  const dz = Math.sign(grid[2] - dot * n[2]);
  // Find the unique 180° rotation in CUBE_GROUP that fixes (dx, dy, dz) and negates n!
  for (const m of CUBE_GROUP) {
    const md = mat3Vec(m, [dx, dy, dz]);
    const mn = mat3Vec(m, n);
    if (
      md[0] === dx && md[1] === dy && md[2] === dz &&
      mn[0] === -n[0] && mn[1] === -n[1] && mn[2] === -n[2]
    ) {
      return m;
    }
  }
  throw new Error(`No wing flip matrix for grid [${grid.join(',')}] on ${face}`);
}

/** Outward unit radial diagonal axle of a wing edge perpendicular to `face`. */
export function wingAxle(grid: GridCoord, face: Face): Vec3 {
  const n = FACE_NORMAL[face];
  const dot = grid[0] * n[0] + grid[1] * n[1] + grid[2] * n[2];
  const dx = Math.sign(grid[0] - dot * n[0]);
  const dy = Math.sign(grid[1] - dot * n[1]);
  const dz = Math.sign(grid[2] - dot * n[2]);
  const inv = 1 / Math.SQRT2;
  return [dx * inv, dy * inv, dz * inv];
}

/** Outward tangent direction along a wing slot's cube edge (from Midge toward Corner). */
export function wingEdgeOutward(grid: GridCoord): Vec3 {
  return [
    Math.abs(grid[0]) === 1 ? grid[0] : 0,
    Math.abs(grid[1]) === 1 ? grid[1] : 0,
    Math.abs(grid[2]) === 1 ? grid[2] : 0,
  ];
}

/** Unique 180° flip matrix about the wing's radial edge-bisector axis at `grid`. */
export function wingFlip180ByGrid(grid: GridCoord): Mat3 {
  const dx = Math.abs(grid[0]) === 2 ? Math.sign(grid[0]) : 0;
  const dy = Math.abs(grid[1]) === 2 ? Math.sign(grid[1]) : 0;
  const dz = Math.abs(grid[2]) === 2 ? Math.sign(grid[2]) : 0;
  const edge = wingEdgeOutward(grid);
  for (const m of CUBE_GROUP) {
    const md = mat3Vec(m, [dx, dy, dz]);
    const me = mat3Vec(m, edge);
    if (
      md[0] === dx && md[1] === dy && md[2] === dz &&
      me[0] === -edge[0] && me[1] === -edge[1] && me[2] === -edge[2]
    ) {
      return m;
    }
  }
  throw new Error(`No 180° flip matrix for wing [${grid.join(',')}]`);
}

/**
 * Recover the exact discrete orientation of a `wingCarrier` from the wing gear's state:
 * both always occupy the same edge slot, differing only by whether the wing gear has
 * accumulated an odd number of 180° axial flips relative to its carrier.
 */
export function wingCarrierOri(
  slotGrid: GridCoord,
  homeGrid: GridCoord,
  homeOri: Mat3,
  wingOri: Mat3,
): Mat3 {
  const hT: Mat3 = [
    homeOri[0], homeOri[3], homeOri[6],
    homeOri[1], homeOri[4], homeOri[7],
    homeOri[2], homeOri[5], homeOri[8],
  ];
  const delta = mat3Mul(wingOri, hT);
  const curEdge = mat3Vec(delta, wingEdgeOutward(homeGrid));
  const slotEdge = wingEdgeOutward(slotGrid);
  const aligned = curEdge[0] * slotEdge[0] + curEdge[1] * slotEdge[1] + curEdge[2] * slotEdge[2] > 0;
  return aligned ? wingOri : mat3Mul(wingFlip180ByGrid(slotGrid), wingOri).map((v) => Math.round(v)) as unknown as Mat3;
}

/** Canonical prototype grid coordinates for each of the 6 piece types. */
export const PROTO_GRID: Readonly<Record<PieceKind, GridCoord>> = {
  corner: [2, 2, 2],
  midge: [2, 0, 2],
  wing: [2, 1, 2], // upper FR wing in u (gy = +1), axle (1,0,1)/√2
  center: [0, 0, 2],
  tcenter: [0, 1, 2],
  xcenter: [1, 1, 2],
};

function classifyGrid(gx: number, gy: number, gz: number): PieceKind {
  const a = [Math.abs(gx), Math.abs(gy), Math.abs(gz)].sort((u, v) => v - u);
  if (a[0] === 2 && a[1] === 2 && a[2] === 2) return 'corner';
  if (a[0] === 2 && a[1] === 2 && a[2] === 1) return 'wing';
  if (a[0] === 2 && a[1] === 2 && a[2] === 0) return 'midge';
  if (a[0] === 2 && a[1] === 1 && a[2] === 1) return 'xcenter';
  if (a[0] === 2 && a[1] === 1 && a[2] === 0) return 'tcenter';
  return 'center';
}

function findHomeOri(kind: PieceKind, target: GridCoord): Mat3 {
  const proto = PROTO_GRID[kind];
  for (const m of CUBE_GROUP) {
    const p = mat3Vec(m, [...proto]);
    if (p[0] === target[0] && p[1] === target[1] && p[2] === target[2]) return m;
  }
  throw new Error(`No homeOri for ${kind} at [${target.join(',')}]`);
}

function stickersForGrid(gx: number, gy: number, gz: number): { normal: Vec3; face: Face }[] {
  const out: { normal: Vec3; face: Face }[] = [];
  if (gy === 2) out.push({ normal: [0, 1, 0], face: 'U' });
  if (gy === -2) out.push({ normal: [0, -1, 0], face: 'D' });
  if (gz === 2) out.push({ normal: [0, 0, 1], face: 'F' });
  if (gz === -2) out.push({ normal: [0, 0, -1], face: 'B' });
  if (gx === 2) out.push({ normal: [1, 0, 0], face: 'R' });
  if (gx === -2) out.push({ normal: [-1, 0, 0], face: 'L' });
  return out;
}

export const PIECE_SLOTS: readonly PieceSlot[] = (() => {
  const slots: PieceSlot[] = [];
  let id = 0;
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      for (let gz = -2; gz <= 2; gz++) {
        if (Math.max(Math.abs(gx), Math.abs(gy), Math.abs(gz)) !== 2) continue;
        const kind = classifyGrid(gx, gy, gz);
        const grid: GridCoord = [gx, gy, gz];
        slots.push({
          id: id++,
          kind,
          grid,
          homeOri: findHomeOri(kind, grid),
          stickers: stickersForGrid(gx, gy, gz),
        });
      }
    }
  }
  return slots;
})();

export function gridKey(g: GridCoord): string {
  return `${g[0]},${g[1]},${g[2]}`;
}

export const SLOT_BY_GRID: ReadonlyMap<string, number> = new Map(
  PIECE_SLOTS.map((s) => [gridKey(s.grid), s.id]),
);

/** Layer index along `face`'s outward normal in {-2, -1, 0, +1, +2}. */
export function layerAlongFace(grid: GridCoord, face: Face): number {
  const n = FACE_NORMAL[face];
  return grid[0] * n[0] + grid[1] * n[1] + grid[2] * n[2];
}
