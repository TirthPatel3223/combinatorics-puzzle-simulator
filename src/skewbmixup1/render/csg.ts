import type { Manifold, ManifoldToplevel, Mat4, Mesh } from 'manifold-3d';
import { type Vec3, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { type FaceId, LOOK, MM, type MixupVariant, PATTERN } from '../config';
import { FACE_NORMAL, perpBasis } from '../geometry';

/**
 * Watertight stickerless 3D piece geometries for the MFJS MeiLong Skewb Mixup I using manifold-3d.
 *
 * All 3 piece shapes extend deep into the puzzle (Corners & Centers all the way to coreR = 0.46,
 * Half-Circles 12.1 mm deep inside solid spherical Center pockets) so you can never see through
 * the puzzle, with tight 0.34 mm gaps and crisp MeiLong edge chamfers.
 *
 * Prototype frames:
 *   - 0 Center:      +z (F) face, 1 solid colored part ('F').
 *   - 1 Corner:      UFR (+1, +1, +1) corner, split along miter planes into 3 solid parts ('U', 'F', 'R').
 *   - 2 Half-Circle: +z (F) face in +x,+y quadrant, 1 solid colored part ('F').
 */

export interface MeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly colors: Float32Array;
  readonly indices: Uint32Array;
}

export interface PickMeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface ColoredPart extends MeshData {
  readonly localFace: FaceId;
}

export interface ShapeGeometry {
  readonly parts: readonly ColoredPart[];
  /** Whole-piece black plastic body (stickered rendering). */
  readonly body: MeshData;
  /** Raised vinyl stickers, one per exterior face of the piece. */
  readonly stickers: readonly ColoredPart[];
  readonly pick: PickMeshData;
  readonly volume: number;
  readonly components: number;
}

export interface CsgOptions {
  readonly gap: number;
  readonly boxRound: number;
  readonly cutRound: number;
  readonly sphereCenterFactor: number;
  readonly sphereRadius: number;
  readonly coreR: number;
  readonly segments: number;
}

export function defaultCsgOptions(): CsgOptions {
  return {
    gap: LOOK.gapMm * MM,
    boxRound: LOOK.boxRoundMm * MM,
    cutRound: LOOK.cutRoundMm * MM,
    sphereCenterFactor: PATTERN.sphereCenterFactor,
    sphereRadius: PATTERN.sphereRadius,
    coreR: PATTERN.coreR,
    segments: LOOK.sphereSegments,
  };
}

type Keep = <M extends { delete(): void }>(m: M) => M;

function frameTo(axis: Vec3, origin: Vec3): Mat4 {
  const [u, w] = perpBasis(axis);
  return [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, axis[0], axis[1], axis[2], 0, origin[0], origin[1], origin[2], 1];
}

function halfSpace(wasm: ManifoldToplevel, keep: Keep, normalOutward: Vec3, d: number): Manifold {
  const n = normalize(normalOutward);
  const inward: Vec3 = [-n[0], -n[1], -n[2]];
  const box = keep(keep(wasm.Manifold.cube([8, 8, 8], true)).translate([0, 0, 4]));
  return keep(box.transform(frameTo(inward, scale(n, d))));
}

function roundedBox(wasm: ManifoldToplevel, keep: Keep, r: number): Manifold {
  if (r <= 1e-6) return keep(wasm.Manifold.cube([2, 2, 2], true));
  const ball = keep(wasm.Manifold.sphere(r, 32));
  const pts: Manifold[] = [];
  const d = 1 - r;
  for (let i = 0; i < 8; i++) {
    pts.push(keep(ball.translate([i & 1 ? d : -d, i & 2 ? d : -d, i & 4 ? d : -d])));
  }
  return keep(wasm.Manifold.hull(pts));
}

