import { type Vec3 } from '../puzzle/vec';
import {
  type FaceId,
  FACE_ORDER,
  PUPPET_VARIANTS,
  type PuppetVariantId,
  R_SPHERE,
} from './config';

export type PuppetPieceKind =
  | 'main_block'
  | 'big_block'
  | 'l_block'
  | 'antipodal_block'
  | 'small_corner'
  | 'edge'
  | 'center';

export interface PuppetVoxelBox {
  readonly ix: number;
  readonly iy: number;
  readonly iz: number;
  readonly min: Vec3;
  readonly max: Vec3;
  /** True when the voxel lies outside the inner 3x3x3 and is carved by ||p - C|| >= R_SPHERE. */
  readonly carveSphere: boolean;
}

export interface PuppetStickerDef {
  readonly face: FaceId;
  readonly normal: Vec3;
  /** 2D outline in planeBasis(origin, normal), or directly 3D polygon vertices (CCW from outside). */
  readonly verts3d: readonly Vec3[];
  /** Per-edge flags: true when that edge lies on the cube outer rim (|x|=1, |y|=1, |z|=1). */
  readonly outerRimEdges: readonly boolean[];
  /** True when this sticker sits on an exterior [-1, 1]^3 face (not hidden inside when solved). */
  readonly exterior: boolean;
}

export interface PuppetPiece {
  readonly id: number;
  readonly name: string;
  readonly kind: PuppetPieceKind;
  readonly boxes: readonly PuppetVoxelBox[];
  /** Distinct integer layer coordinates (lx, ly, lz) in {-1, 0, +1}^3 occupied by this piece. */
  readonly homeLayers: readonly Vec3[];
  /** Dense interior sample points (world coords in solved state, inset from box faces & sphere). */
  readonly samples: readonly Vec3[];
  /** Centroid of the piece's sample points (world coords in solved state). */
  readonly centroid: Vec3;
  /** Bounding radius around `centroid` for fast AABB/sphere reject. */
  readonly radius: number;
  readonly stickers: readonly PuppetStickerDef[];
  /** Prototype group key so identical geometries (up to rotation) can share mesh building if desired. */
  readonly slot: string;
}

export const FACE_NORMALS: Readonly<Record<FaceId, Vec3>> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

function voxelBounds(ix: number, iy: number, iz: number): { min: Vec3; max: Vec3 } {
  return {
    min: [ix * 0.5 - 1, iy * 0.5 - 1, iz * 0.5 - 1],
    max: [(ix + 1) * 0.5 - 1, (iy + 1) * 0.5 - 1, (iz + 1) * 0.5 - 1],
  };
}

function isIn3x3(variant: PuppetVariantId, ix: number, iy: number, iz: number): boolean {
  if (variant === 'v1') {
    return ix >= 1 && ix <= 3 && iy >= 1 && iy <= 3 && iz >= 0 && iz <= 2;
  }
  return ix >= 0 && ix <= 2 && iy >= 1 && iy <= 3 && iz >= 0 && iz <= 2;
}

function cell3x3Layer(variant: PuppetVariantId, ix: number, iy: number, iz: number): Vec3 {
  const lx = variant === 'v1' ? (ix <= 1 ? -1 : ix === 2 ? 0 : 1) : ix === 0 ? -1 : ix === 1 ? 0 : 1;
  const ly = iy <= 1 ? -1 : iy === 2 ? 0 : 1;
  const lz = iz === 0 ? -1 : iz === 1 ? 0 : 1;
  return [lx, ly, lz];
}

function coreVoxel(variant: PuppetVariantId): readonly [number, number, number] {
  return variant === 'v1' ? [2, 2, 1] : [1, 2, 1];
}

