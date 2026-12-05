import { type Mat3, type Vec3, cross, dot, mat3Mul, mat3Vec, normalize } from '../puzzle/vec';

/**
 * Exact 3D cubic geometry and the 24-element chiral octahedral group (CUBE_GROUP) shared by
 * the entire Unified 3×3×3 Gear Family (17 puzzles).
 *
 * Coordinate convention (matching Maltese, David's Gear Cube, and Cuboids):
 *   +X = R (Right),  -X = L (Left)
 *   +Y = U (Up),     -Y = D (Down)
 *   +Z = F (Front),  -Z = B (Back)
 */

export type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R';
export type Axis = 'X' | 'Y' | 'Z';

export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'L', 'R'];

export const FACE_NORMAL: Readonly<Record<Face, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  L: [-1, 0, 0],
  R: [1, 0, 0],
};

export const FACE_AXIS: Readonly<Record<Face, Axis>> = {
  U: 'Y',
  D: 'Y',
  F: 'Z',
  B: 'Z',
  L: 'X',
  R: 'X',
};

export const FACE_SIGN: Readonly<Record<Face, 1 | -1>> = {
  U: 1,
  D: -1,
  F: 1,
  B: -1,
  R: 1,
  L: -1,
};

export const SLICE_NAME: Readonly<Record<Axis, string>> = {
  X: 'M',
  Y: 'E',
  Z: 'S',
};

export const OPPOSITE_FACE: Readonly<Record<Face, Face>> = {
  U: 'D',
  D: 'U',
  F: 'B',
  B: 'F',
  L: 'R',
  R: 'L',
};

// ------------------------------------------------------------------------------------------------
// Exact 24-element proper cube rotation group (CUBE_GROUP)

function rotAxis90(axis: Axis, quarterTurns: number): Mat3 {
  const k = ((quarterTurns % 4) + 4) % 4;
  const c = [1, 0, -1, 0][k];
  const s = [0, 1, 0, -1][k];
  if (axis === 'X') return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 'Y') return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

function keyOfMat(m: Mat3): string {
  return m.map((v) => Math.round(v)).join(',');
}

export interface CubeGroup {
  readonly elements: readonly Mat3[];
  readonly identity: number;
  readonly inv: readonly number[];
  readonly mulTable: readonly (readonly number[])[];
  mul(a: number, b: number): number;
  indexOf(m: Mat3): number;
}

function buildCubeGroup(): CubeGroup {
  const gens: Mat3[] = [rotAxis90('X', 1), rotAxis90('Y', 1), rotAxis90('Z', 1)];
  const elements: Mat3[] = [[1, 0, 0, 0, 1, 0, 0, 0, 1]];
  const byKey = new Map<string, number>([[keyOfMat(elements[0]), 0]]);

  for (let i = 0; i < elements.length; i++) {
    for (const g of gens) {
      const p = mat3Mul(g, elements[i]);
      const k = keyOfMat(p);
      if (!byKey.has(k)) {
        byKey.set(k, elements.length);
        elements.push(p);
      }
    }
  }
  if (elements.length !== 24) throw new Error(`Expected 24 cube rotations, got ${elements.length}`);

  const mulTable: number[][] = elements.map((a) =>
    elements.map((b) => byKey.get(keyOfMat(mat3Mul(a, b)))!),
  );
  const inv: number[] = elements.map((_, i) => mulTable[i].indexOf(0));

  return {
    elements,
    identity: 0,
    inv,
    mulTable,
    mul(a: number, b: number): number {
      return mulTable[a][b];
    },
    indexOf(m: Mat3): number {
      const idx = byKey.get(keyOfMat(m));
      if (idx === undefined) throw new Error(`Matrix not in CUBE_GROUP: ${keyOfMat(m)}`);
      return idx;
    },
  };
}

export const CUBE_GROUP: CubeGroup = buildCubeGroup();

