import { CIRCLE_STICKER_RADIUS, type CuboidLook, LOOK, stickerCorner, stickerMarginOf } from '../config';
import { type PrismPart, sideAxes } from '../circles';
import { FACE_AXIS, FACE_NORMAL, FACES, type FaceId, type Vec3, boxCenter, boxSize } from '../geometry';
import { type CuboidModel, type CuboidPieceDef, drawnBox } from '../model';
import { buildCircleSticker, buildPickPrisms, buildPrisms } from './circlePieces';

/**
 * Procedural high-polish geometry for arbitrary rectangular-prism cuboids:
 *
 *   1. True rounded rectangular prism: exact Minkowski sum of an inner flat box
 *      [-ix, +ix] × [-iy, +iy] × [-iz, +iz] with a ball of radius R, with uniform angular steps
 *      across every edge cylinder and corner sphere octant and exact analytic outward normals.
 *      Works identically for 1×1×1 cubes, 3×3×3 extended corners, 3×1×1 bars, and 3×3×1 tiles!
 *   2. Rounded-rectangle vinyl stickers with uniform black margin on every face shape (`1×1`,
 *      `3×1`, `3×3`, `2×1`, etc.) and a chamfered vinyl skirt tucked flush into the plastic face.
 *   3. Exact sharp picking boxes and an optional matte dark inner core solid.
 *
 * Shapes are cached by doubled size as drawn `${sx}x${sy}x${sz}` so even a 105-piece 3×5×7
 * or 81-piece 3×3×9 generates only a handful of meshes in a few milliseconds.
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

export interface PieceShapeGeometry {
  readonly key: string;
  readonly size: Vec3;
  readonly halfBody: Vec3;
  readonly cornerRadius: number;
  readonly body: BodyMeshData;
  readonly pick: PickMeshData;
  readonly stickers: Readonly<Record<FaceId, StickerMeshData>>;
}

export interface CuboidGeometry {
  readonly shapes: ReadonlyMap<string, PieceShapeGeometry>;
  readonly core: BodyMeshData | null;
  readonly cubiePitch: number;
  readonly cornerRadius: number;
  readonly stickerMargin: number;
  /** The most a corner is rounded. */
  readonly stickerRadius: number;
  readonly stickerLift: number;
}

/** Size of a piece as it is drawn, in doubled cubie units. A whole number except in the outer layers of the big cubes. */
export function drawnSize(model: CuboidModel, piece: CuboidPieceDef): Vec3 {
  const [x, y, z] = boxSize(drawnBox(model, piece.homeBox));
  const round = (d: number) => Math.round(d * 1e4) / 1e4;
  return [round(x), round(y), round(z)];
}

/** Which of the shapes in `CuboidGeometry` a piece has. Pieces next to a circle each have their own. */
export function shapeKey(model: CuboidModel, piece: CuboidPieceDef): string {
  return piece.circle && (piece.circle.parts.length > 0 || piece.circle.stickerDisc.some(Boolean))
    ? `piece-${piece.id}`
    : sizeKey(drawnSize(model, piece));
}

