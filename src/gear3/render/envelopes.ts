import type { Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { type Vec3, cross, dot, normalize } from '../../puzzle/vec';
import type { Gear3ShapeId } from '../catalog';
import { GEAR_SPEC, SIX_COLORS } from '../config';
import { FACES, FACE_NORMAL } from '../geometry';

export type Keep = <M extends { delete(): void }>(m: M) => M;

/** One flat stickerable face plane of a polyhedral envelope (`n · x <= d`). */
export interface EnvelopeFace {
  readonly id: string;
  readonly normal: Vec3;
  readonly dist: number;
  readonly color: string;
}

/** One curved color zone on a rounded shape-mod envelope (Gear Ball, Barrel, Egg, Mastermorphix). */
export interface CurvedZone {
  readonly color: string;
  /** Optional bounding solid restricting this color zone (with black seam margins already inset!). */
  readonly clip: Manifold | null;
  /** Predicate returning true if a triangle centroid & outward normal lie on the outer curved shell. */
  readonly onShell: (pos: Vec3, normal: Vec3) => boolean;
}

/**
 * Outer shape-mod envelope that carves the unified 3×3×3 radial gear core into any of the
 * 17 Tier 1A puzzles!
 */
export interface ShapeEnvelope {
  readonly solid: Manifold;
  /** Planar faces that receive flat sliced inset stickers. */
  readonly faces: readonly EnvelopeFace[];
  /** Optional curved-surface color zones that receive conformal curved tiles with uniform black rims. */
  readonly curvedZones?: readonly CurvedZone[];
  /** Optional core sphere radius override (default: GEAR_SPEC.coreRadius). */
  readonly coreRadius?: number;
  /** Optional sticker inset margin override. */
  readonly stickerMargin?: number;
  /** Optional outer bounding radius for face labels / camera framing (default 1.0). */
  readonly outerRadius?: number;
}

export function orthoBasis(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(ref, n));
  const v = cross(n, u);
  return [u, v];
}

/** Half-space solid `{ x : n · x <= d }`, bounded inside a huge box of half-extent L. */
export function halfSpace(wasm: ManifoldToplevel, keep: Keep, n: Vec3, d: number, L = 6): Manifold {
  const unit = normalize(n);
  const [u, v] = orthoBasis(unit);
  const box = keep(keep(wasm.Manifold.cube([2 * L, 2 * L, 2 * L])).translate([-L, -L, -2 * L]));
  return keep(
    box.transform([
      u[0], u[1], u[2], 0,
      v[0], v[1], v[2], 0,
      unit[0], unit[1], unit[2], 0,
      unit[0] * d, unit[1] * d, unit[2] * d, 1,
    ]),
  );
}

/** Intersect a list of half-spaces `{ n · x <= d }` to build an exact convex polyhedron. */
export function polyhedronFromPlanes(
  wasm: ManifoldToplevel,
  keep: Keep,
  planes: readonly { normal: Vec3; dist: number }[],
): Manifold {
  let solid = keep(wasm.Manifold.cube([8, 8, 8], true));
  for (const pl of planes) {
    solid = keep(solid.intersect(halfSpace(wasm, keep, pl.normal, pl.dist)));
  }
  return solid;
}

/** Standard bevelled 60 mm cube (`[-1, 1]³` with chamfered edges and vertices). */
function buildBevelledCubeEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const faces: EnvelopeFace[] = FACES.map((f) => ({
    id: f,
    normal: FACE_NORMAL[f],
    dist: 1.0,
    color: SIX_COLORS[f],
  }));

  const planes: { normal: Vec3; dist: number }[] = faces.map((f) => ({ normal: f.normal, dist: f.dist }));

  // 12 edge chamfers: (±x ± y) / √2 <= (2 - cubeEdgeBevel) / √2
  const edgeD = (2 - GEAR_SPEC.cubeEdgeBevel) * Math.SQRT1_2;
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      planes.push({ normal: normalize([s1, s2, 0]), dist: edgeD });
      planes.push({ normal: normalize([s1, 0, s2]), dist: edgeD });
      planes.push({ normal: normalize([0, s1, s2]), dist: edgeD });
    }
  }

  // 8 vertex chamfers: (±x ± y ± z) / √3 <= (3 - cubeVertexBevel) / √3
  const vtxD = (3 - GEAR_SPEC.cubeVertexBevel) / Math.sqrt(3);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        planes.push({ normal: normalize([sx, sy, sz]), dist: vtxD });
      }
    }
  }

  return {
    solid: polyhedronFromPlanes(wasm, keep, planes),
    faces,
    coreRadius: GEAR_SPEC.coreRadius,
    outerRadius: 1.0,
  };
}