/** Exact CUBE_GROUP index for a quarter-turn of `face` (dir=+1 = 90° CW seen from outside = -90° RH about outward normal). */
export const FACE_QUARTER_ROT: Readonly<Record<Face, Readonly<{ cw: number; ccw: number; half: number }>>> =
  (() => {
    const out = {} as Record<Face, { cw: number; ccw: number; half: number }>;
    for (const f of FACES) {
      const axis = FACE_AXIS[f];
      const sign = FACE_SIGN[f];
      // Clockwise seen from outside (+n) is a negative right-handed rotation about +n.
      const cw = CUBE_GROUP.indexOf(rotAxis90(axis, -sign));
      const ccw = CUBE_GROUP.indexOf(rotAxis90(axis, sign));
      const half = CUBE_GROUP.mul(cw, cw);
      out[f] = { cw, ccw, half };
    }
    return out;
  })();

/** Rodrigues rotation matrix for any unit axis and angle (radians, right-handed). */
export function rotAxisAngle(axis: Vec3, rad: number): Mat3 {
  const [x, y, z] = normalize(axis);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const t = 1 - c;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}

// ------------------------------------------------------------------------------------------------
// Corner, Centre, and Edge canonical slots

export interface CornerSlot {
  readonly id: number;
  readonly name: string;
  /** Signs (±1, ±1, ±1) in (x, y, z). */
  readonly pos: Vec3;
  readonly dir: Vec3;
  /** Element of CUBE_GROUP that maps UFR (+1,+1,+1) to this corner slot. */
  readonly homeOri: number;
}

export interface CentreSlot {
  readonly id: number;
  readonly face: Face;
  readonly normal: Vec3;
  /** Element of CUBE_GROUP that maps F (0,0,+1) to this face centre. */
  readonly homeOri: number;
}

export interface EdgeSlot {
  readonly id: number;
  readonly name: string;
  /** Coordinates in {-1, 0, +1}³ with exactly two non-zero entries. */
  readonly pos: Vec3;
  /** Unit outward radial axle along the edge diagonal. */
  readonly dir: Vec3;
  /** The two faces meeting at this edge. */
  readonly faces: readonly [Face, Face];
  /** The slice axis perpendicular to the plane containing this edge (the zero coordinate). */
  readonly sliceAxis: Axis;
  /** Element of CUBE_GROUP that maps UF (0,+1,+1) to this edge slot. */
  readonly homeOri: number;
  /** Right-handed orthonormal basis [e1 (along ridge), e2, e3 (outward dir)] as columns of Mat3. */
  readonly frame: Mat3;
}

function findGroupMapping(from: Vec3, to: Vec3, preferPosUp?: Vec3): number {
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 0; i < CUBE_GROUP.elements.length; i++) {
    const m = CUBE_GROUP.elements[i];
    const v = mat3Vec(m, from);
    if (dot(v, to) > 1 - 1e-9) {
      if (!preferPosUp) return i;
      const sc = dot(mat3Vec(m, [0, 1, 0]), preferPosUp);
      if (sc > bestScore) {
        bestScore = sc;
        best = i;
      }
    }
  }
  if (best < 0) throw new Error(`No CUBE_GROUP rotation mapping [${from}] -> [${to}]`);
  return best;
}

const CORNER_DEFS: readonly [string, Vec3][] = [
  ['UFR', [1, 1, 1]],
  ['UFL', [-1, 1, 1]],
  ['UBR', [1, 1, -1]],
  ['UBL', [-1, 1, -1]],
  ['DFR', [1, -1, 1]],
  ['DFL', [-1, -1, 1]],
  ['DBR', [1, -1, -1]],
  ['DBL', [-1, -1, -1]],
];

export const PROTO_CORNER_POS: Vec3 = [1, 1, 1];
export const PROTO_CENTRE_NORMAL: Vec3 = [0, 0, 1];
export const PROTO_EDGE_POS: Vec3 = [0, 1, 1];

