import { CUBIE_MM, LOOK, MM_TO_UNIT } from '../config';
import { FACE_NORMAL, FACES, type FaceId } from '../geometry';

/**
 * Procedural high-polish geometry for the CrazyBad 4×4×5 Cuboid:
 *
 *   1. True rounded cubie body: exact Minkowski sum of an inner flat cube [-I, +I]^3 with a ball of
 *      radius R (where I + R = H = half cubie body width), constructed with uniform angular spacing
 *      along every edge cylinder and corner sphere octant and exact analytic outward normals.
 *   2. Rounded-corner vinyl stickers: rounded square lifted slightly above each outer flat face,
 *      with a tiny bevelled vinyl skirt tucked flush into the plastic so grazing angles never show
 *      a gap underneath.
 *   3. Lightweight sharp box mesh for raycast picking (on PICK_LAYER) and a matte dark inner core
 *      cube so mid-turn inner-slice gaps never show through the puzzle.
 */

export interface BodyMeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}

export interface PickMeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface StickerMeshData {
  readonly face: FaceId;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
}

export interface CrazyBadGeometry {
  /** Shared rounded plastic body centred at the piece's own origin (0, 0, 0). */
  readonly body: BodyMeshData;
  /** Shared sharp picking box centred at (0, 0, 0). */
  readonly pick: PickMeshData;
  /** Shared sticker geometry for each of the 6 local faces (+Y, -Y, +X, -X, +Z, -Z). */
  readonly stickers: Readonly<Record<FaceId, StickerMeshData>>;
  /** Internal dark core solid centred at (0, 0, 0) spanning the 2×2×2 core cavity. */
  readonly core: BodyMeshData;
  /** Dimensions in model units (for tests and geometry checks). */
  readonly dims: {
    readonly cubiePitch: number;
    readonly halfBody: number;
    readonly cornerRadius: number;
    readonly flatHalf: number;
    readonly stickerHalf: number;
    readonly stickerRadius: number;
    readonly stickerLift: number;
  };
}

/** Orthogonal face frame (u, v, n) with u × v = n (right-handed, CCW seen from outside). */
const FACE_BASIS: Readonly<
  Record<
    FaceId,
    {
      readonly u: readonly [number, number, number];
      readonly v: readonly [number, number, number];
      readonly n: readonly [number, number, number];
    }
  >
> = {
  U: { u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0] },
  D: { u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0] },
  R: { u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0] },
  L: { u: [0, 0, 1], v: [0, 1, 0], n: [-1, 0, 0] },
  F: { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] },
  B: { u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, -1] },
};

/**
 * Exact rounded cube centred at the origin with half-extent `half` and edge/corner fillet `radius`.
 * `seg` is the number of angular steps across each 45° half-fillet (so 2*seg per 90° corner).
 */
