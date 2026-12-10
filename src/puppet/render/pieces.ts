import type { Manifold, ManifoldToplevel, Vec2 } from 'manifold-3d';
import * as THREE from 'three';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import {
  type BodyData,
  type FilletOptions,
  type MeshData,
  type Surface,
  bodyData,
  creaseRemovers,
  findCreases,
  meshData,
} from '../../render/fillet';
import { scoped } from '../../render/manifold';
import {
  LOOK,
  MM,
  PUPPET_VARIANTS,
  type PuppetVariantId,
  R_CORE,
  R_SPHERE,
} from '../config';
import { PUPPET_PIECES, type PuppetPiece, type PuppetStickerDef } from '../pieces';

export interface PuppetMeshSpec {
  readonly pieceId: number;
  readonly bodyGeo: THREE.BufferGeometry;
  readonly pickGeo: THREE.BufferGeometry;
  readonly stickerGeos: readonly THREE.BufferGeometry[];
  readonly volume: number;
  readonly bodyComponentCount: number;
}

export interface PuppetGeometryResult {
  readonly specs: readonly PuppetMeshSpec[];
  readonly coreGeo: THREE.BufferGeometry;
}

type Keep = <M extends { delete(): void }>(m: M) => M;

function toBufferGeometry(data: MeshData, normals?: Float32Array): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  if (normals) {
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  }
  geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
  if (!normals) geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function defaultFillet(): FilletOptions {
  return {
    outerRadius: LOOK.bevelOuterMm * MM,
    innerRadius: LOOK.bevelCutMm * MM,
    step: 1.2 * MM,
    arcStep: (15 * Math.PI) / 180,
    maxReach: 0.9 * MM,
    maxTurn: (15 * Math.PI) / 180,
  };
}

function planeSurface(n: Vec3, d: number, outer: boolean, group: number): Surface {
  return {
    kind: outer ? 'outer' : 'cut',
    outer,
    group,
    g: (p) => dot(p, n) - d,
    n: () => n,
  };
}

function innerSphereSurface(radius: number, group: number): Surface {
  return {
    kind: 'bowl',
    outer: false,
    group,
    // Body is OUTSIDE sphere (||p|| >= radius), so g = radius - ||p|| <= 0.
    g: (p) => radius - length(p),
    n: (p) => {
      const l = length(p);
      return l > 1e-9 ? scale(p, -1 / l) : [0, 0, -1];
    },
  };
}

interface BoxBounds {
  min: Vec3;
  max: Vec3;
}

/**
 * Compute bounding box of a subset of voxels in C-relative coordinates, shrunk by `gapHalf`
 * on internal planes (|coord| < 1 - 1e-5) and kept flush on cube exterior planes (|coord| === 1).
 */