/** #6 Gear Ball: sphere of radius 1.16 with 6 octahedral color zones separated by crisp black seams. */
function buildGearBallEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const R = 1.16;
  const solid = keep(wasm.Manifold.sphere(R, 64));
  const seam = 0.032; // black plastic rim half-width between adjacent spherical color zones

  // Each of the 6 color zones is the pyramid where face f's normal dominates the 4 orthogonal faces by >= seam!
  const curvedZones: CurvedZone[] = FACES.map((f) => {
    const nf = FACE_NORMAL[f];
    const planes: { normal: Vec3; dist: number }[] = [];
    for (const other of FACES) {
      const no = FACE_NORMAL[other];
      if (Math.abs(dot(nf, no)) > 0.5) continue; // skip self & opposite
      // Keep points where (no - nf) · x <= -seam * sqrt(2)
      planes.push({
        normal: normalize([no[0] - nf[0], no[1] - nf[1], no[2] - nf[2]]),
        dist: -seam,
      });
    }
    const clip = polyhedronFromPlanes(wasm, keep, planes);
    return {
      color: SIX_COLORS[f],
      clip,
      onShell: (pos, normal) => {
        const r = Math.hypot(pos[0], pos[1], pos[2]);
        if (r < R - 0.025) return false;
        const radialDot = (pos[0] * normal[0] + pos[1] * normal[1] + pos[2] * normal[2]) / r;
        return radialDot > 0.85;
      },
    };
  });

  return {
    solid,
    faces: [],
    curvedZones,
    coreRadius: 0.84,
    outerRadius: R,
  };
}

const ROT_Z_TO_Y_MAT4: Mat4 = [
  1, 0, 0, 0,
  0, 0, -1, 0,
  0, 1, 0, 0,
  0, 0, 0, 1,
]; // maps (x, y, z) -> (x, z, -y): revolves around +Y!

/** #7 Gear Barrel / Gear Cylinder: vertical cylinder along Y with bevelled flat U/D caps & 4 curved side bands. */
function buildGearBarrelEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const R = 1.08;
  const H = 1.0;
  const bev = 0.055;
  // Build bevelled cylinder via CrossSection revolve around +Z, then rotate Z -> Y!
  const profile: Vec2[] = [
    [0, -H],
    [R - bev, -H],
    [R, -H + bev],
    [R, H - bev],
    [R - bev, H],
    [0, H],
  ];
  const cs = keep(new wasm.CrossSection([profile], 'Positive'));
  const cylZ = keep(wasm.Manifold.revolve(cs, 64));
  const solid = keep(cylZ.transform(ROT_Z_TO_Y_MAT4));

  const faces: EnvelopeFace[] = [
    { id: 'U', normal: [0, 1, 0], dist: H, color: SIX_COLORS.U },
    { id: 'D', normal: [0, -1, 0], dist: H, color: SIX_COLORS.D },
  ];

  // 4 curved cylindrical lateral zones (F, B, R, L) bounded by y in [-(H - bev - 0.02), +(H - bev - 0.02)]
  // and diagonal seams |x| vs |z| inset by 0.032!
  const sideFaces = ['F', 'B', 'R', 'L'] as const;
  const seam = 0.032;
  const yLim = H - bev - 0.028;
  const curvedZones: CurvedZone[] = sideFaces.map((f) => {
    const nf = FACE_NORMAL[f];
    const planes: { normal: Vec3; dist: number }[] = [
      { normal: [0, 1, 0], dist: yLim },
      { normal: [0, -1, 0], dist: yLim },
    ];
    for (const other of sideFaces) {
      const no = FACE_NORMAL[other];
      if (Math.abs(dot(nf, no)) > 0.5) continue;
      planes.push({
        normal: normalize([no[0] - nf[0], 0, no[2] - nf[2]]),
        dist: -seam,
      });
    }
    const clip = polyhedronFromPlanes(wasm, keep, planes);
    return {
      color: SIX_COLORS[f],
      clip,
      onShell: (pos, normal) => {
        const rho = Math.hypot(pos[0], pos[2]);
        if (rho < R - 0.022 || Math.abs(pos[1]) > H - bev + 0.005) return false;
        const radDot = (pos[0] * normal[0] + pos[2] * normal[2]) / rho;
        return radDot > 0.85;
      },
    };
  });

  return {
    solid,
    faces,
    curvedZones,
    coreRadius: 0.82,
    outerRadius: R,
  };
}