/** Add smooth 2-step tangent-ball bevel planes between plane `n1·x <= d1` and outer cube face `n2·x <= 1`. */
function bevelEdge(
  wasm: ManifoldToplevel,
  keep: Keep,
  solid: Manifold,
  n1Raw: Vec3,
  d1Raw: number,
  n2: Vec3,
  r: number,
): Manifold {
  if (r <= 1e-5) return solid;
  const len1 = length(n1Raw);
  const n1 = scale(n1Raw, 1 / len1);
  const d1 = d1Raw / len1;
  const k = dot(n1, n2);
  const det = 1 - k * k;
  if (det < 1e-6) return solid;
  const rhs1 = d1 - r;
  const rhs2 = 1 - r;
  const a = (rhs1 - k * rhs2) / det;
  const b = (rhs2 - k * rhs1) / det;
  const c = [a * n1[0] + b * n2[0], a * n1[1] + b * n2[1], a * n1[2] + b * n2[2]] as const;
  let out = solid;
  for (const t of [0.32, 0.68]) {
    const nm = normalize([
      (1 - t) * n1[0] + t * n2[0],
      (1 - t) * n1[1] + t * n2[1],
      (1 - t) * n1[2] + t * n2[2],
    ]);
    out = keep(out.intersect(halfSpace(wasm, keep, nm, dot(nm, c) + r)));
  }
  return out;
}

/** Build Center solid (prototype on +z = F), extending to coreR with 4 spherical sockets. */
function buildCenterSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  const boxR = shrink > 0 ? opts.boxRound : 0;
  let body = roundedBox(wasm, keep, boxR);
  const norm = Math.sqrt(3);
  const d = -shrink * norm;

  // Keep Skewb pyramid on +z: (±1, ±1, -1)·x <= -shrink*sqrt(3)
  const planes: Vec3[] = [
    [1, 1, -1],
    [-1, 1, -1],
    [1, -1, -1],
    [-1, -1, -1],
  ];
  for (const pn of planes) {
    body = keep(body.intersect(halfSpace(wasm, keep, pn, d / norm)));
  }

  // Deep solid down to coreR
  body = keep(body.subtract(keep(wasm.Manifold.sphere(opts.coreR + shrink, opts.segments))));

  // Subtract the 4 spherical pockets for the 4 half-circles
  const t = opts.sphereCenterFactor;
  const c = 0.5 * t;
  const rPocket = opts.sphereRadius + shrink;
  const rFace = Math.sqrt(Math.max(1e-6, rPocket * rPocket - (t - 1) * (t - 1)));
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const pocket = keep(keep(wasm.Manifold.sphere(rPocket, opts.segments)).translate([sx * c, sy * c, t]));
      body = keep(body.subtract(pocket));
      // Subtle surface rim bevel around the spherical pocket on z = 1
      if (shrink > 0 && opts.cutRound > 1e-5) {
        const cr = opts.cutRound;
        const rim = keep(
          keep(wasm.Manifold.cylinder(cr + 0.02, rFace, rFace + cr + 0.02, opts.segments)).translate([
            sx * c,
            sy * c,
            1.0 - cr,
          ]),
        );
        body = keep(body.subtract(rim));
      }
    }
  }

  if (shrink > 0) {
    const r = opts.cutRound;
    for (const pn of planes) {
      body = bevelEdge(wasm, keep, body, pn, d, [0, 0, 1], r);
    }
  }

  const parts = body.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/** Build Corner solid (prototype at UFR = (+1, +1, +1)), extending to coreR. */
function buildCornerSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  const boxR = shrink > 0 ? opts.boxRound : 0;
  let solid = roundedBox(wasm, keep, boxR);
  const norm = Math.sqrt(3);
  const d = -shrink * norm;

  // Keep UFR octant: (-1, -1, 1)·x <= d, (1, -1, -1)·x <= d, (-1, 1, -1)·x <= d
  const planes: Vec3[] = [
    [-1, -1, 1],
    [1, -1, -1],
    [-1, 1, -1],
  ];
  for (const pn of planes) {
    solid = keep(solid.intersect(halfSpace(wasm, keep, pn, d / norm)));
  }

  solid = keep(solid.subtract(keep(wasm.Manifold.sphere(opts.coreR + shrink, opts.segments))));

  if (shrink > 0) {
    const r = opts.cutRound;
    solid = bevelEdge(wasm, keep, solid, [-1, -1, 1], d, [1, 0, 0], r);
    solid = bevelEdge(wasm, keep, solid, [-1, -1, 1], d, [0, 1, 0], r);
    solid = bevelEdge(wasm, keep, solid, [1, -1, -1], d, [0, 1, 0], r);
    solid = bevelEdge(wasm, keep, solid, [1, -1, -1], d, [0, 0, 1], r);
    solid = bevelEdge(wasm, keep, solid, [-1, 1, -1], d, [1, 0, 0], r);
    solid = bevelEdge(wasm, keep, solid, [-1, 1, -1], d, [0, 0, 1], r);
  }

  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/** Build Sector solid (prototype on +z = F in +x, +y quadrant, slice `sectorIdx` of `variant`). */
