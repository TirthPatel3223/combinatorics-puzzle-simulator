import type { CuboidSpec } from './catalog';
import { type CirclePieceInfo, buildFreeCircleModel, buildLockedCircleModel, buildStemModel } from './circles';
import {
  AXES,
  AXIS_INDEX,
  type AxisId,
  type Box6,
  FACE_AXIS,
  FACES,
  type FaceId,
  type Vec3,
  boxSize,
} from './geometry';
import { drawnCoord } from './proportions';

export interface CuboidSticker {
  /** Local face on the piece in its solved orientation (+Y, -Y, +X, -X, +Z, -Z). */
  readonly face: FaceId;
  /** Solved face color id (equals `face` in solved state). */
  readonly color: FaceId;
  /** Coloured strips along some sides of the sticker (`framed` models). `side` is the direction in which the strip lies. */
  readonly strips?: readonly { readonly side: FaceId; readonly color: FaceId }[];
}

/** A sticker on a side of a piece that the solved puzzle hides. */
export interface InnerSticker {
  readonly face: FaceId;
  /** One colour, or two that meet on the diagonal. Each colour lies on the side that its face is on. */
  readonly colors: readonly [FaceId] | readonly [FaceId, FaceId];
  /** Only the part outside the circle. */
  readonly ring?: boolean;
}

export interface CuboidPieceDef {
  readonly id: number;
  readonly homeBox: Box6;
  readonly homeCenter: Vec3;
  /** Exact integer size [sx, sy, sz] in doubled cubie units (e.g. [2,2,2] for 1×1×1, [6,6,6] for 3×3×3). */
  readonly size: Vec3;
  readonly stickers: readonly CuboidSticker[];
  /** Grid index along each axis in solved state. */
  readonly gridIdx: readonly [number, number, number];
  /** Only on cuboids with circles. */
  readonly circle?: CirclePieceInfo;
  /** Only where `circles.innerStickers` is set. They never count for whether the puzzle is solved. */
  readonly inner?: readonly InnerSticker[];
}

export interface CuboidModel {
  readonly spec: CuboidSpec;
  /** Layer intervals [start, end] in exact doubled coordinates per axis. */
  readonly intervals: Readonly<Record<AxisId, readonly (readonly [number, number])[]>>;
  /** Internal cut plane coordinates in exact doubled units per axis (strictly ascending). */
  readonly cuts: Readonly<Record<AxisId, readonly number[]>>;
  /** Overall solved bounding box [x0, x1, y0, y1, z0, z1] in doubled coordinates. */
  readonly bounds: Box6;
  /** Whether 90° quarter turns are allowed on each axis. */
  readonly quarterAllowed: Readonly<Record<AxisId, boolean>>;
  /** All rendered pieces (excludes strictly-hidden invariant interior core cells). */
  readonly pieces: readonly CuboidPieceDef[];
  /** Total sticker count across all 6 faces. */
  readonly totalStickers: number;
  /** Scale factor: 1 doubled coordinate unit (after `drawnBox`) -> Three.js world units. */
  readonly halfUnitScale: number;
  /** Optional dark inner core box [x0, x1, y0, y1, z0, z1] in doubled coords if interior cells were omitted. */
  readonly coreBox: Box6 | null;
  /** Set of solved homeBox keys for fast solved-state verification. */
  readonly homeBoxKeys: ReadonlySet<string>;
  /** Solved exterior faces per homeBox key (exact for both convex cuboids and non-convex multi-cap mods). */
  readonly exteriorFacesByBoxKey: ReadonlyMap<string, ReadonlySet<FaceId>>;
}

export function boxKey(b: Box6): string {
  return `${b[0]},${b[1]},${b[2]},${b[3]},${b[4]},${b[5]}`;
}

/** A box of the engine as it is drawn: the same, but for the thicker outer layers of the big cubes and the flat ones of the Super
 * 3×3×4. Still in doubled units. */