export function buildRoundedBox(half: number, radius: number, seg = 5): BodyMeshData {
  const r = Math.min(radius, half * 0.45);
  const inner = half - r;
  const count1D = 2 * seg + 2;

  // 1D parameter samples along u and v:
  //   k = 0..seg:            base = -inner, off = -tan((1 - k/seg) * pi/4)   (-1 .. 0)
  //   k = seg+1..2*seg+1:    base = +inner, off = +tan(((k - seg - 1)/seg) * pi/4) (0 .. +1)
  const bases = new Float64Array(count1D);
  const offs = new Float64Array(count1D);
  for (let k = 0; k <= seg; k++) {
    bases[k] = -inner;
    offs[k] = -Math.tan(((seg - k) / seg) * (Math.PI / 4));
  }
  for (let k = 0; k <= seg; k++) {
    bases[seg + 1 + k] = inner;
    offs[seg + 1 + k] = Math.tan((k / seg) * (Math.PI / 4));
  }

  const vertsPerFace = count1D * count1D;
  const quadsPerFace = (count1D - 1) * (count1D - 1);
  const positions = new Float32Array(6 * vertsPerFace * 3);
  const normals = new Float32Array(6 * vertsPerFace * 3);
  const indices = new Uint32Array(6 * quadsPerFace * 6);

  let vOffset = 0;
  let iOffset = 0;

  for (const face of FACES) {
    const { u, v, n } = FACE_BASIS[face];
    const baseVertex = vOffset;

    for (let j = 0; j < count1D; j++) {
      const bv = bases[j];
      const ov = offs[j];
      for (let i = 0; i < count1D; i++) {
        const bu = bases[i];
        const ou = offs[i];

        // Analytic outward normal direction D = ou*u + ov*v + 1*n
        const dx = ou * u[0] + ov * v[0] + n[0];
        const dy = ou * u[1] + ov * v[1] + n[1];
        const dz = ou * u[2] + ov * v[2] + n[2];
        const invLen = 1 / Math.hypot(dx, dy, dz);
        const nx = dx * invLen;
        const ny = dy * invLen;
        const nz = dz * invLen;

        // Inner anchor B = bu*u + bv*v + inner*n
        const bx = bu * u[0] + bv * v[0] + inner * n[0];
        const by = bu * u[1] + bv * v[1] + inner * n[1];
        const bz = bu * u[2] + bv * v[2] + inner * n[2];

        const pIdx = vOffset * 3;
        positions[pIdx] = bx + r * nx;
        positions[pIdx + 1] = by + r * ny;
        positions[pIdx + 2] = bz + r * nz;
        normals[pIdx] = nx;
        normals[pIdx + 1] = ny;
        normals[pIdx + 2] = nz;
        vOffset++;
      }
    }

    for (let j = 0; j < count1D - 1; j++) {
      for (let i = 0; i < count1D - 1; i++) {
        const a = baseVertex + j * count1D + i;
        const b = a + 1;
        const c = a + count1D + 1;
        const d = a + count1D;
        // u × v = n => (a, b, c) and (a, c, d) are outward CCW!
        indices[iOffset++] = a;
        indices[iOffset++] = b;
        indices[iOffset++] = c;
        indices[iOffset++] = a;
        indices[iOffset++] = c;
        indices[iOffset++] = d;
      }
    }
  }

  return { positions, normals, indices };
}