function shrunkBoxRel(
  boxes: readonly { ix: number; iy: number; iz: number; min: Vec3; max: Vec3 }[],
  C: Vec3,
  gapHalf: number,
  samePieceVoxels?: ReadonlySet<string>,
): { rel: BoxBounds; outerFlags: readonly [boolean, boolean, boolean, boolean, boolean, boolean] } {
  let minIx = Infinity, maxIx = -Infinity;
  let minIy = Infinity, maxIy = -Infinity;
  let minIz = Infinity, maxIz = -Infinity;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    if (b.ix < minIx) minIx = b.ix;
    if (b.ix > maxIx) maxIx = b.ix;
    if (b.iy < minIy) minIy = b.iy;
    if (b.iy > maxIy) maxIy = b.iy;
    if (b.iz < minIz) minIz = b.iz;
    if (b.iz > maxIz) maxIz = b.iz;
    for (let k = 0; k < 3; k++) {
      if (b.min[k] < min[k]) min[k] = b.min[k];
      if (b.max[k] > max[k]) max[k] = b.max[k];
    }
  }
  const outerMin: [boolean, boolean, boolean] = [
    Math.abs(min[0] + 1) < 1e-5,
    Math.abs(min[1] + 1) < 1e-5,
    Math.abs(min[2] + 1) < 1e-5,
  ];
  const outerMax: [boolean, boolean, boolean] = [
    Math.abs(max[0] - 1) < 1e-5,
    Math.abs(max[1] - 1) < 1e-5,
    Math.abs(max[2] - 1) < 1e-5,
  ];

  // Check if a face of `boxes` borders another voxel of the same piece (internal union seam, not a piece cut!)
  const hasNeighbor = (dx: number, dy: number, dz: number): boolean => {
    if (!samePieceVoxels) return false;
    for (const b of boxes) {
      if (samePieceVoxels.has(`${b.ix + dx},${b.iy + dy},${b.iz + dz}`)) {
        // Only count neighbor outside this sub-box's own ix/iy/iz range
        const nx = b.ix + dx, ny = b.iy + dy, nz = b.iz + dz;
        if (nx < minIx || nx > maxIx || ny < minIy || ny > maxIy || nz < minIz || nz > maxIz) {
          return true;
        }
      }
    }
    return false;
  };

  const sharedMin: [boolean, boolean, boolean] = [
    hasNeighbor(-1, 0, 0),
    hasNeighbor(0, -1, 0),
    hasNeighbor(0, 0, -1),
  ];
  const sharedMax: [boolean, boolean, boolean] = [
    hasNeighbor(1, 0, 0),
    hasNeighbor(0, 1, 0),
    hasNeighbor(0, 0, 1),
  ];

  const rMin: [number, number, number] = [0, 0, 0];
  const rMax: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const shrinkMin = outerMin[k] ? 0 : sharedMin[k] ? -0.002 : gapHalf;
    const shrinkMax = outerMax[k] ? 0 : sharedMax[k] ? -0.002 : gapHalf;
    rMin[k] = min[k] + shrinkMin - C[k];
    rMax[k] = max[k] - shrinkMax - C[k];
  }
  return {
    rel: { min: rMin, max: rMax },
    outerFlags: [outerMin[0], outerMax[0], outerMin[1], outerMax[1], outerMin[2], outerMax[2]],
  };
}

/**
 * Create a Manifold box for `bounds`, marking its originalID and registering its 6 planar
 * surfaces in `surfaceByPlaneKey` (sharing surface IDs across coplanar faces of the same piece!).
 */
function makeTrackedBox(
  wasm: ManifoldToplevel,
  keep: Keep,
  bounds: BoxBounds,
  outerFlags: readonly [boolean, boolean, boolean, boolean, boolean, boolean],
  surfaces: Surface[],
  surfaceByKey: Map<string, number>,
  prims: Map<number, number[]>,
  invertForSubtract = false,
): Manifold {
  const { Manifold } = wasm;
  const sx = bounds.max[0] - bounds.min[0];
  const sy = bounds.max[1] - bounds.min[1];
  const sz = bounds.max[2] - bounds.min[2];
  const cx = (bounds.min[0] + bounds.max[0]) * 0.5;
  const cy = (bounds.min[1] + bounds.max[1]) * 0.5;
  const cz = (bounds.min[2] + bounds.max[2]) * 0.5;

  const box = keep(
    keep(Manifold.cube([sx, sy, sz], true))
      .translate([cx, cy, cz])
      .asOriginal(),
  );

  const planes: Array<{ n: Vec3; d: number; outer: boolean }> = [
    { n: invertForSubtract ? [1, 0, 0] : [-1, 0, 0], d: invertForSubtract ? bounds.min[0] : -bounds.min[0], outer: outerFlags[0] },
    { n: invertForSubtract ? [-1, 0, 0] : [1, 0, 0], d: invertForSubtract ? -bounds.max[0] : bounds.max[0], outer: outerFlags[1] },
    { n: invertForSubtract ? [0, 1, 0] : [0, -1, 0], d: invertForSubtract ? bounds.min[1] : -bounds.min[1], outer: outerFlags[2] },
    { n: invertForSubtract ? [0, -1, 0] : [0, 1, 0], d: invertForSubtract ? -bounds.max[1] : bounds.max[1], outer: outerFlags[3] },
    { n: invertForSubtract ? [0, 0, 1] : [0, 0, -1], d: invertForSubtract ? bounds.min[2] : -bounds.min[2], outer: outerFlags[4] },
    { n: invertForSubtract ? [0, 0, -1] : [0, 0, 1], d: invertForSubtract ? -bounds.max[2] : bounds.max[2], outer: outerFlags[5] },
  ];

  const ids: number[] = [];
  for (const pl of planes) {
    const key = `${pl.n[0]},${pl.n[1]},${pl.n[2]}:${pl.d.toFixed(6)}`;
    let sid = surfaceByKey.get(key);
    if (sid === undefined) {
      sid = surfaces.length;
      surfaces.push(planeSurface(pl.n, pl.d, pl.outer, sid));
      surfaceByKey.set(key, sid);
    }
    ids.push(sid);
  }
  prims.set(box.originalID(), ids);
  return box;
}