export function drawnBox(model: Pick<CuboidModel, 'spec' | 'bounds'>, box: Box6): Box6 {
  const h = model.spec.layerHeight;
  if (h) return [box[0], box[1], box[2] * h, box[3] * h, box[4], box[5]];
  const outer = model.spec.outerLayer ?? 1;
  if (outer === 1) return box;
  const at = (c: number) => drawnCoord(c, model.bounds[1], outer);
  return [at(box[0]), at(box[1]), at(box[2]), at(box[3]), at(box[4]), at(box[5])];
}

function buildIntervals(widths: readonly number[], shiftDoubled = 0): readonly (readonly [number, number])[] {
  const totalCubies = widths.reduce((a, b) => a + b, 0);
  // In doubled coordinates, total span is 2 * totalCubies, so centered start is -totalCubies.
  let cur = -totalCubies + shiftDoubled;
  const out: [number, number][] = [];
  for (const w of widths) {
    const next = cur + 2 * w;
    out.push([cur, next]);
    cur = next;
  }
  return out;
}

function widthsEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function computeQuarterAllowed(spec: CuboidSpec): Readonly<Record<AxisId, boolean>> {
  if (spec.rule === 'tower' || spec.rule === 'extended') {
    return { X: true, Y: true, Z: true };
  }
  const { X, Y, Z } = spec.widths;
  const shiftY = spec.shiftY ?? 0;
  if (spec.rule === 'domino') {
    return {
      X: shiftY === 0 && widthsEqual(Y, Z),
      Y: widthsEqual(X, Z),
      Z: shiftY === 0 && widthsEqual(X, Y),
    };
  }
  // 'brick': axis allows 90° iff its two perpendicular layer counts share the same parity.
  return {
    X: Y.length % 2 === Z.length % 2,
    Y: X.length % 2 === Z.length % 2,
    Z: X.length % 2 === Y.length % 2,
  };
}

export function computeScale(bounds: Box6, pillow = 1): number {
  // Auto-scale so every cuboid — from a tiny 2×2×1 floppy to a towering 3×3×17 or 3×5×7 Extended
  // (7×9×11) — fills the 3D stage at a comfortable, consistent apparent radius (~1.15–1.35 units).
  const spanX = (bounds[1] - bounds[0]) / 2;
  const spanY = (bounds[3] - bounds[2]) / 2;
  const spanZ = (bounds[5] - bounds[4]) / 2;
  // The corners of a pillowed cube are not out at the corners of its box.
  const diag = Math.hypot(spanX, spanY, spanZ) * pillow;
  const maxSpan = Math.max(spanX, spanY, spanZ);
  // Balance diagonal and maximum extent so tall thin towers (3×3×17, 2×2×7) don't clip vertically
  // while flat floppies (1×3×3) still feel substantial.
  const effectiveRadius = Math.max(diag * 0.5, maxSpan * 0.54);
  const targetRadius = 1.24;
  // Convert: 1 cubie unit = 2 doubled units -> halfUnitScale maps 1 doubled unit to world units.
  const cubieScale = targetRadius / Math.max(effectiveRadius, 1.35);
  return cubieScale * 0.5;
}