function buildSectorSolid(
  wasm: ManifoldToplevel,
  keep: Keep,
  opts: CsgOptions,
  shrink: number,
  variant: MixupVariant = 1,
  sectorIdx = 0,
): Manifold {
  const t = opts.sphereCenterFactor;
  const c = 0.5 * t;
  const rBall = opts.sphereRadius - shrink;
  const boxR = shrink > 0 ? opts.boxRound : 0;

  const C: Vec3 = [c, c, t];
  const a = normalize(C);
  const uDir = normalize([1, 1, -1]);
  const vDir = cross(a, uDir);

  let solid = keep(keep(wasm.Manifold.sphere(rBall, opts.segments)).translate(C));
  solid = keep(solid.intersect(roundedBox(wasm, keep, boxR)));

  const th0 = (sectorIdx * Math.PI) / variant;
  const th1 = ((sectorIdx + 1) * Math.PI) / variant;
  const nLo: Vec3 = [
    Math.sin(th0) * vDir[0] + Math.cos(th0) * uDir[0],
    Math.sin(th0) * vDir[1] + Math.cos(th0) * uDir[1],
    Math.sin(th0) * vDir[2] + Math.cos(th0) * uDir[2],
  ];
  const nHi: Vec3 = [
    -Math.sin(th1) * vDir[0] - Math.cos(th1) * uDir[0],
    -Math.sin(th1) * vDir[1] - Math.cos(th1) * uDir[1],
    -Math.sin(th1) * vDir[2] - Math.cos(th1) * uDir[2],
  ];

  // Always keep Skewb center half uDir·x <= -shrink, plus radial slice walls for variant > 1
  solid = keep(solid.intersect(halfSpace(wasm, keep, uDir, -shrink)));
  if (variant > 1) {
    if (sectorIdx > 0) solid = keep(solid.intersect(halfSpace(wasm, keep, nLo, -shrink)));
    if (sectorIdx < variant - 1) solid = keep(solid.intersect(halfSpace(wasm, keep, nHi, -shrink)));
  }

  if (shrink > 0 && opts.cutRound > 1e-5) {
    const r = opts.cutRound;
    if (variant === 1) {
      solid = bevelEdge(wasm, keep, solid, uDir, -shrink, [0, 0, 1], r);
    } else {
      solid = bevelEdge(wasm, keep, solid, nLo, -shrink, [0, 0, 1], r);
      solid = bevelEdge(wasm, keep, solid, nHi, -shrink, [0, 0, 1], r);
    }
    const rFace = Math.sqrt(Math.max(1e-6, rBall * rBall - (t - 1) * (t - 1)));
    const cone = keep(
      keep(wasm.Manifold.cylinder(r + 0.02, rFace + 0.02, rFace - r, opts.segments)).translate([c, c, 1.0 - r]),
    );
    const keepBelow = halfSpace(wasm, keep, [0, 0, 1], 1.0 - r);
    const bevelRegion = keep(keepBelow.add(cone));
    solid = keep(solid.intersect(bevelRegion));
  }

  const parts = solid.decompose().map(keep);
  return parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));
}

/** Cut a raised vinyl sticker for outer face `face` out of a margin-inset piece solid. */
function stickerSlab(wasm: ManifoldToplevel, keep: Keep, inset: Manifold, face: FaceId): ColoredPart | null {
  const n = FACE_NORMAL[face];
  const outer = 1 - LOOK.stickerOuterMarginMm * MM;
  let s = keep(inset.intersect(halfSpace(wasm, keep, scale(n, -1), -(1 - LOOK.stickerDepth))));
  for (let k = 0; k < 3; k++) {
    if (Math.abs(n[k]) > 0.5) continue;
    const e: Vec3 = [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0];
    s = keep(s.intersect(halfSpace(wasm, keep, e, outer)));
    s = keep(s.intersect(halfSpace(wasm, keep, scale(e, -1), outer)));
  }
  if (s.isEmpty() || s.volume() < 1e-9) return null;
  const lift = LOOK.stickerLiftMm * MM;
  s = keep(s.translate([n[0] * lift, n[1] * lift, n[2] * lift]));
  return { localFace: face, ...toShadedMesh(s.getMesh(), [face]) };
}