/** #8 Gear Egg: asymmetric smooth ovoid revolved around +Y, glossy crimson-red tiles on black gear core. */
function buildGearEggEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  // Smooth mathematical egg curve: y(t) = 1.24 * cos(t) + 0.08 (t in [0, π]: top tip y=+1.32, bottom y=-1.16)
  // Radius r(t) = 1.00 * sin(t) * (1 - 0.21 * cos(t)) -> plump bottom half, graceful tapered top tip!
  const profile: Vec2[] = [];
  const N = 48;
  const eggR = (t: number) => 1.01 * Math.sin(t) * (1 - 0.20 * Math.cos(t));
  const eggY = (t: number) => 1.24 * Math.cos(t) + 0.07;

  // Build CCW profile in (r >= 0, z) plane from south pole (t = π) to north pole (t = 0)
  for (let i = N; i >= 0; i--) {
    const t = (i / N) * Math.PI;
    const r = i === 0 || i === N ? 0 : Math.max(0, eggR(t));
    profile.push([r, eggY(t)]);
  }
  const cs = keep(new wasm.CrossSection([profile], 'Positive'));
  const eggZ = keep(wasm.Manifold.revolve(cs, 64));
  const solid = keep(eggZ.transform(ROT_Z_TO_Y_MAT4));

  // Helper to evaluate analytic egg surface radius at height y (for exact shell detection).
  const expectedR = (y: number): number => {
    const c = Math.max(-1, Math.min(1, (y - 0.07) / 1.24));
    const s = Math.sqrt(Math.max(0, 1 - c * c));
    return 1.01 * s * (1 - 0.20 * c);
  };

  // Glossy Meffert's Crimson Red monochrome egg tiles over the dark black gear mechanism!
  const curvedZones: CurvedZone[] = [
    {
      color: '#d62436',
      clip: null,
      onShell: (pos, normal) => {
        const y = pos[1];
        if (y < -1.19 || y > 1.34) return false;
        const rho = Math.hypot(pos[0], pos[2]);
        const rExp = expectedR(y);
        // Near poles or along curved ovoid wall: check distance to egg surface & outward normal!
        const dist = Math.hypot(rho - rExp, 0);
        const nearPole = y > 1.25 || y < -1.09;
        if (!nearPole && Math.abs(dist) > 0.032) return false;
        const radDot = pos[0] * normal[0] + pos[1] * normal[1] + pos[2] * normal[2];
        return radDot > 0.35;
      },
    },
  ];

  return {
    solid,
    faces: [],
    curvedZones,
    coreRadius: 0.78,
    outerRadius: 1.32,
  };
}

