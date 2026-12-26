import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { CUBE_GROUP, UF_FRAME } from '../../gear3/geometry';
import type { Gear3Model } from '../../gear3/model';
import { type Keep, halfSpace } from '../../gear3/render/envelopes';
import {
  type Gear3Geometry,
  type PiecePartGeometry,
  type StickerMesh,
  buildCreasedBodyData,
  mat4Of,
  radialCone,
  rawPickData,
} from '../../gear3/render/pieces';
import { type Mat3, type Vec3, cross, dot, mat3Vec, normalize } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { BEVEL, CUTS, DODECA_FACES, FACE_DIST, INSIDE, PHI, STICKER } from '../config';

/**
 * The pieces, cut from a real dodecahedron. Each footprint is a cone from the centre, and the
 * footprints are disjoint, so nothing can overlap at rest; while a face turns, the six-tooth cogs roll
 * on the twenty-tooth ring. That ring runs through the corners AND the edge bases: the two prongs of
 * the bracket-shaped sticker are its teeth at ±9° from the base, the corners carry those at 27°, 45°
 * and 63°.
 */

const Z0 = 0.42;
const Z1 = 2.4;
const ROT_Z_TO_X: Mat3 = [0, 0, 1, 1, 0, 0, 0, 1, 0];
const ROT_Z_TO_Y: Mat3 = [0, 1, 0, 0, 0, 1, 1, 0, 0];

const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** 0 in the valley, 1 on the tooth, straight flanks between; `u` = angle from the tooth in tooth pitches. */
function toothHeight(u: number, tipFrac: number, rootFrac: number): number {
  const t = (Math.abs(u) - tipFrac / 2) / (0.5 - rootFrac / 2 - tipFrac / 2);
  return 1 - Math.min(1, Math.max(0, t));
}

/** The twenty-tooth ring as a polar curve on the plane z = 1. */
function ringOutline(): Vec2[] {
  const { ringTip, ringRoot, ringTipFrac: tipFrac, ringRootFrac: rootFrac } = CUTS;
  const teeth = 20;
  // Break points of the profile, plus samples on the flanks and arcs between them.
  const a = tipFrac / 2;
  const b = 0.5 - rootFrac / 2;
  const right = [0, a / 2, a, a + (b - a) / 4, a + (b - a) / 2, a + (3 * (b - a)) / 4, b, (b + 0.5) / 2];
  const us = [...right.slice(1).reverse().map((u) => -u), ...right, 0.5];
  const pts: Vec2[] = [];
  for (let k = 0; k < teeth; k++) {
    for (const u of us) {
      const ang = Math.PI / 4 + ((k + u) * 2 * Math.PI) / teeth;
      const r = 1 / (ringRoot + (ringTip - ringRoot) * toothHeight(u, tipFrac, rootFrac));
      pts.push([r * Math.cos(ang), r * Math.sin(ang)]);
    }
  }
  return pts;
}

/** Everything on the far side of the toothed cut round +Z, i.e. steeper than the ring's teeth. */
function ringConeZ(wasm: ManifoldToplevel, keep: Keep): Manifold {
  return radialCone(keep(new wasm.CrossSection([ringOutline()], 'Positive')), keep, 0.14, Z1);
}

/** Hub and six parallel-sided, round-ended teeth, on the plane z = 1 of the cog's axis. */
function cogOutline(wasm: ManifoldToplevel, keep: Keep): CrossSection {
  const { cogHub, cogTip, cogTooth } = CUTS;
  const r = cogTooth / 2;
  const bar = keep(
    wasm.CrossSection.hull([keep(wasm.CrossSection.circle(r, 32)), keep(keep(wasm.CrossSection.circle(r, 32)).translate([cogTip - r, 0]))]),
  );
  const teeth = [30, 90, 150, 210, 270, 330].map((deg) => keep(bar.rotate(deg)));
  return keep(wasm.CrossSection.union([keep(wasm.CrossSection.circle(cogHub, 96)), ...teeth]));
}