function stickerShrink(opts: CsgOptions): number {
  return opts.gap / 2 + LOOK.stickerCutMarginMm * MM;
}

function buildHalfCircleSolid(wasm: ManifoldToplevel, keep: Keep, opts: CsgOptions, shrink: number): Manifold {
  return buildSectorSolid(wasm, keep, opts, shrink, 1, 0);
}

/**
 * Convert a Manifold solid into vertex-shaded MeshData with automatic crease splitting (`>38°`)
 * and subtle depth shading so deep stickerless seams read crisply.
 */
function toShadedMesh(mesh: Mesh, outerFaces: readonly FaceId[]): MeshData {
  const nTri = mesh.triVerts.length / 3;
  const numProp = mesh.numProp;
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;

  const getPos = (v: number): Vec3 => [vp[v * numProp], vp[v * numProp + 1], vp[v * numProp + 2]];

  const triN: Vec3[] = new Array(nTri);
  const triA: number[] = new Array(nTri);
  for (let t = 0; t < nTri; t++) {
    const a = getPos(tv[3 * t]);
    const b = getPos(tv[3 * t + 1]);
    const c = getPos(tv[3 * t + 2]);
    const cr = cross(sub(b, a), sub(c, a));
    const l = length(cr);
    triN[t] = l > 1e-12 ? scale(cr, 1 / l) : [0, 0, 1];
    triA[t] = l;
  }

  const vertTris = new Map<number, number[]>();
  for (let t = 0; t < nTri; t++) {
    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      let arr = vertTris.get(v);
      if (!arr) {
        arr = [];
        vertTris.set(v, arr);
      }
      arr.push(t);
    }
  }

  const COS_CREASE = Math.cos((38 * Math.PI) / 180);
  const positions = new Float32Array(nTri * 9);
  const normals = new Float32Array(nTri * 9);
  const colors = new Float32Array(nTri * 9);
  const indices = new Uint32Array(nTri * 3);

  const outerNormals = outerFaces.map((f) => FACE_NORMAL[f]);

  for (let t = 0; t < nTri; t++) {
    const fn = triN[t];
    let maxOuterDot = -1;
    for (const on of outerNormals) {
      const d = dot(fn, on);
      if (d > maxOuterDot) maxOuterDot = d;
    }

    for (let k = 0; k < 3; k++) {
      const v = tv[3 * t + k];
      const p = getPos(v);
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const nt of vertTris.get(v)!) {
        if (dot(fn, triN[nt]) >= COS_CREASE) {
          nx += triN[nt][0] * triA[nt];
          ny += triN[nt][1] * triA[nt];
          nz += triN[nt][2] * triA[nt];
        }
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      const idx = 3 * (3 * t + k);
      positions[idx] = p[0];
      positions[idx + 1] = p[1];
      positions[idx + 2] = p[2];
      normals[idx] = nx / nl;
      normals[idx + 1] = ny / nl;
      normals[idx + 2] = nz / nl;

      const rMax = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
      let shade = 1.0;
      if (maxOuterDot < 0.72) {
        shade = rMax < 0.90 ? LOOK.underShade : LOOK.wallShade;
      } else if (rMax < 0.96) {
        shade = LOOK.wallShade;
      }
      colors[idx] = shade;
      colors[idx + 1] = shade;
      colors[idx + 2] = shade;
      indices[3 * t + k] = 3 * t + k;
    }
  }

  return { positions, normals, colors, indices };
}

function toPickMesh(mesh: Mesh): PickMeshData {
  const vp = mesh.vertProperties;
  const nVert = vp.length / mesh.numProp;
  const positions = new Float32Array(nVert * 3);
  for (let i = 0; i < nVert; i++) {
    positions[3 * i] = vp[i * mesh.numProp];
    positions[3 * i + 1] = vp[i * mesh.numProp + 1];
    positions[3 * i + 2] = vp[i * mesh.numProp + 2];
  }
  return { positions, indices: new Uint32Array(mesh.triVerts) };
}