function buildCapFacesModel(spec: CuboidSpec): CuboidModel {
  const capSet = new Set<FaceId>(spec.capFaces!);
  const coreIv: readonly (readonly [number, number])[] = [
    [-3, -1],
    [-1, 1],
    [1, 3],
  ];

  const axisIntervals = (neg: FaceId, pos: FaceId): readonly (readonly [number, number])[] => [
    ...(capSet.has(neg) ? ([[-5, -3]] as const) : []),
    ...coreIv,
    ...(capSet.has(pos) ? ([[3, 5]] as const) : []),
  ];
  const axisCuts = (neg: FaceId, pos: FaceId): readonly number[] => [
    ...(capSet.has(neg) ? [-3] : []),
    -1,
    1,
    ...(capSet.has(pos) ? [3] : []),
  ];

  const intervals: Record<AxisId, readonly (readonly [number, number])[]> = {
    X: axisIntervals('L', 'R'),
    Y: axisIntervals('D', 'U'),
    Z: axisIntervals('B', 'F'),
  };
  const cuts: Record<AxisId, readonly number[]> = {
    X: axisCuts('L', 'R'),
    Y: axisCuts('D', 'U'),
    Z: axisCuts('B', 'F'),
  };
  const bounds: Box6 = [
    capSet.has('L') ? -5 : -3,
    capSet.has('R') ? 5 : 3,
    capSet.has('D') ? -5 : -3,
    capSet.has('U') ? 5 : 3,
    capSet.has('B') ? -5 : -3,
    capSet.has('F') ? 5 : 3,
  ];

  const pieces: CuboidPieceDef[] = [];
  const homeBoxKeys = new Set<string>();
  const exteriorFacesByBoxKey = new Map<string, Set<FaceId>>();
  let totalStickers = 0;

  const pushPiece = (homeBox: Box6, stickers: CuboidSticker[], gridIdx: readonly [number, number, number]) => {
    const key = boxKey(homeBox);
    homeBoxKeys.add(key);
    exteriorFacesByBoxKey.set(key, new Set(stickers.map((s) => s.face)));
    totalStickers += stickers.length;
    pieces.push({
      id: pieces.length,
      homeBox,
      homeCenter: [(homeBox[0] + homeBox[1]) / 2, (homeBox[2] + homeBox[3]) / 2, (homeBox[4] + homeBox[5]) / 2],
      size: boxSize(homeBox),
      stickers,
      gridIdx,
    });
  };

  // 1. 26 exterior pieces of the central 3×3×3 core (omitting only the hidden center cell [-1,+1]^3).
  for (let ix = 0; ix < 3; ix++) {
    const [x0, x1] = coreIv[ix];
    for (let iy = 0; iy < 3; iy++) {
      const [y0, y1] = coreIv[iy];
      for (let iz = 0; iz < 3; iz++) {
        if (ix === 1 && iy === 1 && iz === 1) continue;
        const [z0, z1] = coreIv[iz];
        const stickers: CuboidSticker[] = [];
        if (iy === 2 && !capSet.has('U')) stickers.push({ face: 'U', color: 'U' });
        if (iy === 0 && !capSet.has('D')) stickers.push({ face: 'D', color: 'D' });
        if (ix === 2 && !capSet.has('R')) stickers.push({ face: 'R', color: 'R' });
        if (ix === 0 && !capSet.has('L')) stickers.push({ face: 'L', color: 'L' });
        if (iz === 2 && !capSet.has('F')) stickers.push({ face: 'F', color: 'F' });
        if (iz === 0 && !capSet.has('B')) stickers.push({ face: 'B', color: 'B' });
        pushPiece([x0, x1, y0, y1, z0, z1], stickers, [ix, iy, iz]);
      }
    }
  }

  // 2. 9-piece 3×3×1 cap layer on every face listed in `spec.capFaces`.
  for (const capFace of spec.capFaces!) {
    const { axis, sign } = FACE_AXIS[capFace];
    const ai = AXIS_INDEX[axis];
    const ui = ((ai + 1) % 3) as 0 | 1 | 2;
    const vi = ((ai + 2) % 3) as 0 | 1 | 2;
    const capSpan: readonly [number, number] = sign === 1 ? [3, 5] : [-5, -3];

    for (let iu = 0; iu < 3; iu++) {
      const uSpan = coreIv[iu];
      for (let iv = 0; iv < 3; iv++) {
        const vSpan = coreIv[iv];
        const b: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
        b[ai * 2] = capSpan[0];
        b[ai * 2 + 1] = capSpan[1];
        b[ui * 2] = uSpan[0];
        b[ui * 2 + 1] = uSpan[1];
        b[vi * 2] = vSpan[0];
        b[vi * 2 + 1] = vSpan[1];

        const stickers: CuboidSticker[] = [{ face: capFace, color: capFace }];
        // Perimeter sides of the 3×3 cap carry the adjacent face color (never covered by other caps!).
        if (axis !== 'X') {
          if (b[1] === 3) stickers.push({ face: 'R', color: 'R' });
          if (b[0] === -3) stickers.push({ face: 'L', color: 'L' });
        }
        if (axis !== 'Y') {
          if (b[3] === 3) stickers.push({ face: 'U', color: 'U' });
          if (b[2] === -3) stickers.push({ face: 'D', color: 'D' });
        }
        if (axis !== 'Z') {
          if (b[5] === 3) stickers.push({ face: 'F', color: 'F' });
          if (b[4] === -3) stickers.push({ face: 'B', color: 'B' });
        }
        pushPiece(b, stickers, [iu, iv, sign === 1 ? 4 : -1]);
      }
    }
  }

  return {
    spec,
    intervals,
    cuts,
    bounds,
    quarterAllowed: { X: true, Y: true, Z: true },
    pieces,
    totalStickers,
    halfUnitScale: computeScale(bounds),
    coreBox: [-1, 1, -1, 1, -1, 1],
    homeBoxKeys,
    exteriorFacesByBoxKey,
  };
}