export interface GearMegaminxSolids {
  /** World-space solids in the solved position: 26 bases, then 12 cogs by edge index. */
  readonly parts: readonly Manifold[];
  readonly cogs: readonly Manifold[];
  readonly core: Manifold;
}

function dodecahedron(wasm: ManifoldToplevel, keep: Keep): Manifold {
  let solid = keep(wasm.Manifold.cube([4, 4, 4], true));
  const cut = (n: Vec3, d: number) => {
    solid = keep(solid.intersect(halfSpace(wasm, keep, n, d)));
  };
  for (const f of DODECA_FACES) cut(f.normal, FACE_DIST);
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [DODECA_FACES[i].normal, DODECA_FACES[j].normal];
      if (dot(a, b) < 0.4 || dot(a, b) > 0.5) continue;
      const n = normalize([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
      cut(n, PHI - BEVEL.edge * Math.sqrt((1 - dot(a, b)) / 2));
    }
  }
  const v: Vec3[] = [];
  for (const s of [1, -1]) for (const t of [1, -1]) {
    for (const u of [1, -1]) v.push([s, t, u]);
    v.push([0, s / PHI, t * PHI], [s / PHI, t * PHI, 0], [s * PHI, 0, t / PHI]);
  }
  for (const p of v) cut(normalize(p), Math.sqrt(3) - BEVEL.vertex);
  return solid;
}

export function buildSolids(wasm: ManifoldToplevel, keep: Keep, model: Gear3Model): GearMegaminxSolids {
  const shell = (r: number) => keep(wasm.Manifold.sphere(r, 96));
  const body = keep(dodecahedron(wasm, keep).subtract(shell(INSIDE.pieceMin)));
  const cogBody = keep(body.subtract(shell(INSIDE.cogMin)));

  const ringZ = ringConeZ(wasm, keep);
  const ringX = keep(ringZ.transform(mat4Of(ROT_Z_TO_X)));
  const ringY = keep(ringZ.transform(mat4Of(ROT_Z_TO_Y)));

  const corner = keep(keep(ringX.intersect(ringY)).intersect(ringZ));
  const square = (hx: number, hy: number) => keep(wasm.CrossSection.square([2 * hx, 2 * hy], true));
  const centre = radialCone(
    keep(square(CUTS.centreHalf - 0.03, CUTS.centreHalf - 0.03).offset(0.03, 'Round', 2, 16)),
    keep,
    Z0,
    Z1,
  );
  const onEdge = (region: CrossSection) => keep(radialCone(region, keep, Z0, Z1).transform(mat4Of(UF_FRAME)));
  const lobes = keep(
    keep(onEdge(keep(square(CUTS.baseHalf, 0.95).subtract(keep(wasm.CrossSection.circle(CUTS.pocket, 72))))).intersect(ringY)).intersect(ringZ),
  );
  // The plate under the cog joins the two halves of the edge base into one piece.
  const plate = keep(
    onEdge(keep(square(CUTS.baseHalf, 1).intersect(keep(wasm.CrossSection.circle(CUTS.pocket + 0.01, 72))))).intersect(shell(INSIDE.plateMax)),
  );
  const base = keep(lobes.add(plate));
  const cog = onEdge(cogOutline(wasm, keep));

  const parts = model.pieces.map((p) => {
    const cone = p.kind === 'corner' ? corner : p.kind === 'centre' ? centre : base;
    return keep(keep(cone.transform(mat4Of(CUBE_GROUP.elements[p.homeOri]))).intersect(body));
  });
  const cogs = model.edges.map((e) =>
    keep(keep(cog.transform(mat4Of(CUBE_GROUP.elements[e.homeOri]))).intersect(cogBody)),
  );
  return { parts, cogs, core: shell(INSIDE.core) };
}