/** Build the watertight piece geometries (0=Center, 1=Corner, 2..2+variant-1 = Sectors). */
export function buildAllShapeGeometries(
  wasm: ManifoldToplevel,
  opts: CsgOptions,
  variantOrExact: MixupVariant | boolean = 1,
  computeExactArg = false,
): ShapeGeometry[] {
  const variant: MixupVariant = typeof variantOrExact === 'number' ? variantOrExact : 1;
  const computeExact = typeof variantOrExact === 'boolean' ? variantOrExact : computeExactArg;
  const shrink = opts.gap / 2;

  const center = scoped((keep) => {
    const body = buildCenterSolid(wasm, keep, opts, shrink);
    const vol = computeExact ? buildCenterSolid(wasm, keep, opts, 0).volume() : body.volume();
    const comps = body.decompose().map(keep).length;
    const st = stickerSlab(wasm, keep, buildCenterSolid(wasm, keep, opts, stickerShrink(opts)), 'F');
    return {
      parts: [{ localFace: 'F' as const, ...toShadedMesh(body.getMesh(), ['F']) }],
      body: toShadedMesh(body.getMesh(), ['F']),
      stickers: st ? [st] : [],
      pick: toPickMesh(body.getMesh()),
      volume: vol,
      components: comps,
    };
  });

  const corner = scoped((keep) => {
    const body = buildCornerSolid(wasm, keep, opts, shrink);
    const vol = computeExact ? buildCornerSolid(wasm, keep, opts, 0).volume() : body.volume();
    const comps = body.decompose().map(keep).length;
    const wU = keep(
      keep(body.intersect(halfSpace(wasm, keep, [1, -1, 0], 0))).intersect(halfSpace(wasm, keep, [0, -1, 1], 0)),
    );
    const wF = keep(
      keep(body.intersect(halfSpace(wasm, keep, [1, 0, -1], 0))).intersect(halfSpace(wasm, keep, [0, 1, -1], 0)),
    );
    const wR = keep(
      keep(body.intersect(halfSpace(wasm, keep, [-1, 1, 0], 0))).intersect(halfSpace(wasm, keep, [-1, 0, 1], 0)),
    );
    const parts: ColoredPart[] = [
      { localFace: 'U', ...toShadedMesh(wU.getMesh(), ['U']) },
      { localFace: 'F', ...toShadedMesh(wF.getMesh(), ['F']) },
      { localFace: 'R', ...toShadedMesh(wR.getMesh(), ['R']) },
    ];
    const inset = buildCornerSolid(wasm, keep, opts, stickerShrink(opts));
    const stickers: ColoredPart[] = [];
    for (const [face, wedge] of [
      ['U', [[1, -1, 0], [0, -1, 1]]],
      ['F', [[1, 0, -1], [0, 1, -1]]],
      ['R', [[-1, 1, 0], [-1, 0, 1]]],
    ] as const) {
      const w = keep(
        keep(inset.intersect(halfSpace(wasm, keep, [...wedge[0]] as Vec3, 0))).intersect(
          halfSpace(wasm, keep, [...wedge[1]] as Vec3, 0),
        ),
      );
      const st = stickerSlab(wasm, keep, w, face);
      if (st) stickers.push(st);
    }
    return {
      parts,
      body: toShadedMesh(body.getMesh(), ['U', 'F', 'R']),
      stickers,
      pick: toPickMesh(body.getMesh()),
      volume: vol,
      components: comps,
    };
  });

  const sectors: ShapeGeometry[] = [];
  for (let s = 0; s < variant; s++) {
    sectors.push(
      scoped((keep) => {
        const body = buildSectorSolid(wasm, keep, opts, shrink, variant, s);
        const vol = computeExact ? buildSectorSolid(wasm, keep, opts, 0, variant, s).volume() : body.volume();
        const comps = body.decompose().map(keep).length;
        const st = stickerSlab(
          wasm,
          keep,
          buildSectorSolid(wasm, keep, opts, stickerShrink(opts), variant, s),
          'F',
        );
        return {
          parts: [{ localFace: 'F' as const, ...toShadedMesh(body.getMesh(), ['F']) }],
          body: toShadedMesh(body.getMesh(), ['F']),
          stickers: st ? [st] : [],
          pick: toPickMesh(body.getMesh()),
          volume: vol,
          components: comps,
        };
      }),
    );
  }

  return [center, corner, ...sectors];
}

export { buildCenterSolid, buildCornerSolid, buildHalfCircleSolid, buildSectorSolid };

export async function loadManifold(wasmUrl?: string): Promise<ManifoldToplevel> {
  const { default: Module } = await import('manifold-3d');
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  return wasm;
}