/**
 * The strips of the TomZ Super 4×4×6, read off the shop photograph. On an end, a sticker points at the nearest edges of the puzzle. On
 * a side it points at the left or right edge, whichever is nearer, and at the top or bottom one if that is the nearest of all. Only the
 * two middle stickers of the outermost layers point at nothing but their end.
 */
function frameStickers(model: CuboidModel): CuboidModel {
  const b = model.bounds;
  const at: Record<FaceId, (h: Box6) => number> = {
    U: (h) => (b[3] - h[3]) / 2,
    D: (h) => (h[2] - b[2]) / 2,
    R: (h) => (b[1] - h[1]) / 2,
    L: (h) => (h[0] - b[0]) / 2,
    F: (h) => (b[5] - h[5]) / 2,
    B: (h) => (h[4] - b[4]) / 2,
  };
  const strips = (h: Box6, face: FaceId) => {
    const sides = FACES.filter((f) => FACE_AXIS[f].axis !== FACE_AXIS[face].axis);
    const depth = Math.min(...sides.map((f) => at[f](h)));
    return sides
      .filter((f) => {
        const d = at[f](h);
        if (FACE_AXIS[face].axis === 'Y') return d === depth;
        // On a side face: strips to the left or right half, except on the outermost layers' middle cells.
        if (FACE_AXIS[f].axis === 'Y') return d === depth;
        const end = Math.min(at.U(h), at.D(h));
        return d < 2 && (end > 0 || d === 0);
      })
      .map((f) => ({ side: f, color: f }));
  };
  return {
    ...model,
    pieces: model.pieces.map((p) => ({ ...p, stickers: p.stickers.map((s) => ({ ...s, strips: strips(p.homeBox, s.face) })) })),
  };
}