/** #9 Gear Mastermorphix: pillowed 4-color tetrahedron (intersection of 4 spheres centered on opposite vertices). */
function buildGearMastermorphixEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  // 4 tetrahedral face normals pointing at UFL, DFR, UBR, DBL:
  const tetFaces: readonly { normal: Vec3; color: string }[] = [
    { normal: normalize([-1, 1, 1]), color: SIX_COLORS.F },  // Green
    { normal: normalize([1, -1, 1]), color: SIX_COLORS.R },  // Red
    { normal: normalize([1, 1, -1]), color: SIX_COLORS.B },  // Blue
    { normal: normalize([-1, -1, -1]), color: SIX_COLORS.D }, // Yellow
  ];
  const Rs = 2.65;
  const offset = 1.66; // face center radius = Rs - offset = 0.99 (tips at 1.57, edges at 1.31)
  const sphere = keep(wasm.Manifold.sphere(Rs, 72));
  const caps = tetFaces.map((f) =>
    keep(sphere.translate([-f.normal[0] * offset, -f.normal[1] * offset, -f.normal[2] * offset])),
  );
  let solid = caps[0];
  for (let i = 1; i < caps.length; i++) solid = keep(solid.intersect(caps[i]));

  // Each of the 4 tetrahedral faces gets its curved zone bounded away from the other 3 faces by `seam`!
  const seam = 0.036;
  const curvedZones: CurvedZone[] = tetFaces.map((f, idx) => {
    const nf = f.normal;
    const planes: { normal: Vec3; dist: number }[] = [];
    for (let j = 0; j < tetFaces.length; j++) {
      if (j === idx) continue;
      const no = tetFaces[j].normal;
      // Keep points where (no - nf) · x <= -seam
      planes.push({
        normal: normalize([no[0] - nf[0], no[1] - nf[1], no[2] - nf[2]]),
        dist: -seam,
      });
    }
    const clip = polyhedronFromPlanes(wasm, keep, planes);
    const cx = -nf[0] * offset;
    const cy = -nf[1] * offset;
    const cz = -nf[2] * offset;
    return {
      color: f.color,
      clip,
      onShell: (pos, normal) => {
        const dx = pos[0] - cx;
        const dy = pos[1] - cy;
        const dz = pos[2] - cz;
        const d = Math.hypot(dx, dy, dz);
        if (Math.abs(d - Rs) > 0.03) return false;
        return (dx * normal[0] + dy * normal[1] + dz * normal[2]) / d > 0.85;
      },
    };
  });

  return {
    solid,
    faces: [],
    curvedZones,
    coreRadius: 0.76,
    outerRadius: 1.56,
  };
}

/** Distinct high-contrast 20-color palette for multi-faced LanLan polyhedral Gear Cubes (8–20 faces). */
export const POLY_PALETTE: readonly string[] = [
  '#f5f5f2', // 0 white
  '#ffd21f', // 1 yellow
  '#11a94f', // 2 green
  '#1557d6', // 3 blue
  '#d0142c', // 4 red
  '#ff6b1a', // 5 orange
  '#8b2fc9', // 6 purple
  '#06b6d4', // 7 cyan
  '#ec4899', // 8 magenta/pink
  '#84cc16', // 9 lime
  '#14b8a6', // 10 teal
  '#f59e0b', // 11 amber/gold
  '#6366f1', // 12 indigo
  '#a855f7', // 13 violet
  '#f43f5e', // 14 rose
  '#22c55e', // 15 bright emerald
  '#38bdf8', // 16 sky blue
  '#eab308', // 17 warm yellow
  '#fb7185', // 18 coral
  '#94a3b8', // 19 silver/slate
];

/**
 * Build a cleanly chamfered convex polyhedron from a set of stickerable faces `{ normal, dist, color }`.
 * Automatically adds subtle bevel planes along every pair of adjacent faces (`dot(n1, n2) > -0.85`)
 * so polyhedral edges catch crisp studio highlights without ever eroding the flat sticker zones!
 */
export function buildBevelledPolyhedron(
  wasm: ManifoldToplevel,
  keep: Keep,
  faces: readonly EnvelopeFace[],
  bevelDepth = 0.032,
  extraPlanes: readonly { normal: Vec3; dist: number }[] = [],
): Manifold {
  const planes: { normal: Vec3; dist: number }[] = faces.map((f) => ({ normal: f.normal, dist: f.dist }));
  for (let i = 0; i < faces.length; i++) {
    for (let j = i + 1; j < faces.length; j++) {
      const ni = normalize(faces[i].normal);
      const nj = normalize(faces[j].normal);
      const c = dot(ni, nj);
      if (c < -0.85 || c > 0.999) continue; // skip opposite or duplicate normals
      const bis = normalize([ni[0] + nj[0], ni[1] + nj[1], ni[2] + nj[2]]);
      // Distance of the intersection line along bisector: (d_i + d_j) / (2 * cos(theta/2))
      const cosHalf = Math.sqrt((1 + c) * 0.5);
      const ridgeDist = (faces[i].dist + faces[j].dist) / (2 * cosHalf);
      planes.push({ normal: bis, dist: ridgeDist - bevelDepth });
    }
  }
  planes.push(...extraPlanes);
  return polyhedronFromPlanes(wasm, keep, planes);
}