/** Build the rounded plastic body + sharp pick mesh for one PuppetPiece (in C-relative coords). */
function buildPieceBody(
  wasm: ManifoldToplevel,
  piece: PuppetPiece,
  C: Vec3,
  gapHalf: number,
  filletOpts: FilletOptions | null,
  keep: Keep,
): { body: BodyData; sharp: MeshData; volume: number; componentCount: number } {
  const { Manifold } = wasm;
  const surfaces: Surface[] = [];
  const surfaceByKey = new Map<string, number>();
  const prims = new Map<number, number[]>();

  const registerSphere = (radius: number, segs: number): Manifold => {
    const sph = keep(Manifold.sphere(radius, segs).asOriginal());
    const sid = surfaces.length;
    surfaces.push(innerSphereSurface(radius, sid));
    prims.set(sph.originalID(), [sid]);
    return sph;
  };

  let sharp: Manifold;

  if (
    piece.kind === 'main_block' ||
    piece.kind === 'antipodal_block' ||
    piece.kind === 'small_corner' ||
    piece.kind === 'edge' ||
    piece.kind === 'center'
  ) {
    const { rel, outerFlags } = shrunkBoxRel(piece.boxes, C, gapHalf);
    sharp = makeTrackedBox(wasm, keep, rel, outerFlags, surfaces, surfaceByKey, prims, false);

    // Subtract core sphere around C = (0,0,0) if this box intersects R_CORE + gapHalf
    const minDist = Math.hypot(
      Math.max(rel.min[0], Math.min(0, rel.max[0])),
      Math.max(rel.min[1], Math.min(0, rel.max[1])),
      Math.max(rel.min[2], Math.min(0, rel.max[2])),
    );
    const coreR = R_CORE + gapHalf;
    if (minDist < coreR - 1e-4) {
      const sph = registerSphere(coreR, 48);
      sharp = keep(sharp.subtract(sph));
    }
  } else {
    // big_block (7 voxels) or l_block (5 voxels):
    // Foot box = the 0.5x0.5x0.5 box inside the inner 3x3x3
    // Skirt = remaining outer voxels carved by sphere(R_SPHERE + gapHalf) around C=(0,0,0)
    const hasSet = new Set(piece.boxes.map((b) => `${b.ix},${b.iy},${b.iz}`));
    const footBoxes = piece.boxes.filter((b) => !b.carveSphere);
    const skirtBoxes = piece.boxes.filter((b) => b.carveSphere);
    const footInfo = shrunkBoxRel(footBoxes, C, gapHalf, hasSet);
    const foot = makeTrackedBox(wasm, keep, footInfo.rel, footInfo.outerFlags, surfaces, surfaceByKey, prims, false);

    let skirt: Manifold;
    if (piece.kind === 'l_block') {
      // L-block's outer plate is a single 1 x 1 x 0.5 rectangular box!
      const plateInfo = shrunkBoxRel(skirtBoxes, C, gapHalf, hasSet);
      skirt = makeTrackedBox(wasm, keep, plateInfo.rel, plateInfo.outerFlags, surfaces, surfaceByKey, prims, false);
    } else {
      // Big block (7 voxels): 1x1x1 octant minus the 0.5x0.5x0.5 hidden-edge pocket!
      const octInfo = shrunkBoxRel(piece.boxes, C, gapHalf);
      const oct = makeTrackedBox(wasm, keep, octInfo.rel, octInfo.outerFlags, surfaces, surfaceByKey, prims, false);

      // Find the missing 1 voxel inside the 2x2x2 octant
      const ox = piece.boxes[0].ix < 2 ? 0 : 2;
      const oy = piece.boxes[0].iy < 2 ? 0 : 2;
      const oz = piece.boxes[0].iz < 2 ? 0 : 2;
      let missBox: BoxBounds | null = null;
      for (let ix = ox; ix < ox + 2; ix++) {
        for (let iy = oy; iy < oy + 2; iy++) {
          for (let iz = oz; iz < oz + 2; iz++) {
            if (!hasSet.has(`${ix},${iy},${iz}`)) {
              // Expand pocket outward by gapHalf on all 6 sides so subtracting it leaves gapHalf clearance!
              missBox = {
                min: [ix * 0.5 - 1 - gapHalf - C[0], iy * 0.5 - 1 - gapHalf - C[1], iz * 0.5 - 1 - gapHalf - C[2]],
                max: [(ix + 1) * 0.5 - 1 + gapHalf - C[0], (iy + 1) * 0.5 - 1 + gapHalf - C[1], (iz + 1) * 0.5 - 1 + gapHalf - C[2]],
              };
            }
          }
        }
      }
      if (!missBox) throw new Error(`Missing pocket voxel not found for ${piece.name}`);
      const pocket = makeTrackedBox(
        wasm,
        keep,
        missBox,
        [false, false, false, false, false, false],
        surfaces,
        surfaceByKey,
        prims,
        true,
      );
      skirt = keep(oct.subtract(pocket));
    }

    const bowl = registerSphere(R_SPHERE + gapHalf, 64);
    skirt = keep(skirt.subtract(bowl));
    sharp = keep(foot.add(skirt));
  }

  const volume = sharp.volume();
  const componentCount = sharp.decompose().length;

  let finalManifold = sharp;
  if (filletOpts) {
    const creases = findCreases(sharp.getMesh(), surfaces, prims);
    const removers: Manifold[] = [];
    for (const c of creases) {
      for (const m of creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, filletOpts)) {
        removers.push(keep(m));
      }
    }
    if (removers.length > 0) {
      finalManifold = keep(Manifold.difference([sharp, ...removers]));
    }
  }

  return {
    body: bodyData(finalManifold.getMesh(), surfaces, prims),
    sharp: meshData(sharp.getMesh()),
    volume,
    componentCount,
  };
}