export function buildCuboidModel(spec: CuboidSpec): CuboidModel {
  if (spec.circles) {
    if (spec.circles.style === 'free') return buildFreeCircleModel(spec, computeScale);
    const plain = { ...buildCuboidModel({ ...spec, circles: undefined }), spec };
    return spec.circles.style === 'stem' ? buildStemModel(spec, plain) : buildLockedCircleModel(spec, plain);
  }
  if (spec.framed) return { ...frameStickers(buildCuboidModel({ ...spec, framed: undefined })), spec };
  if (spec.capFaces && spec.capFaces.length > 0) {
    return buildCapFacesModel(spec);
  }

  const shiftY = spec.shiftY ?? 0;
  const intervals: Record<AxisId, readonly (readonly [number, number])[]> = {
    X: buildIntervals(spec.widths.X, 0),
    Y: buildIntervals(spec.widths.Y, shiftY),
    Z: buildIntervals(spec.widths.Z, 0),
  };

  const cuts: Record<AxisId, readonly number[]> = {
    X:
      spec.splitStyle === 'split-centers-9'
        ? [-3, -1, 1, 3]
        : intervals.X.slice(0, -1).map((iv) => iv[1]),
    Y: intervals.Y.slice(0, -1).map((iv) => iv[1]),
    Z:
      spec.splitStyle === 'split-centers-9'
        ? [-3, -1, 1, 3]
        : intervals.Z.slice(0, -1).map((iv) => iv[1]),
  };

  const bounds: Box6 = [
    intervals.X[0][0],
    intervals.X[intervals.X.length - 1][1],
    intervals.Y[0][0],
    intervals.Y[intervals.Y.length - 1][1],
    intervals.Z[0][0],
    intervals.Z[intervals.Z.length - 1][1],
  ];

  const quarterAllowed = computeQuarterAllowed(spec);

  // Minimum face distance from origin (0,0,0) across all 6 faces defines the largest inscribed
  // cube [-minFaceDist, +minFaceDist]^3 invariant under all orthogonal turns. Any strictly-interior
  // piece inside [-innerLimit, +innerLimit]^3 can never be exposed to the outside world.
  const minFaceDist = Math.min(-bounds[0], bounds[1], -bounds[2], bounds[3], -bounds[4], bounds[5]);
  const innerLimit = minFaceDist - 2;

  const nx = intervals.X.length;
  const ny = intervals.Y.length;
  const nz = intervals.Z.length;
  const splitStyle = spec.splitStyle;
  // Half-width of the middle 3×3 core band for Roadblock V1/V2 (`M = 2` on 3×3×5, `M = 3` on 3×3×7).
  const roadblockMid = (bounds[1] - bounds[0]) / 6;

  const pieces: CuboidPieceDef[] = [];
  const homeBoxKeys = new Set<string>();
  const exteriorFacesByBoxKey = new Map<string, Set<FaceId>>();
  let totalStickers = 0;
  let omittedInterior = false;
  let coreMinX = Infinity;
  let coreMaxX = -Infinity;
  let coreMinY = Infinity;
  let coreMaxY = -Infinity;
  let coreMinZ = Infinity;
  let coreMaxZ = -Infinity;

  const emitBox = (homeBox: Box6, gridIdx: readonly [number, number, number]) => {
    const [x0, x1, y0, y1, z0, z1] = homeBox;
    const stickers: CuboidSticker[] = [];
    if (y1 === bounds[3]) stickers.push({ face: 'U', color: 'U' });
    if (y0 === bounds[2]) stickers.push({ face: 'D', color: 'D' });
    if (x1 === bounds[1]) stickers.push({ face: 'R', color: 'R' });
    if (x0 === bounds[0]) stickers.push({ face: 'L', color: 'L' });
    if (z1 === bounds[5]) stickers.push({ face: 'F', color: 'F' });
    if (z0 === bounds[4]) stickers.push({ face: 'B', color: 'B' });

    const key = boxKey(homeBox);
    totalStickers += stickers.length;
    homeBoxKeys.add(key);
    exteriorFacesByBoxKey.set(key, new Set(stickers.map((s) => s.face)));
    pieces.push({
      id: pieces.length,
      homeBox,
      homeCenter: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      size: boxSize(homeBox),
      stickers,
      gridIdx,
    });
  };

  for (let ix = 0; ix < nx; ix++) {
    const [x0, x1] = intervals.X[ix];
    for (let iy = 0; iy < ny; iy++) {
      const [y0, y1] = intervals.Y[iy];
      for (let iz = 0; iz < nz; iz++) {
        const [z0, z1] = intervals.Z[iz];
        const isExterior =
          ix === 0 || ix === nx - 1 || iy === 0 || iy === ny - 1 || iz === 0 || iz === nz - 1;
        const maxAbs = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1), Math.abs(z0), Math.abs(z1));

        // Skip strictly-hidden pieces that stay permanently buried inside the invariant inscribed core.
        // For `brick` puzzles, keep all interior pieces so exact axis-center and face-connectivity
        // checks see every core block (at most 1–4 extra cells even on 4×5×6 and 3×5×7).
        if (spec.rule !== 'brick' && !isExterior && innerLimit >= 1 && maxAbs <= innerLimit) {
          omittedInterior = true;
          coreMinX = Math.min(coreMinX, x0);
          coreMaxX = Math.max(coreMaxX, x1);
          coreMinY = Math.min(coreMinY, y0);
          coreMaxY = Math.max(coreMaxY, y1);
          coreMinZ = Math.min(coreMinZ, z0);
          coreMaxZ = Math.max(coreMaxZ, z1);
          continue;
        }

        // Split Style 1: WitEden 3×3×9 II — U and D centers split along X into 3 thin strips (x = ±1).
        if (splitStyle === 'split-centers-9' && ix === 1 && iz === 1 && (iy === 0 || iy === ny - 1)) {
          emitBox([-3, -1, y0, y1, z0, z1], [ix, iy, iz]);
          emitBox([-1, 1, y0, y1, z0, z1], [ix, iy, iz]);
          emitBox([1, 3, y0, y1, z0, z1], [ix, iy, iz]);
          continue;
        }

        // Split Style 2: WitEden 3×3×10..17 II — the 4 equatorial edges of the middle 3-tall band
        // (y ∈ [-3, +3]) are rotated 90° and split into 3 thin slabs along Z.
        if (
          splitStyle === 'rotated-mid-3' &&
          y0 === -3 &&
          y1 === 3 &&
          (ix === 0 || ix === nx - 1) &&
          (iz === 0 || iz === nz - 1)
        ) {
          emitBox([x0, x1, y0, y1, z0, z0 + 2], [ix, iy, iz]);
          emitBox([x0, x1, y0, y1, z0 + 2, z0 + 4], [ix, iy, iz]);
          emitBox([x0, x1, y0, y1, z0 + 4, z1], [ix, iy, iz]);
          continue;
        }

        // Split Style 3: Cube4You Roadblock 3×3×5 / 3×3×7 V1 — the 4 top U edges are fused into
        // solid unmodified 3×3 edges [M, 3M], roadblocking U (and 2U on 3×3×7) at solved state!
        if (splitStyle === 'roadblock-v1' && (ix === 1) !== (iz === 1) && y0 >= roadblockMid) {
          if (y1 === bounds[3]) {
            emitBox([x0, x1, roadblockMid, bounds[3], z0, z1], [ix, iy, iz]);
          }
          continue;
        }

        // Split Style 4: Cube4You Roadblock 3×3×5 / 3×3×7 V2 — all 4 equatorial E edges are split
        // perpendicular to Y in C4 pinwheel symmetry (FR & BL along Z; BR & FL along X).
        if (
          splitStyle === 'roadblock-v2' &&
          y0 === -roadblockMid &&
          y1 === roadblockMid &&
          (ix === 0 || ix === nx - 1) &&
          (iz === 0 || iz === nz - 1)
        ) {
          const splitAlongZ = (ix === nx - 1 && iz === nz - 1) || (ix === 0 && iz === 0);
          for (let k = 0; k < roadblockMid; k++) {
            if (splitAlongZ) {
              emitBox([x0, x1, y0, y1, z0 + 2 * k, z0 + 2 * (k + 1)], [ix, iy, iz]);
            } else {
              emitBox([x0 + 2 * k, x0 + 2 * (k + 1), y0, y1, z0, z1], [ix, iy, iz]);
            }
          }
          continue;
        }

        emitBox([x0, x1, y0, y1, z0, z1], [ix, iy, iz]);
      }
    }
  }

  let coreBox: Box6 | null = omittedInterior
    ? [coreMinX, coreMaxX, coreMinY, coreMaxY, coreMinZ, coreMaxZ]
    : null;
  // On WitEden 3×3×9 II, clamp the dark inner core to [-3,+3]^3 so 90° inner 2R/2L turns never clip it.
  if (splitStyle === 'split-centers-9') {
    coreBox = [-3, 3, -3, 3, -3, 3];
  }

  // Sanity: keep AXES, AXIS_INDEX, FACES referenced cleanly for type exports.
  void AXES;
  void AXIS_INDEX;
  void FACES;

  return {
    spec,
    intervals,
    cuts,
    bounds,
    quarterAllowed,
    pieces,
    totalStickers,
    halfUnitScale: computeScale(drawnBox({ spec, bounds }, bounds), spec.shape?.pillow),
    coreBox,
    homeBoxKeys,
    exteriorFacesByBoxKey,
  };
}