/** Simple 12-triangle sharp box centred at the origin, for fast raycast picking. */
function buildPickBox(half: number): PickMeshData {
  const positions: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  for (const face of FACES) {
    const { u, v, n } = FACE_BASIS[face];
    const corners: readonly [number, number][] = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ];
    for (const [cu, cv] of corners) {
      positions.push(
        cu * u[0] + cv * v[0] + half * n[0],
        cu * u[1] + cv * v[1] + half * n[1],
        cu * u[2] + cv * v[2] + half * n[2],
      );
    }
    indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

/**
 * Rounded-square vinyl sticker on `face`, lifted `lift` above the flat plastic face at `half`,
 * with a crisp bevelled skirt meeting the flat face so there is never a gap at grazing angles.
 */
function buildRoundedSticker(
  face: FaceId,
  half: number,
  stickerHalf: number,
  stickerRadius: number,
  lift: number,
  cornerSegs = 8,
): StickerMeshData {
  const { u, v, n } = FACE_BASIS[face];
  const r = Math.min(stickerRadius, stickerHalf * 0.48);
  const inner = stickerHalf - r;

  // Perimeter points (CCW in (u, v) plane) with outward 2D edge normals for the bevel skirt.
  const pts2D: [number, number][] = [];
  const dir2D: [number, number][] = [];
  const corners: readonly [number, number, number][] = [
    [inner, inner, 0],
    [-inner, inner, Math.PI / 2],
    [-inner, -inner, Math.PI],
    [inner, -inner, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= cornerSegs; k++) {
      const a = a0 + (k / cornerSegs) * (Math.PI / 2);
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      pts2D.push([cx + r * dx, cy + r * dy]);
      dir2D.push([dx, dy]);
    }
  }

  const m = pts2D.length;
  const skirtOut = lift * 0.35;
  const topZ = half + lift;
  const baseZ = half - lift * 0.12;

  const to3 = (su: number, sv: number, sn: number): [number, number, number] => [
    su * u[0] + sv * v[0] + sn * n[0],
    su * u[1] + sv * v[1] + sn * n[1],
    su * u[2] + sv * v[2] + sn * n[2],
  ];

  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];

  // 1. Flat top face (triangle fan from centre, exact outward normal n).
  const centerIdx = 0;
  pos.push(...to3(0, 0, topZ));
  nrm.push(n[0], n[1], n[2]);
  for (let i = 0; i < m; i++) {
    pos.push(...to3(pts2D[i][0], pts2D[i][1], topZ));
    nrm.push(n[0], n[1], n[2]);
  }
  for (let i = 0; i < m; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % m);
    idx.push(centerIdx, a, b);
  }

  // 2. Bevelled vinyl skirt (connects top ring down to base ring flush with plastic face).
  const skirtTopStart = pos.length / 3;
  for (let i = 0; i < m; i++) {
    const [pu, pv] = pts2D[i];
    const [du, dv] = dir2D[i];
    // Tilted outward normal for the chamfered rim
    const snx = du * u[0] + dv * v[0] + 0.55 * n[0];
    const sny = du * u[1] + dv * v[1] + 0.55 * n[1];
    const snz = du * u[2] + dv * v[2] + 0.55 * n[2];
    const sLen = 1 / Math.hypot(snx, sny, snz);

    pos.push(...to3(pu, pv, topZ));
    nrm.push(snx * sLen, sny * sLen, snz * sLen);
    pos.push(...to3(pu + du * skirtOut, pv + dv * skirtOut, baseZ));
    nrm.push(snx * sLen, sny * sLen, snz * sLen);
  }
  for (let i = 0; i < m; i++) {
    const next = (i + 1) % m;
    const t0 = skirtTopStart + 2 * i;
    const b0 = t0 + 1;
    const t1 = skirtTopStart + 2 * next;
    const b1 = t1 + 1;
    // Outward winding around perimeter (going CCW from above: t0 -> b0 -> b1 -> t1)
    idx.push(t0, b0, b1, t0, b1, t1);
  }

  // Sanity: keep FACE_NORMAL referenced so FaceId orientation matches geometry.ts.
  void FACE_NORMAL[face];

  return {
    face,
    positions: new Float32Array(pos),
    normals: new Float32Array(nrm),
    indices: new Uint32Array(idx),
  };
}

export function buildCrazyBadGeometry(rounded = true): CrazyBadGeometry {
  const cubiePitch = CUBIE_MM * MM_TO_UNIT;
  const halfBody = ((CUBIE_MM - LOOK.gapMm) / 2) * MM_TO_UNIT;
  const cornerRadius = rounded ? LOOK.cornerRadiusMm * MM_TO_UNIT : 0.08 * MM_TO_UNIT;
  const flatHalf = halfBody - cornerRadius;
  const stickerHalf = (CUBIE_MM / 2 - LOOK.stickerMarginFromPitchMm) * MM_TO_UNIT;
  const stickerRadius = LOOK.stickerRadiusMm * MM_TO_UNIT;
  const stickerLift = LOOK.stickerLiftMm * MM_TO_UNIT;

  const body = buildRoundedBox(halfBody, cornerRadius, rounded ? 5 : 1);
  const pick = buildPickBox(cubiePitch * 0.5);
  const stickers = {} as Record<FaceId, StickerMeshData>;
  for (const f of FACES) {
    stickers[f] = buildRoundedSticker(f, halfBody, stickerHalf, stickerRadius, stickerLift);
  }
  // Matte dark inner core filling the hidden 2×2×2 core cavity (slightly undersized so it never
  // interferes with rotating slices).
  const core = buildRoundedBox(cubiePitch * 0.96, cubiePitch * 0.12, 3);

  return {
    body,
    pick,
    stickers,
    core,
    dims: {
      cubiePitch,
      halfBody,
      cornerRadius,
      flatHalf,
      stickerHalf,
      stickerRadius,
      stickerLift,
    },
  };
}