/** Frame mapping 3D sticker plane (origin, u, w, normal) to 2D. */
function stickerBasis(st: PuppetStickerDef): {
  origin: Vec3;
  u: Vec3;
  w: Vec3;
  normal: Vec3;
} {
  const n = st.normal;
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  const w = cross(n, u);
  return { origin: st.verts3d[0], u, w, normal: n };
}

/**
 * Build a flat-faced + chamfered-skirt vinyl sticker geometry for either convex squares or
 * concave L-shapes, in piece-local coordinates relative to `C`.
 */
function buildStickerGeo(
  wasm: ManifoldToplevel,
  st: PuppetStickerDef,
  C: Vec3,
  keep: Keep,
): THREE.BufferGeometry {
  const { CrossSection } = wasm;
  const b = stickerBasis(st);
  const poly2: Vec2[] = st.verts3d.map((p) => {
    const d = sub(p, b.origin);
    return [dot(d, b.u), dot(d, b.w)];
  });

  const m = poly2.length;
  const outerM = LOOK.stickerOuterMarginMm * MM;
  const cutM = (st.exterior ? LOOK.stickerCutMarginMm : LOOK.stickerInnerMarginMm) * MM;

  // Inset each axis-aligned edge independently by outerM (cube rim) or cutM (internal seam).
  // For an axis-aligned polygon, shifting edge i -> (i+1) inward moves the line along its inward normal!
  const insetLines: Array<{ nx: number; ny: number; d: number }> = [];
  for (let i = 0; i < m; i++) {
    const p = poly2[i];
    const q = poly2[(i + 1) % m];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    // CCW polygon inward normal is (-dy, dx) / len
    const nx = -dy / len;
    const ny = dx / len;
    const margin = st.outerRimEdges[i] ? outerM : cutM;
    insetLines.push({ nx, ny, d: nx * p[0] + ny * p[1] + margin });
  }
  // Intersect consecutive inset lines to get exact inset vertices (works for any rectilinear polygon!)
  const insetPoly: Vec2[] = [];
  for (let i = 0; i < m; i++) {
    const L0 = insetLines[(i + m - 1) % m];
    const L1 = insetLines[i];
    const det = L0.nx * L1.ny - L0.ny * L1.nx;
    if (Math.abs(det) < 1e-9) {
      insetPoly.push(poly2[i]);
    } else {
      insetPoly.push([
        (L0.d * L1.ny - L0.ny * L1.d) / det,
        (L0.nx * L1.d - L0.d * L1.nx) / det,
      ]);
    }
  }

  const r = LOOK.stickerCornerMm * MM;
  const lift = LOOK.stickerLiftMm * MM;
  const capInset = lift * 0.35;

  // Round both convex and concave corners cleanly via Opening (-r, +r) then Closing (+r, -r)
  const baseCs = keep(CrossSection.ofPolygons([insetPoly], 'Positive'));
  const outlineCs = keep(
    keep(
      keep(baseCs.offset(-r, 'Round', 2, 20))
        .offset(2 * r, 'Round', 2, 20),
    )
      .offset(-r, 'Round', 2, 20)
      .simplify(1e-5),
  );
  const outPolys = outlineCs.toPolygons();
  const outline = outPolys[0];
  // Compute flat cap polygon by shifting each vertex inward along its miter normal by capInset,
  // guaranteeing exact 1-to-1 vertex correspondence for the chamfered vinyl skirt.
  const kOut = outline.length;
  const cap: Vec2[] = outline.map((cur, i) => {
    const prev = outline[(i + kOut - 1) % kOut];
    const next = outline[(i + 1) % kOut];
    const e0x = cur[0] - prev[0];
    const e0y = cur[1] - prev[1];
    const e1x = next[0] - cur[0];
    const e1y = next[1] - cur[1];
    const l0 = Math.hypot(e0x, e0y) || 1;
    const l1 = Math.hypot(e1x, e1y) || 1;
    // CCW inward edge normals (-dy, dx)
    const nx = -e0y / l0 - e1y / l1;
    const ny = e0x / l0 + e1x / l1;
    const nl = Math.hypot(nx, ny) || 1;
    return [cur[0] + (nx / nl) * capInset, cur[1] + (ny / nl) * capInset];
  });

  const toRel3D = (pt: Vec2, h: number): Vec3 => [
    b.origin[0] + b.u[0] * pt[0] + b.w[0] * pt[1] + b.normal[0] * h - C[0],
    b.origin[1] + b.u[1] * pt[0] + b.w[1] * pt[1] + b.normal[1] * h - C[1],
    b.origin[2] + b.u[2] * pt[0] + b.w[2] * pt[1] + b.normal[2] * h - C[2],
  ];

  const capTris = wasm.triangulate([cap], 1e-9);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  // 1. Flat cap with exact face normal
  for (const p of cap) {
    const q = toRel3D(p, lift);
    positions.push(q[0], q[1], q[2]);
    normals.push(b.normal[0], b.normal[1], b.normal[2]);
  }
  for (const t of capTris) {
    indices.push(t[0], t[1], t[2]);
  }

  // 2. Short chamfered skirt closing outline down to plastic surface
  if (outline.length === cap.length && outline.length >= 3) {
    const k = outline.length;
    const skirtTop = positions.length / 3;
    const skirtBot = skirtTop + k;

    for (let i = 0; i < k; i++) {
      const prev = outline[(i + k - 1) % k];
      const cur = outline[i];
      const next = outline[(i + 1) % k];
      const e0x = cur[1] - prev[1];
      const e0y = -(cur[0] - prev[0]);
      const e1x = next[1] - cur[1];
      const e1y = -(next[0] - cur[0]);
      const l0 = Math.hypot(e0x, e0y) || 1;
      const l1 = Math.hypot(e1x, e1y) || 1;
      let ox = e0x / l0 + e1x / l1;
      let oy = e0y / l0 + e1y / l1;
      const ol = Math.hypot(ox, oy) || 1;
      ox /= ol;
      oy /= ol;
      const nx = ox * b.u[0] + oy * b.w[0] + 0.55 * b.normal[0];
      const ny = ox * b.u[1] + oy * b.w[1] + 0.55 * b.normal[1];
      const nz = ox * b.u[2] + oy * b.w[2] + 0.55 * b.normal[2];
      const nl = 1 / Math.hypot(nx, ny, nz);

      const top = toRel3D(cap[i], lift);
      positions.push(top[0], top[1], top[2]);
      normals.push(nx * nl, ny * nl, nz * nl);
    }
    for (let i = 0; i < k; i++) {
      const bot = toRel3D(outline[i], 0);
      positions.push(bot[0], bot[1], bot[2]);
      normals.push(
        normals[3 * (skirtTop + i)],
        normals[3 * (skirtTop + i) + 1],
        normals[3 * (skirtTop + i) + 2],
      );
    }
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      indices.push(skirtTop + i, skirtBot + i, skirtBot + j, skirtTop + i, skirtBot + j, skirtTop + j);
    }
  }

  return toBufferGeometry(
    { positions: new Float32Array(positions), indices: new Uint32Array(indices) },
    new Float32Array(normals),
  );
}