export function sizeKey(s: Vec3): string {
  return `${s[0]}x${s[1]}x${s[2]}`;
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

function axisExtent(dir: readonly [number, number, number], hx: number, hy: number, hz: number): number {
  return Math.abs(dir[0]) * hx + Math.abs(dir[1]) * hy + Math.abs(dir[2]) * hz;
}

/**
 * Exact rounded rectangular prism centred at the origin with half-extents `(hx, hy, hz)` and
 * edge/corner fillet `radius`. `seg` is the number of angular steps across each 45° half-fillet, and `lines` how many extra grid
 * lines cross the flat middle of every face, for boxes that are bent afterwards.
 */
export function buildRoundedBox(hx: number, hy: number, hz: number, radius: number, seg = 5, lines = 0): BodyMeshData {
  const minHalf = Math.min(hx, hy, hz);
  const r = Math.min(radius, minHalf * 0.44);
  const count1D = 2 * seg + 2 + lines;

  const offs = new Float64Array(count1D);
  /** Where each grid line starts on the flat middle of a face: -1 and 1 are its two ends. */
  const base = new Float64Array(count1D);
  for (let k = 0; k <= seg; k++) {
    offs[k] = -Math.tan(((seg - k) / seg) * (Math.PI / 4));
    offs[seg + 1 + lines + k] = Math.tan((k / seg) * (Math.PI / 4));
    base[k] = -1;
    base[seg + 1 + lines + k] = 1;
  }
  for (let k = 1; k <= lines; k++) base[seg + k] = (2 * k) / (lines + 1) - 1;

  const vertsPerFace = count1D * count1D;
  const quadsPerFace = (count1D - 1) * (count1D - 1);
  const positions = new Float32Array(6 * vertsPerFace * 3);
  const normals = new Float32Array(6 * vertsPerFace * 3);
  const indices = new Uint32Array(6 * quadsPerFace * 6);

  let vOffset = 0;
  let iOffset = 0;

  for (const face of FACES) {
    const { u, v, n } = FACE_BASIS[face];
    const iu = axisExtent(u, hx, hy, hz) - r;
    const iv = axisExtent(v, hx, hy, hz) - r;
    const inN = axisExtent(n, hx, hy, hz) - r;
    const baseVertex = vOffset;

    for (let j = 0; j < count1D; j++) {
      const bv = base[j] * iv;
      const ov = offs[j];
      for (let i = 0; i < count1D; i++) {
        const bu = base[i] * iu;
        const ou = offs[i];

        const dx = ou * u[0] + ov * v[0] + n[0];
        const dy = ou * u[1] + ov * v[1] + n[1];
        const dz = ou * u[2] + ov * v[2] + n[2];
        const invLen = 1 / Math.hypot(dx, dy, dz);
        const nx = dx * invLen;
        const ny = dy * invLen;
        const nz = dz * invLen;

        const bx = bu * u[0] + bv * v[0] + inN * n[0];
        const by = bu * u[1] + bv * v[1] + inN * n[1];
        const bz = bu * u[2] + bv * v[2] + inN * n[2];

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

/** Simple 12-triangle sharp rectangular box centred at the origin, for exact raycast picking. */
function buildPickBox(hx: number, hy: number, hz: number): PickMeshData {
  const positions: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  for (const face of FACES) {
    const { u, v, n } = FACE_BASIS[face];
    const hu = axisExtent(u, hx, hy, hz);
    const hv = axisExtent(v, hx, hy, hz);
    const hn = axisExtent(n, hx, hy, hz);
    const corners: readonly [number, number][] = [
      [-hu, -hv],
      [hu, -hv],
      [hu, hv],
      [-hu, hv],
    ];
    for (const [cu, cv] of corners) {
      positions.push(
        cu * u[0] + cv * v[0] + hn * n[0],
        cu * u[1] + cv * v[1] + hn * n[1],
        cu * u[2] + cv * v[2] + hn * n[2],
      );
    }
    indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
    vOff += 4;
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

/**
 * Rounded-rectangle vinyl sticker on `face` of a piece with body half-extents `(hx, hy, hz)` and
 * pitch half-extents `(px, py, pz)`, preserving an exact uniform black margin from the cubie seam
 * on every aspect ratio (1×1, 3×1, 3×3, etc.).
 */
export function buildRoundedSticker(
  face: FaceId,
  hx: number,
  hy: number,
  hz: number,
  px: number,
  py: number,
  pz: number,
  marginFromPitch: number,
  stickerRadius: number,
  lift: number,
  cornerSegs = 8,
): StickerMeshData {
  const { u, v, n } = FACE_BASIS[face];
  const pu = axisExtent(u, px, py, pz);
  const pv = axisExtent(v, px, py, pz);
  const hn = axisExtent(n, hx, hy, hz);

  const su = Math.max(pu - marginFromPitch, pu * 0.35);
  const sv = Math.max(pv - marginFromPitch, pv * 0.35);
  const r = stickerCorner(2 * su, 2 * sv, stickerRadius);
  const iu = su - r;
  const iv = sv - r;

  const pts2D: [number, number][] = [];
  const dir2D: [number, number][] = [];
  const corners: readonly [number, number, number][] = [
    [iu, iv, 0],
    [-iu, iv, Math.PI / 2],
    [-iu, -iv, Math.PI],
    [iu, -iv, (3 * Math.PI) / 2],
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
  const topZ = hn + lift;
  const baseZ = hn - lift * 0.12;

  const to3 = (lu: number, lv: number, ln: number): [number, number, number] => [
    lu * u[0] + lv * v[0] + ln * n[0],
    lu * u[1] + lv * v[1] + ln * n[1],
    lu * u[2] + lv * v[2] + ln * n[2],
  ];

  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];

  // 1. Flat top face (triangle fan from centre).
  pos.push(...to3(0, 0, topZ));
  nrm.push(n[0], n[1], n[2]);
  for (let i = 0; i < m; i++) {
    pos.push(...to3(pts2D[i][0], pts2D[i][1], topZ));
    nrm.push(n[0], n[1], n[2]);
  }
  for (let i = 0; i < m; i++) {
    idx.push(0, 1 + i, 1 + ((i + 1) % m));
  }

  // 2. Bevelled vinyl skirt tucked flush into the flat plastic face.
  const skirtTopStart = pos.length / 3;
  for (let i = 0; i < m; i++) {
    const [lu, lv] = pts2D[i];
    const [du, dv] = dir2D[i];
    const snx = du * u[0] + dv * v[0] + 0.55 * n[0];
    const sny = du * u[1] + dv * v[1] + 0.55 * n[1];
    const snz = du * u[2] + dv * v[2] + 0.55 * n[2];
    const sLen = 1 / Math.hypot(snx, sny, snz);

    pos.push(...to3(lu, lv, topZ));
    nrm.push(snx * sLen, sny * sLen, snz * sLen);
    pos.push(...to3(lu + du * skirtOut, lv + dv * skirtOut, baseZ));
    nrm.push(snx * sLen, sny * sLen, snz * sLen);
  }
  for (let i = 0; i < m; i++) {
    const next = (i + 1) % m;
    const t0 = skirtTopStart + 2 * i;
    const b0 = t0 + 1;
    const t1 = skirtTopStart + 2 * next;
    const b1 = t1 + 1;
    idx.push(t0, b0, b1, t0, b1, t1);
  }

  void FACE_NORMAL[face];

  return {
    face,
    positions: new Float32Array(pos),
    normals: new Float32Array(nrm),
    indices: new Uint32Array(idx),
  };
}

/**
 * The same sticker as `buildRoundedSticker`, as a grid instead of a fan, so that it can be bent: `lines` extra grid lines run
 * across it each way. The outline is a rounded rectangle; the grid's rim follows it. The skirt below the rim reaches into the body.
 */
export function buildRoundedStickerSheet(
  face: FaceId,
  [hx, hy, hz]: Vec3,
  [px, py, pz]: Vec3,
  { margin, radius, lift, cornerSegs, lines }: { margin: number; radius: number; lift: number; cornerSegs: number; lines: number },
): BodyMeshData {
  const { u, v, n } = FACE_BASIS[face];
  const su = axisExtent(u, px, py, pz) - margin;
  const sv = axisExtent(v, px, py, pz) - margin;
  const r = stickerCorner(2 * su, 2 * sv, radius);
  const hn = axisExtent(n, hx, hy, hz);

  // Outline: every corner's arc, then points along the straight side to the next corner.
  const rim: { p: readonly [number, number]; d: readonly [number, number] }[] = [];
  const corners = [
    [su - r, sv - r],
    [r - su, sv - r],
    [r - su, r - sv],
    [su - r, r - sv],
  ] as const;
  corners.forEach(([cu, cv], c) => {
    for (let k = 0; k <= cornerSegs; k++) {
      const a = (c + k / cornerSegs) * (Math.PI / 2);
      const d = [Math.cos(a), Math.sin(a)] as const;
      rim.push({ p: [cu + r * d[0], cv + r * d[1]], d });
    }
    const [from, d] = [rim[rim.length - 1].p, rim[rim.length - 1].d];
    const [nu, nv] = corners[(c + 1) % 4];
    const to = [nu + r * d[0], nv + r * d[1]];
    for (let k = 1; k <= lines; k++) {
      const t = k / (lines + 1);
      rim.push({ p: [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])], d });
    }
  });

  const m = rim.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const push = (a: number, b: number, h: number, nu: number, nv: number, nn: number) => {
    const l = Math.hypot(nu, nv, nn);
    for (let i = 0; i < 3; i++) positions.push(a * u[i] + b * v[i] + h * n[i]);
    for (let i = 0; i < 3; i++) normals.push((nu * u[i] + nv * v[i] + nn * n[i]) / l);
  };
  // Top: rings from the rim to the middle.
  const rings = lines + 1;
  push(0, 0, hn + lift, 0, 0, 1);
  for (let k = 1; k <= rings; k++) for (const { p } of rim) push((p[0] * k) / rings, (p[1] * k) / rings, hn + lift, 0, 0, 1);
  const at = (k: number, i: number) => 1 + (k - 1) * m + (i % m);
  for (let i = 0; i < m; i++) {
    indices.push(0, at(1, i), at(1, i + 1));
    for (let k = 1; k < rings; k++) indices.push(at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i), at(k + 1, i + 1), at(k, i + 1));
  }
  // Skirt.
  const skirt = 1 + rings * m;
  for (const { p, d } of rim) {
    push(p[0], p[1], hn + lift, d[0], d[1], 0.55);
    push(p[0] + d[0] * lift * 0.35, p[1] + d[1] * lift * 0.35, hn - lift * 0.12, d[0], d[1], 0.55);
  }
  for (let i = 0; i < m; i++) {
    const [a, b] = [skirt + 2 * i, skirt + 2 * ((i + 1) % m)];
    indices.push(a, a + 1, b + 1, a, b + 1, b);
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
}

/** Border beside the stickers of a puzzle, in cubies. */
export const marginOf = ({ spec }: CuboidModel): number =>
  stickerMarginOf(Math.max(...Object.values(spec.widths).map((w) => w.reduce((a, b) => a + b, 0))));

export function buildCuboidGeometry(model: CuboidModel, rounded = true): CuboidGeometry {
  const halfUnit = model.halfUnitScale;
  const cubiePitch = halfUnit * 2;
  const gap = LOOK.cubieGap * cubiePitch;
  const look: CuboidLook = { ...LOOK, ...model.spec.look };
  const cornerRadius = (rounded ? look.cornerRadius : 0.015) * cubiePitch;
  const stickerMargin = (look.stickerMargin ?? marginOf(model)) * cubiePitch;
  const stickerRadius = look.stickerRadius * cubiePitch;
  const stickerLift = LOOK.stickerLift * cubiePitch;

  // Use slightly lighter tessellation on large piece counts so tall 3×3×15/17 towers stay 60fps on mobile.
  const seg = rounded ? (model.pieces.length > 110 ? 3 : model.pieces.length > 85 ? 4 : 5) : 1;
  const stickerSegs = model.pieces.length > 110 ? 5 : model.pieces.length > 85 ? 6 : 8;

  const shapes = new Map<string, PieceShapeGeometry>();
  for (const p of model.pieces) {
    const size = drawnSize(model, p);
    const key = shapeKey(model, p);
    if (shapes.has(key)) continue;

    const px = size[0] * halfUnit * 0.5;
    const py = size[1] * halfUnit * 0.5;
    const pz = size[2] * halfUnit * 0.5;
    const hx = px - gap * 0.5;
    const hy = py - gap * 0.5;
    const hz = pz - gap * 0.5;

    const c = p.circle;
    const home = drawnBox(model, p.homeBox);
    const at = boxCenter(home);
    const middle: Vec3 = [at[0] * halfUnit, at[1] * halfUnit, at[2] * halfUnit];
    // The parts of a piece beside a circle, with the layers as thick as they are drawn.
    const high = (q: PrismPart): number => (FACE_AXIS[q.face].axis === 'Y' ? (model.spec.layerHeight ?? 1) : 1);
    const parts = c?.parts.map((q) => ({ ...q, from: q.from * high(q), to: q.to * high(q) })) ?? [];
    const rho = (model.spec.circles?.rho ?? 0) * cubiePitch;
    const prisms = { unit: halfUnit, rho, gap, cornerRadius, seg };
    const body = parts.length ? buildPrisms(parts, prisms, middle) : buildRoundedBox(hx, hy, hz, cornerRadius, seg);
    const pick = parts.length ? buildPickPrisms(parts, prisms, middle) : buildPickBox(px, py, pz);
    const stickers = {} as Record<FaceId, StickerMeshData>;
    for (const f of FACES) {
      stickers[f] = buildRoundedSticker(
        f,
        hx,
        hy,
        hz,
        px,
        py,
        pz,
        stickerMargin,
        stickerRadius,
        stickerLift,
        stickerSegs,
      );
    }
    c?.stickerDisc.forEach((disc, i) => {
      if (!disc) return;
      const { face } = p.stickers[i];
      // The surface the sticker lies on: the end of the part that points there.
      const reach = Math.max(...parts.filter((q) => q.face === face).map((q) => q.to));
      const [u, v] = sideAxes(face);
      stickers[face] = buildCircleSticker(
        face,
        [home[2 * u], home[2 * u + 1], home[2 * v], home[2 * v + 1]],
        disc,
        reach * halfUnit - gap / 2,
        { unit: halfUnit, rho, margin: stickerMargin, radius: Math.min(stickerRadius, CIRCLE_STICKER_RADIUS * cubiePitch), lift: stickerLift, seg: stickerSegs },
        middle,
      );
    });
    shapes.set(key, {
      key,
      size,
      halfBody: [hx, hy, hz],
      cornerRadius,
      body,
      pick,
      stickers,
    });
  }

  let core: BodyMeshData | null = null;
  if (model.coreBox) {
    const [x0, x1, y0, y1, z0, z1] = model.coreBox;
    const chx = Math.max(0.05, ((x1 - x0) * halfUnit) * 0.48);
    const chy = Math.max(0.05, ((y1 - y0) * halfUnit) * 0.48);
    const chz = Math.max(0.05, ((z1 - z0) * halfUnit) * 0.48);
    core = buildRoundedBox(chx, chy, chz, Math.min(chx, chy, chz) * 0.14, 3);
  }

  return {
    shapes,
    core,
    cubiePitch,
    cornerRadius,
    stickerMargin,
    stickerRadius,
    stickerLift,
  };
}