/** #10 Gear Octahedron: 8 equilateral triangular faces centered on (±1,±1,±1)/√3; 6 vertices on ±X, ±Y, ±Z. */
function buildGearOctahedronEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const d = 1.00;
  const signs: readonly Vec3[] = [
    [1, 1, 1],
    [-1, 1, 1],
    [1, -1, 1],
    [-1, -1, 1],
    [1, 1, -1],
    [-1, 1, -1],
    [1, -1, -1],
    [-1, -1, -1],
  ];
  const faces: EnvelopeFace[] = signs.map((s, i) => ({
    id: `O${i}`,
    normal: normalize(s),
    dist: d,
    color: POLY_PALETTE[i],
  }));
  // Subtle tip-rounding planes on the 6 sharp vertices (±X, ±Y, ±Z) at 1.54 (vs sharp √3 = 1.732)
  const tipClips = FACES.map((f) => ({ normal: FACE_NORMAL[f], dist: 1.52 }));
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.036, tipClips),
    faces,
    coreRadius: 0.78,
    stickerMargin: 0.032,
    outerRadius: 1.52,
  };
}

/** #11 Gear Rhombic Dodecahedron: 12 rhombic faces centered directly on the 12 cube edges! */
function buildGearRhombicDodecahedronEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const d = 1.03;
  const edgeDirs: readonly Vec3[] = [
    [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
    [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
    [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  ];
  const faces: EnvelopeFace[] = edgeDirs.map((v, i) => ({
    id: `RD${i}`,
    normal: normalize(v),
    dist: d,
    color: POLY_PALETTE[i],
  }));
  const tipClips = FACES.map((f) => ({ normal: FACE_NORMAL[f], dist: 1.38 }));
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.026, tipClips),
    faces,
    coreRadius: 0.80,
    stickerMargin: 0.030,
    outerRadius: 1.38,
  };
}

/** #12 Gear Cuboctahedron (Truncated Cube / Tetrakaidecahedron): 6 octagonal cube faces + 8 triangular corner faces! */
function buildGearCuboctahedronEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const faces: EnvelopeFace[] = [
    ...FACES.map((f) => ({
      id: f,
      normal: FACE_NORMAL[f],
      dist: 1.00,
      color: SIX_COLORS[f],
    })),
    ...([
      [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1],
      [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1],
    ] as Vec3[]).map((v, i) => ({
      id: `T${i}`,
      normal: normalize(v),
      dist: 1.24, // deep corner truncation exposing 8 crisp triangles + 6 octagons!
      color: POLY_PALETTE[6 + i],
    })),
  ];
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.022),
    faces,
    coreRadius: 0.84,
    stickerMargin: 0.032,
    outerRadius: 1.24,
  };
}

/** #13 Gear Truncated 4 Corners: 6 cube faces + 4 alternating tetrahedral corner truncations (10 faces total!). */
function buildGearTruncated4CornersEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const truncDirs: readonly Vec3[] = [
    [-1, 1, 1],   // UFL
    [1, -1, 1],   // DFR
    [1, 1, -1],   // UBR
    [-1, -1, -1], // DBL
  ];
  const faces: EnvelopeFace[] = [
    ...FACES.map((f) => ({
      id: f,
      normal: FACE_NORMAL[f],
      dist: 1.00,
      color: SIX_COLORS[f],
    })),
    ...truncDirs.map((v, i) => ({
      id: `C4_${i}`,
      normal: normalize(v),
      dist: 1.20,
      color: POLY_PALETTE[6 + i],
    })),
  ];
  // Subtle vertex chamfers on the 4 remaining sharp cubic corners!
  const sharpCorners: readonly Vec3[] = [
    [1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1],
  ];
  const sharpChamfers = sharpCorners.map((v) => ({
    normal: normalize(v),
    dist: (3 - GEAR_SPEC.cubeVertexBevel) / Math.sqrt(3),
  }));
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.026, sharpChamfers),
    faces,
    coreRadius: 0.84,
    stickerMargin: 0.032,
    outerRadius: 1.20,
  };
}