/** In-plane frame of a face: `v` runs from the middle of its axis edge to the opposite corner. */
export function faceFrame(n: Vec3): { u: Vec3; v: Vec3; origin: Vec3 } {
  const k = n.findIndex((x) => Math.abs(x) > 0.8);
  const j = n.findIndex((x) => Math.abs(x) > 0.3 && Math.abs(x) < 0.8);
  const origin: [number, number, number] = [0, 0, 0];
  origin[k] = Math.sign(n[k]) * PHI;
  const tip: [number, number, number] = [0, 0, 0];
  tip[j] = Math.sign(n[j]) * PHI;
  tip[k] = Math.sign(n[k]) / PHI;
  const v = normalize([tip[0] - origin[0], tip[1] - origin[1], tip[2] - origin[2]]);
  return { u: cross(v, n), v, origin };
}

function stickersOf(wasm: ManifoldToplevel, keep: Keep, solid: Manifold, home: Mat3, isBase: boolean): StickerMesh[] {
  const out: StickerMesh[] = [];
  const toLocal = transpose(home);
  const { margin, radius, lift } = STICKER;
  for (const face of DODECA_FACES) {
    const n = face.normal;
    const { u, v, origin } = faceFrame(n);
    const toFace: Mat4 = [u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, 0, 1];
    const aligned = keep(solid.transform(toFace));
    if (aligned.boundingBox().max[2] < FACE_DIST - 1e-3) continue;
    const top = keep(aligned.slice(FACE_DIST - 1e-3));
    if (top.isEmpty()) continue;
    const region = keep(keep(keep(top.offset(-(margin + radius), 'Round', 2, 48)).offset(radius, 'Round', 2, 48)).simplify(2e-4));
    for (const part of region.decompose()) {
      keep(part);
      if (part.area() < 0.01) continue;
      const polys = part.toPolygons();
      const b = part.bounds();
      // The end of an edge base at the tip of the pentagon is bare plastic on the real puzzle.
      if (isBase && (b.min[1] + b.max[1]) / 2 - dot(origin, v) > 1.2) continue;
      const flat = polys.flat();
      const positions = new Float32Array(flat.length * 3);
      const normals = new Float32Array(flat.length * 3);
      const ln = mat3Vec(toLocal, n);
      flat.forEach(([x, y], i) => {
        const z = FACE_DIST + lift;
        const w: Vec3 = [u[0] * x + v[0] * y + n[0] * z, u[1] * x + v[1] * y + n[1] * z, u[2] * x + v[2] * y + n[2] * z];
        positions.set(mat3Vec(toLocal, w), 3 * i);
        normals.set(ln, 3 * i);
      });
      // (u, v, n) is right-handed, so counter-clockwise triangles face outwards.
      const indices = Uint32Array.from(wasm.triangulate(polys, 1e-8).flat());
      out.push({ positions, normals, indices, color: face.color });
    }
  }
  return out;
}

export function buildGearMegaminxGeometry(wasm: ManifoldToplevel, model: Gear3Model): Gear3Geometry {
  return scoped((keep) => {
    const solids = buildSolids(wasm, keep, model);
    const part = (solid: Manifold, homeOri: number, isBase: boolean): PiecePartGeometry => {
      const home = CUBE_GROUP.elements[homeOri];
      const mesh = keep(solid.transform(mat4Of(transpose(home)))).getMesh();
      return {
        body: buildCreasedBodyData(mesh, 30),
        pick: rawPickData(mesh),
        stickers: stickersOf(wasm, keep, solid, home, isBase),
        volume: solid.volume(),
      };
    };
    return {
      parts: model.pieces.map((p) => part(solids.parts[p.id], p.homeOri, p.kind === 'edge')),
      cogs: model.edges.map((e) => part(solids.cogs[e.edgeIndex], e.homeOri, false)),
      core: buildCreasedBodyData(solids.core.getMesh(), 60),
    };
  });
}