/** Generate 3D sticker polygons for one piece on its exposed outer faces (cube rim or 3x3 rim). */
function buildStickersForPiece(
  variant: PuppetVariantId,
  kind: PuppetPieceKind,
  boxes: readonly PuppetVoxelBox[],
): PuppetStickerDef[] {
  const C = PUPPET_VARIANTS[variant].coreCenter;
  const stickers: PuppetStickerDef[] = [];

  // Map each FaceId to the coordinate axis & outward sign & plane level
  const faceSpecs: Array<{
    face: FaceId;
    axis: 0 | 1 | 2;
    sign: 1 | -1;
    normal: Vec3;
    uAxis: 0 | 1 | 2;
    vAxis: 0 | 1 | 2;
  }> = [
    { face: 'U', axis: 1, sign: 1, normal: [0, 1, 0], uAxis: 0, vAxis: 2 }, // u=+x, v=+z -> u x v = -y! Wait: check CCW!
    { face: 'D', axis: 1, sign: -1, normal: [0, -1, 0], uAxis: 0, vAxis: 2 },
    { face: 'F', axis: 2, sign: 1, normal: [0, 0, 1], uAxis: 0, vAxis: 1 },
    { face: 'B', axis: 2, sign: -1, normal: [0, 0, -1], uAxis: 0, vAxis: 1 },
    { face: 'R', axis: 0, sign: 1, normal: [1, 0, 0], uAxis: 2, vAxis: 1 },
    { face: 'L', axis: 0, sign: -1, normal: [-1, 0, 0], uAxis: 2, vAxis: 1 },
  ];
  // Use exact right-handed (u, v) with u x v = normal so 2D CCW polygons are CCW from outside!
  const rhFaceSpecs: Array<{
    face: FaceId;
    axis: 0 | 1 | 2;
    sign: 1 | -1;
    normal: Vec3;
    u: Vec3;
    v: Vec3;
  }> = [
    { face: 'U', axis: 1, sign: 1, normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
    { face: 'D', axis: 1, sign: -1, normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { face: 'F', axis: 2, sign: 1, normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { face: 'B', axis: 2, sign: -1, normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
    { face: 'R', axis: 0, sign: 1, normal: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
    { face: 'L', axis: 0, sign: -1, normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  ];
  void faceSpecs;

  const isInnerPiece = kind === 'edge' || kind === 'center';

  for (const fs of rhFaceSpecs) {
    // Exterior cube face plane is coord === fs.sign * 1.
    // For inner 3x3 edges & centers, their true colored face plane is C[axis] + fs.sign * 0.75.
    const targetLevel = isInnerPiece ? C[fs.axis] + fs.sign * 0.75 : fs.sign * 1;
    const isExterior = Math.abs(targetLevel - fs.sign * 1) < 1e-6;

    // Collect all 0.5x0.5 voxel squares lying on `targetLevel` with outward side
    const squares: Array<{ i: number; j: number }> = [];
    // Project box onto (u, v) grid in [-1, 1]^2 where each 0.5 cell is index 0..3
    for (const b of boxes) {
      const faceCoord = fs.sign === 1 ? b.max[fs.axis] : b.min[fs.axis];
      if (Math.abs(faceCoord - targetLevel) > 1e-6) continue;
      // Compute center in (u, v) in [-1, 1]
      const cx = (b.min[0] + b.max[0]) * 0.5;
      const cy = (b.min[1] + b.max[1]) * 0.5;
      const cz = (b.min[2] + b.max[2]) * 0.5;
      const cu = cx * fs.u[0] + cy * fs.u[1] + cz * fs.u[2];
      const cv = cx * fs.v[0] + cy * fs.v[1] + cz * fs.v[2];
      const i = Math.round((cu + 0.75) * 2); // 0..3
      const j = Math.round((cv + 0.75) * 2); // 0..3
      squares.push({ i, j });
    }
    if (squares.length === 0) continue;

    // Build boundary polygon of union of axis-aligned 0.5x0.5 grid squares on `targetLevel`.
    // Each piece has either:
    //  - 1 square (0.5 x 0.5): edge, center, small_corner
    //  - 4 squares forming a 1.0 x 1.0 square: MB, BB, AP, solid face of LB
    //  - 3 squares forming a 1.0 x 1.0 L-shape: two faces of LB!
    const gridPt = (gi: number, gj: number): Vec3 => {
      const u = gi * 0.5 - 1;
      const v = gj * 0.5 - 1;
      return [
        fs.normal[0] * (targetLevel * fs.sign) + fs.u[0] * u + fs.v[0] * v,
        fs.normal[1] * (targetLevel * fs.sign) + fs.u[1] * u + fs.v[1] * v,
        fs.normal[2] * (targetLevel * fs.sign) + fs.u[2] * u + fs.v[2] * v,
      ];
    };

    const sqSet = new Set(squares.map((s) => `${s.i},${s.j}`));
    const has = (i: number, j: number) => sqSet.has(`${i},${j}`);

    let polyGridPts: Array<[number, number]>;
    if (squares.length === 1) {
      const { i, j } = squares[0];
      polyGridPts = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
    } else if (squares.length === 4) {
      const minI = Math.min(...squares.map((s) => s.i));
      const minJ = Math.min(...squares.map((s) => s.j));
      polyGridPts = [
        [minI, minJ],
        [minI + 2, minJ],
        [minI + 2, minJ + 2],
        [minI, minJ + 2],
      ];
    } else if (squares.length === 3) {
      // L-shape inside 2x2 block [minI..minI+2] x [minJ..minJ+2] with 1 missing quadrant!
      const minI = Math.min(...squares.map((s) => s.i));
      const minJ = Math.min(...squares.map((s) => s.j));
      let missI = 0;
      let missJ = 0;
      for (let di = 0; di < 2; di++) {
        for (let dj = 0; dj < 2; dj++) {
          if (!has(minI + di, minJ + dj)) {
            missI = di;
            missJ = dj;
          }
        }
      }
      // Trace 6-vertex CCW L-polygon based on which quadrant (missI, missJ) is notched out:
      if (missI === 0 && missJ === 0) {
        polyGridPts = [
          [minI + 1, minJ],
          [minI + 2, minJ],
          [minI + 2, minJ + 2],
          [minI, minJ + 2],
          [minI, minJ + 1],
          [minI + 1, minJ + 1],
        ];
      } else if (missI === 1 && missJ === 0) {
        polyGridPts = [
          [minI, minJ],
          [minI + 1, minJ],
          [minI + 1, minJ + 1],
          [minI + 2, minJ + 1],
          [minI + 2, minJ + 2],
          [minI, minJ + 2],
        ];
      } else if (missI === 1 && missJ === 1) {
        polyGridPts = [
          [minI, minJ],
          [minI + 2, minJ],
          [minI + 2, minJ + 1],
          [minI + 1, minJ + 1],
          [minI + 1, minJ + 2],
          [minI, minJ + 2],
        ];
      } else {
        // missI === 0, missJ === 1
        polyGridPts = [
          [minI, minJ],
          [minI + 2, minJ],
          [minI + 2, minJ + 2],
          [minI + 1, minJ + 2],
          [minI + 1, minJ + 1],
          [minI, minJ + 1],
        ];
      }
    } else {
      throw new Error(`Unexpected square count ${squares.length} for piece ${kind} on ${fs.face}`);
    }

    const verts3d = polyGridPts.map(([gi, gj]) => gridPt(gi, gj));
    const outerRimEdges = verts3d.map((a, idx) => {
      const b = verts3d[(idx + 1) % verts3d.length];
      const mid: Vec3 = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
      let unitCount = 0;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(Math.abs(mid[k]) - 1) < 1e-4) unitCount++;
      }
      return unitCount >= 2;
    });

    stickers.push({
      face: fs.face,
      normal: fs.normal,
      verts3d,
      outerRimEdges,
      exterior: isExterior,
    });
  }

  // Keep consistent face order
  stickers.sort((a, b) => FACE_ORDER.indexOf(a.face) - FACE_ORDER.indexOf(b.face));
  return stickers;
}

function buildSamplesForBoxes(boxes: readonly PuppetVoxelBox[], C: Vec3): {
  samples: Vec3[];
  centroid: Vec3;
  radius: number;
} {
  const samples: Vec3[] = [];
  const gap = 0.04;
  const n = 5;
  for (const b of boxes) {
    for (let xi = 0; xi < n; xi++) {
      const x = b.min[0] + gap + ((b.max[0] - b.min[0] - 2 * gap) * xi) / (n - 1);
      for (let yi = 0; yi < n; yi++) {
        const y = b.min[1] + gap + ((b.max[1] - b.min[1] - 2 * gap) * yi) / (n - 1);
        for (let zi = 0; zi < n; zi++) {
          const z = b.min[2] + gap + ((b.max[2] - b.min[2] - 2 * gap) * zi) / (n - 1);
          if (b.carveSphere) {
            const d = Math.hypot(x - C[0], y - C[1], z - C[2]);
            if (d < R_SPHERE + gap) continue;
          }
          samples.push([x, y, z]);
        }
      }
    }
  }
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of samples) {
    sx += p[0];
    sy += p[1];
    sz += p[2];
  }
  const centroid: Vec3 = [sx / samples.length, sy / samples.length, sz / samples.length];
  let radius = 0;
  for (const p of samples) {
    const d = Math.hypot(p[0] - centroid[0], p[1] - centroid[1], p[2] - centroid[2]);
    if (d > radius) radius = d;
  }
  return { samples, centroid, radius };
}

function classifyPieceKind(
  variant: PuppetVariantId,
  name: string,
  boxCount: number,
): PuppetPieceKind {
  if (name === 'AP') return 'antipodal_block';
  if (name.startsWith('E_')) return 'edge';
  if (name.startsWith('Z_')) return 'center';
  if (boxCount === 8) return 'main_block';
  if (boxCount === 7) return 'big_block';
  if (boxCount === 5) return 'l_block';
  if (variant === 'v2' && boxCount === 1) return 'small_corner';
  throw new Error(`Cannot classify piece ${name} (${boxCount} voxels) for ${variant}`);
}

export function buildPuppetPieces(variant: PuppetVariantId): readonly PuppetPiece[] {
  const C = PUPPET_VARIANTS[variant].coreCenter;
  const [coreIx, coreIy, coreIz] = coreVoxel(variant);

  const raw = new Map<
    string,
    {
      boxes: PuppetVoxelBox[];
      layers: Map<string, Vec3>;
    }
  >();

  const pushCell = (name: string, ix: number, iy: number, iz: number, layer: Vec3, carveSphere: boolean) => {
    let entry = raw.get(name);
    if (!entry) {
      entry = { boxes: [], layers: new Map() };
      raw.set(name, entry);
    }
    const { min, max } = voxelBounds(ix, iy, iz);
    entry.boxes.push({ ix, iy, iz, min, max, carveSphere });
    entry.layers.set(`${layer[0]},${layer[1]},${layer[2]}`, layer);
  };

  for (let ix = 0; ix < 4; ix++) {
    for (let iy = 0; iy < 4; iy++) {
      for (let iz = 0; iz < 4; iz++) {
        if (ix === coreIx && iy === coreIy && iz === coreIz) continue;
        const in3 = isIn3x3(variant, ix, iy, iz);
        const [lx, ly, lz] = cell3x3Layer(variant, ix, iy, iz);
        const ox = ix < 2 ? -1 : 1;
        const oy = iy < 2 ? -1 : 1;
        const oz = iz < 2 ? -1 : 1;

        if (!in3) {
          const cname = `C_${ox}_${oy}_${oz}`;
          // Main Block (all 8 voxels inside its octant, never overlaps inner 3x3 except its own corner)
          const isMB =
            (variant === 'v1' && ox === -1 && oy === -1 && oz === 1) ||
            (variant === 'v2' && ox === 1 && oy === -1 && oz === 1);
          pushCell(cname, ix, iy, iz, [ox, oy, oz], !isMB);
        } else if (variant === 'v1' && ox === 1 && oy === 1 && oz === -1) {
          pushCell('AP', ix, iy, iz, [lx, ly, lz], false);
        } else {
          const sumAbs = Math.abs(lx) + Math.abs(ly) + Math.abs(lz);
          if (sumAbs === 3) {
            pushCell(`C_${ox}_${oy}_${oz}`, ix, iy, iz, [lx, ly, lz], false);
          } else if (sumAbs === 2) {
            pushCell(`E_${lx}_${ly}_${lz}`, ix, iy, iz, [lx, ly, lz], false);
          } else {
            pushCell(`Z_${lx}_${ly}_${lz}`, ix, iy, iz, [lx, ly, lz], false);
          }
        }
      }
    }
  }

  const pieces: PuppetPiece[] = [];
  let id = 0;
  for (const name of [...raw.keys()].sort()) {
    const entry = raw.get(name)!;
    const kind = classifyPieceKind(variant, name, entry.boxes.length);
    const { samples, centroid, radius } = buildSamplesForBoxes(entry.boxes, C);
    const stickers = buildStickersForPiece(variant, kind, entry.boxes);
    pieces.push({
      id: id++,
      name,
      kind,
      boxes: entry.boxes,
      homeLayers: [...entry.layers.values()],
      samples,
      centroid,
      radius,
      stickers,
      slot: name,
    });
  }

  return pieces;
}

export const PUPPET_PIECES: Readonly<Record<PuppetVariantId, readonly PuppetPiece[]>> = {
  v1: buildPuppetPieces('v1'),
  v2: buildPuppetPieces('v2'),
};