/** #14 Gear Hexagonal Prism: 2 flat hexagonal caps (U/D) + 6 rectangular lateral faces around Y! */
function buildGearHexagonalPrismEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const faces: EnvelopeFace[] = [
    { id: 'U', normal: [0, 1, 0], dist: 1.00, color: SIX_COLORS.U },
    { id: 'D', normal: [0, -1, 0], dist: 1.00, color: SIX_COLORS.D },
  ];
  const sideColors = [
    SIX_COLORS.F,
    SIX_COLORS.R,
    POLY_PALETTE[6], // purple
    SIX_COLORS.B,
    SIX_COLORS.L,
    POLY_PALETTE[7], // cyan
  ];
  for (let k = 0; k < 6; k++) {
    const ang = (k * Math.PI) / 3;
    faces.push({
      id: `HP${k}`,
      normal: [Math.sin(ang), 0, Math.cos(ang)],
      dist: 1.00,
      color: sideColors[k],
    });
  }
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.032),
    faces,
    coreRadius: 0.82,
    stickerMargin: 0.032,
    outerRadius: 1.28,
  };
}

/** #15 Gear Hexagonal Dipyramid: 12 isosceles triangular faces (2 six-sided pyramids base-to-base along Y)! */
function buildGearHexagonalDipyramidEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const rEq = 1.18;
  const H = 1.54;
  const d = (H * rEq) / Math.hypot(H, rEq); // ~0.938
  const faces: EnvelopeFace[] = [];
  for (let k = 0; k < 6; k++) {
    const ang = (k * Math.PI) / 3;
    const sx = Math.sin(ang);
    const cz = Math.cos(ang);
    faces.push({
      id: `HD_U${k}`,
      normal: normalize([H * sx, rEq, H * cz]),
      dist: d,
      color: POLY_PALETTE[k],
    });
    faces.push({
      id: `HD_D${k}`,
      normal: normalize([H * sx, -rEq, H * cz]),
      dist: d,
      color: POLY_PALETTE[6 + k],
    });
  }
  // Subtly blunt the two sharp polar tips at y = ±1.42
  const tipClips = [
    { normal: [0, 1, 0] as Vec3, dist: 1.42 },
    { normal: [0, -1, 0] as Vec3, dist: 1.42 },
  ];
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.026, tipClips),
    faces,
    coreRadius: 0.76,
    stickerMargin: 0.028,
    outerRadius: 1.44,
  };
}

/** #16 Gear Hexadecahedron: 16-faced Gyroelongated Square Dipyramid (Johnson Solid J17)! */
function buildGearHexadecahedronEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  // Exact vertices of gyroelongated square dipyramid scaled for inscribed radius ~1.02:
  const s = 1.46;
  const r1 = s / Math.SQRT2;
  const h1 = (s * 0.42045);
  const h2 = h1 + s * 0.64; // crisp 16-face diamond silhouette
  const topSq: Vec3[] = [0, 1, 2, 3].map((k) => {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    return [r1 * Math.cos(a), h1, r1 * Math.sin(a)];
  });
  const botSq: Vec3[] = [0, 1, 2, 3].map((k) => {
    const a = (k * Math.PI) / 2;
    return [r1 * Math.cos(a), -h1, r1 * Math.sin(a)];
  });
  const apexT: Vec3 = [0, h2, 0];
  const apexB: Vec3 = [0, -h2, 0];

  const makeFace = (id: string, a: Vec3, b: Vec3, c: Vec3, color: string): EnvelopeFace => {
    let n = normalize(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    let dist = dot(n, a);
    if (dist < 0) {
      n = [-n[0], -n[1], -n[2]];
      dist = -dist;
    }
    return { id, normal: n, dist, color };
  };

  const faces: EnvelopeFace[] = [];
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    faces.push(makeFace(`H16_T${k}`, apexT, topSq[k], topSq[kn], POLY_PALETTE[k]));
    faces.push(makeFace(`H16_B${k}`, apexB, botSq[kn], botSq[k], POLY_PALETTE[4 + k]));
    faces.push(makeFace(`H16_U${k}`, topSq[k], botSq[k], botSq[kn], POLY_PALETTE[8 + k]));
    faces.push(makeFace(`H16_L${k}`, botSq[kn], topSq[k], topSq[kn], POLY_PALETTE[12 + k]));
  }
  const tipClips = [
    { normal: [0, 1, 0] as Vec3, dist: h2 - 0.12 },
    { normal: [0, -1, 0] as Vec3, dist: h2 - 0.12 },
  ];
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.020, tipClips),
    faces,
    coreRadius: 0.78,
    stickerMargin: 0.026,
    outerRadius: h2 - 0.1,
  };
}