function findCornerHomeOri(dir: Vec3): number {
  // Always pick the unique CUBE_GROUP rotation mapping UFR (+1,+1,+1) -> dir that ALSO keeps the
  // vertical Y-axis vertical (maps (0,1,0) -> (0, ±1, 0)). This guarantees anisotropic Y-axis
  // puzzles (Extreme, Ultimate, Barrel, Egg, Hex Prism, etc.) keep their Y-axis aligned on all 8 corners!
  const ufr = normalize(PROTO_CORNER_POS);
  for (let i = 0; i < CUBE_GROUP.elements.length; i++) {
    const m = CUBE_GROUP.elements[i];
    if (dot(mat3Vec(m, ufr), dir) > 1 - 1e-9 && Math.abs(mat3Vec(m, [0, 1, 0])[1]) > 1 - 1e-9) {
      return i;
    }
  }
  throw new Error(`No Y-preserving CUBE_GROUP rotation mapping UFR -> [${dir}]`);
}

export const CORNER_SLOTS: readonly CornerSlot[] = CORNER_DEFS.map(([name, pos], id) => {
  const dir = normalize(pos);
  const homeOri = findCornerHomeOri(dir);
  return { id, name, pos, dir, homeOri };
});

export const CENTRE_SLOTS: readonly CentreSlot[] = FACES.map((face, id) => {
  const normal = FACE_NORMAL[face];
  const homeOri = findGroupMapping(PROTO_CENTRE_NORMAL, normal, face === 'U' ? [0, 0, -1] : face === 'D' ? [0, 0, 1] : [0, 1, 0]);
  return { id, face, normal, homeOri };
});

const EDGE_DEFS: readonly [string, Vec3, readonly [Face, Face], Axis][] = [
  // M-slice (x = 0)
  ['UF', [0, 1, 1], ['U', 'F'], 'X'],
  ['UB', [0, 1, -1], ['U', 'B'], 'X'],
  ['DF', [0, -1, 1], ['D', 'F'], 'X'],
  ['DB', [0, -1, -1], ['D', 'B'], 'X'],
  // S-slice (z = 0)
  ['UR', [1, 1, 0], ['U', 'R'], 'Z'],
  ['UL', [-1, 1, 0], ['U', 'L'], 'Z'],
  ['DR', [1, -1, 0], ['D', 'R'], 'Z'],
  ['DL', [-1, -1, 0], ['D', 'L'], 'Z'],
  // E-slice (y = 0) — the 4 equatorial edges (non-geared on Extreme & Ultimate!)
  ['FR', [1, 0, 1], ['F', 'R'], 'Y'],
  ['FL', [-1, 0, 1], ['F', 'L'], 'Y'],
  ['BR', [1, 0, -1], ['B', 'R'], 'Y'],
  ['BL', [-1, 0, -1], ['B', 'L'], 'Y'],
];

/** Canonical right-handed frame of the UF prototype edge: e1 = +X (along ridge), e2 = (0,1,-1)/√2 (toward U), e3 = (0,1,1)/√2 (outward). */
export const UF_FRAME: Mat3 = (() => {
  const e1: Vec3 = [1, 0, 0];
  const e3 = normalize([0, 1, 1]);
  const e2 = cross(e3, e1); // (0, 1, -1)/√2 — right-handed!
  return [e1[0], e2[0], e3[0], e1[1], e2[1], e3[1], e1[2], e2[2], e3[2]];
})();

export const EDGE_SLOTS: readonly EdgeSlot[] = EDGE_DEFS.map(([name, pos, faces, sliceAxis], id) => {
  const dir = normalize(pos);
  const homeOri = findGroupMapping(normalize([0, 1, 1]), dir);
  const frame = mat3Mul(CUBE_GROUP.elements[homeOri], UF_FRAME);
  return { id, name, pos, dir, faces, sliceAxis, homeOri, frame };
});

/** Look up which layer along `face`'s axis a vector `p` lies in: +1 (on `face`), 0 (middle slice), -1 (opposite face). */
export function layerOf(p: Vec3, face: Face): 1 | 0 | -1 {
  const proj = dot(p, FACE_NORMAL[face]);
  if (proj > 0.25) return 1;
  if (proj < -0.25) return -1;
  return 0;
}