/** Build all piece bodies, pick meshes, stickers, and the offset 6-axis core for `variant`. */
export function buildPuppetGeometry(
  wasm: ManifoldToplevel,
  variant: PuppetVariantId,
  withFillet = true,
): PuppetGeometryResult {
  const pieces = PUPPET_PIECES[variant];
  const C = PUPPET_VARIANTS[variant].coreCenter;
  const gapHalf = (LOOK.gapMm / 2) * MM;
  const filletOpts = withFillet ? defaultFillet() : null;

  return scoped((keep) => {
    const specs: PuppetMeshSpec[] = pieces.map((piece) => {
      const { body, sharp, volume, componentCount } = buildPieceBody(
        wasm,
        piece,
        C,
        gapHalf,
        filletOpts,
        keep,
      );
      const stickerGeos = piece.stickers.map((st) => buildStickerGeo(wasm, st, C, keep));
      return {
        pieceId: piece.id,
        bodyGeo: toBufferGeometry(body, body.normals),
        pickGeo: toBufferGeometry(sharp),
        stickerGeos,
        volume,
        bodyComponentCount: componentCount,
      };
    });

    // Build dark inner core sphere centered at `C`
    const coreGeo = new THREE.SphereGeometry(R_CORE * 0.96, 36, 24);
    coreGeo.translate(C[0], C[1], C[2]);

    return { specs, coreGeo };
  });
}