/** #17 Gear Icosahedron: 20 congruent equilateral triangular faces in exact pyritohedral alignment on X, Y, Z! */
function buildGearIcosahedronEnvelope(wasm: ManifoldToplevel, keep: Keep): ShapeEnvelope {
  const phi = (1 + Math.sqrt(5)) / 2;
  const invPhi = 1 / phi;
  const rawNormals: Vec3[] = [];
  // 8 (±1, ±1, ±1) normals
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) rawNormals.push([sx, sy, sz]);
    }
  }
  // 12 cyclic permutations of (0, ±1/φ, ±φ)
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      rawNormals.push([0, s1 * invPhi, s2 * phi]);
      rawNormals.push([s1 * invPhi, s2 * phi, 0]);
      rawNormals.push([s2 * phi, 0, s1 * invPhi]);
    }
  }
  const d = 1.07;
  const faces: EnvelopeFace[] = rawNormals.map((v, i) => ({
    id: `IC${i}`,
    normal: normalize(v),
    dist: d,
    color: POLY_PALETTE[i % POLY_PALETTE.length],
  }));
  return {
    solid: buildBevelledPolyhedron(wasm, keep, faces, 0.018),
    faces,
    coreRadius: 0.82,
    stickerMargin: 0.024,
    outerRadius: 1.34,
  };
}

/** Build the outer shape-mod envelope for a given `Gear3ShapeId`. */
export function buildShapeEnvelope(wasm: ManifoldToplevel, keep: Keep, shape: Gear3ShapeId): ShapeEnvelope {
  switch (shape) {
    case 'cube':
    case 'geary-cube':
    case 'valentine-cube':
      return buildBevelledCubeEnvelope(wasm, keep);
    case 'ball':
      return buildGearBallEnvelope(wasm, keep);
    case 'barrel':
      return buildGearBarrelEnvelope(wasm, keep);
    case 'egg':
      return buildGearEggEnvelope(wasm, keep);
    case 'mastermorphix':
      return buildGearMastermorphixEnvelope(wasm, keep);
    case 'octahedron':
      return buildGearOctahedronEnvelope(wasm, keep);
    case 'rhombic-dodecahedron':
      return buildGearRhombicDodecahedronEnvelope(wasm, keep);
    case 'cuboctahedron':
      return buildGearCuboctahedronEnvelope(wasm, keep);
    case 'truncated-4-corners':
      return buildGearTruncated4CornersEnvelope(wasm, keep);
    case 'hexagonal-prism':
      return buildGearHexagonalPrismEnvelope(wasm, keep);
    case 'hexagonal-dipyramid':
      return buildGearHexagonalDipyramidEnvelope(wasm, keep);
    case 'hexadecahedron':
      return buildGearHexadecahedronEnvelope(wasm, keep);
    case 'icosahedron':
      return buildGearIcosahedronEnvelope(wasm, keep);
    default:
      return buildBevelledCubeEnvelope(wasm, keep);
  }
}

/** Helper for building clean 2D rounded gear / star CrossSections in `pieces.ts`. */
export function makeClosedPolygon(pts: Vec2[]): Vec2[][] {
  return [pts];
}

