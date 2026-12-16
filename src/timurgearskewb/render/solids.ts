/**
 * Meshes of the 14 pieces, built with manifold-3d (mesh booleans in WebAssembly), in their solved places.
 *
 * Every cut passes through the cube's centre, so a piece is a cone from the centre over its region: a
 * sun's cone is a square pyramid, a corner's a three-sided one. Anything that stands above the cube
 * face (the sun's star and its small triangles) is therefore a cone slab, the pattern scaled up from the
 * centre, and can never cross a cut: the pieces turn past one another without touching.
 *
 *  - sun: the flat cell, the raised eight-ray star (one sticker), and four small raised triangles at its
 *    edge middles (one sticker each);
 *  - plain corner: the flat cell, three big stickers;
 *  - geared corner: the carrier (the cell, sunk below the face, with an edge tab on each of its three
 *    edges, each tab with a sticker on both faces) and the gear: the little cube-corner cap that sits
 *    flush at the vertex with its three triangles, and spins on the carrier in steps of 60°.
 */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4, Vec2 } from 'manifold-3d';
import { FACE_NORMALS, FACE_IDS, type FaceId, cubeFaceOf } from '../../puzzle/pieces';
import { halfSpace, insetPlane } from '../../puzzle/planes';
import { polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { scoped } from '../../render/manifold';
import { LAYOUT, LOOK, MM } from '../config';
import { CORNERS } from '../geometry';
import { PIECES } from '../pieces';

export interface MeshData {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
}

export interface StickerMesh extends MeshData {
  /** Outward normal of the face the sticker lies on in the solved puzzle: decides its colour. */
  readonly face: FaceId;
}

export interface PieceMesh {
  readonly body: MeshData;
  readonly stickers: readonly StickerMesh[];
  /** Geared corners only: the gear, built in the solved place. */
  readonly gear?: { readonly body: MeshData; readonly stickers: readonly StickerMesh[] };
  /** Volume of the body (and of the gear), for the tests. */
  readonly volume: number;
}

type Keep = <M extends { delete(): void }>(m: M) => M;
type P2 = [number, number];

const GAP = LOOK.gapMm * MM;
const MARGIN = LOOK.stickerMarginMm * MM;
const RADIUS = LOOK.stickerRadiusMm * MM;
const LIFT = LOOK.stickerLiftMm * MM;
const CHAMFER = LOOK.edgeChamferMm * MM;
const STICKER_THICK = 0.012;
const SEG = 12;

/** The frame of a face: normal n and in-face axes e1, e2 with e1 x e2 = n, plain corners at (1,1). */
export interface FaceFrame {
  readonly face: FaceId;
  readonly n: Vec3;
  readonly e1: Vec3;
  readonly e2: Vec3;
}

export function faceFrame(face: FaceId): FaceFrame {
  const n = FACE_NORMALS[face];
  const units: Vec3[] = FACE_IDS.map((f) => FACE_NORMALS[f]);
  for (const e1 of units) {
    for (const e2 of units) {
      if (dot(e1, n) !== 0 || dot(e2, n) !== 0 || dot(e1, e2) !== 0) continue;
      const c = cross(e1, e2);
      if (dot(c, n) < 0.5) continue;
      const corner = add(add(n, e1), e2);
      if (corner[0] * corner[1] * corner[2] > 0) return { face, n, e1, e2 };
    }
  }
  throw new Error(`no frame for ${face}`);
}

const FRAMES: Readonly<Record<FaceId, FaceFrame>> = Object.fromEntries(
  FACE_IDS.map((f) => [f, faceFrame(f)]),
) as Record<FaceId, FaceFrame>;

const faceOf = (n: Vec3): FaceId => FACE_IDS.find((f) => dot(FACE_NORMALS[f], n) > 0.5)!;

/** Column-major 4x4 taking (u, v, w) to u e1 + v e2 + (level + w) n. */
function placement(f: FaceFrame, level: number): Mat4 {
  const { e1, e2, n } = f;
  return [e1[0], e1[1], e1[2], 0, e2[0], e2[1], e2[2], 0, n[0], n[1], n[2], 0, n[0] * level, n[1] * level, n[2] * level, 1];
}

const toFace = (f: FaceFrame, p: Vec3): P2 => [dot(p, f.e1), dot(p, f.e2)];

export function meshOf(m: Manifold): MeshData {
  const mesh = m.getMesh();
  const n = mesh.vertProperties.length / mesh.numProp;
  const positions = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) positions[3 * i + k] = mesh.vertProperties[i * mesh.numProp + k];
  return { positions, indices: Uint32Array.from(mesh.triVerts) };
}

/** Round a polygon: close its notches and open its points by r. */
function rounded(cs: CrossSection, keep: Keep, r: number): CrossSection {
  return keep(keep(keep(cs.offset(r, 'Round', 2, SEG)).offset(-2 * r, 'Round', 2, SEG)).offset(r, 'Round', 2, SEG));
}

class Builder {
  constructor(
    readonly wasm: ManifoldToplevel,
    readonly keep: Keep,
  ) {}

  hull(points: readonly Vec3[]): Manifold {
    return this.keep(this.wasm.Manifold.hull(points.map((p) => [p[0], p[1], p[2]] as [number, number, number])));
  }

  /** The convex solid of the planes (a cell with its cuts half a gap in, and the cube as given). */
  solid(piece: number, reach: number): Manifold {
    const poly = PIECES[piece].poly;
    const cuts = poly.faces
      .map((f) => f.plane)
      .filter((p) => !cubeFaceOf(p))
      .map((p) => insetPlane(p, GAP / 2));
    const box = FACE_IDS.map((f) => halfSpace(FACE_NORMALS[f], reach));
    const cell = polyhedronFromPlanes([...box, ...cuts], 1e-12);
    if (!cell) throw new Error(`empty cell ${piece}`);
    return this.hull(cell.vertices);
  }

  /** The cube with its twelve edges chamfered. */
  chamfered(): Manifold {
    const planes = FACE_IDS.map((f) => halfSpace(FACE_NORMALS[f], 1));
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      for (const si of [1, -1]) {
        for (const sj of [1, -1]) {
          const n: [number, number, number] = [0, 0, 0];
          n[i] = si;
          n[j] = sj;
          planes.push(halfSpace(normalize(n), (2 - CHAMFER) / Math.SQRT2));
        }
      }
    }
    return this.hull(polyhedronFromPlanes(planes, 1e-12)!.vertices);
  }

  poly(points: readonly P2[]): CrossSection {
    return this.keep(this.wasm.CrossSection.ofPolygons([points as unknown as Vec2[]], 'Positive'));
  }

  /** A flat sticker: the outline pulled in by the margin, rounded, on the face's plane at `level`. */
  sticker(f: FaceFrame, outline: CrossSection, level: number, scaleUp = 1, small = false): StickerMesh | null {
    const { keep } = this;
    const grown = scaleUp === 1 ? outline : keep(outline.scale([scaleUp, scaleUp]));
    const margin = small ? MARGIN * 0.75 : MARGIN;
    const radius = small ? RADIUS * 0.55 : RADIUS;
    const inner = keep(keep(grown.offset(-(margin + radius), 'Round', 2, SEG)).offset(radius, 'Round', 2, SEG));
    if (inner.isEmpty()) return null;
    const slab = keep(inner.extrude(STICKER_THICK));
    const placed = keep(slab.transform(placement(f, level + LIFT)));
    return { ...meshOf(placed), face: f.face };
  }

  /** A cone slab: the cross-section (at the face, unit scale) raised by `rise`, scaled up from the centre. */
  slab(f: FaceFrame, cs: CrossSection, rise: number): Manifold {
    const { keep } = this;
    const s = 1 + rise;
    const e = keep(cs.extrude(rise, 4, 0, [s, s]));
    return keep(e.transform(placement(f, 1)));
  }
}

// ------------------------------------------------------------------------------------------------
// The sun

/** One ray of the star along angle a: a taper with a round tip, from inside the disc to length L. */
function rayPoints(L: number, a: number): P2[] {
  const { sunRayBaseW: w0, sunRayTipW: w1, sunDisc } = LAYOUT;
  const r0 = sunDisc * 0.6;
  const rt = w1 / 2;
  const pts: P2[] = [[r0, -w0 / 2]];
  pts.push([L - rt, -rt]);
  for (let k = 0; k <= 8; k++) {
    const t = -Math.PI / 2 + (k / 8) * Math.PI;
    pts.push([L - rt + rt * Math.cos(t), rt * Math.sin(t)]);
  }
  pts.push([r0, w0 / 2]);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [c * x - s * y, s * x + c * y]);
}

/** The star in the face's (u, v), at the cube face's own scale. */
export function sunStar(b: { wasm: ManifoldToplevel; keep: Keep; poly(p: readonly P2[]): CrossSection }): CrossSection {
  const { wasm, keep } = b;
  const disc = keep(wasm.CrossSection.circle(LAYOUT.sunDisc, 48));
  const rays = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const diag = k % 2 === 1;
    return b.poly(rayPoints(diag ? LAYOUT.sunRayDiag : LAYOUT.sunRayAxis, (k * Math.PI) / 4));
  });
  const star = keep(wasm.CrossSection.union([disc, ...rays]));
  return rounded(star, keep, LAYOUT.sunValleyR / 2);
}

/** The small triangle at the edge middle (1, 0), turned to the k-th edge middle. */
function tabPoints(k: number): P2[] {
  const { tabBase, tabHalf, tabApex } = LAYOUT;
  const pts: P2[] = [[tabBase, -tabHalf], [tabApex, 0], [tabBase, tabHalf]];
  const a = (k * Math.PI) / 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => [c * x - s * y, s * x + c * y]);
}

function sunMeshes(b: Builder, piece: number, chamfer: Manifold): PieceMesh {
  const { keep } = b;
  const f = FRAMES[FACE_IDS[piece]];
  const flat = keep(b.solid(piece, 1).intersect(chamfer));
  const big = b.solid(piece, 1.6);
  const star = sunStar(b);
  const starSlab = keep(b.slab(f, star, LAYOUT.sunRise).intersect(big));
  let body = keep(flat.add(starSlab));
  const stickers: StickerMesh[] = [];
  const top = 1 + LAYOUT.sunRise;
  const st = b.sticker(f, star, top, 1 + LAYOUT.sunRise);
  if (st) stickers.push(st);
  for (let k = 0; k < 4; k++) {
    const tab = b.poly(tabPoints(k));
    const slab = keep(b.slab(f, tab, LAYOUT.tabRise).intersect(big));
    body = keep(body.add(slab));
    const s = b.sticker(f, tab, 1 + LAYOUT.tabRise, 1 + LAYOUT.tabRise, true);
    if (s) stickers.push(s);
  }
  return { body: meshOf(body), stickers, volume: body.volume() };
}

// ------------------------------------------------------------------------------------------------
// Corners

/** The triangle of a corner on one face: its legs run along the two edges to the edge middles. */
function cornerTriangle(f: FaceFrame, v: Vec3): P2[] {
  const [cu, cv] = toFace(f, v);
  return [[cu, cv], [0, cv], [cu, 0]];
}

function plainCornerMeshes(b: Builder, piece: number, chamfer: Manifold): PieceMesh {
  const { keep } = b;
  const v = CORNERS[PIECES[piece].corner].vertex;
  const body = keep(b.solid(piece, 1).intersect(chamfer));
  const stickers: StickerMesh[] = [];
  for (const n of [[v[0], 0, 0], [0, v[1], 0], [0, 0, v[2]]] as Vec3[]) {
    const f = FRAMES[faceOf(n)];
    const tri = b.poly(orderCcw(cornerTriangle(f, v)));
    const s = b.sticker(f, tri, 1);
    if (s) stickers.push(s);
  }
  return { body: meshOf(body), stickers, volume: body.volume() };
}

function orderCcw(pts: P2[]): P2[] {
  const area = pts.reduce((a, p, i) => {
    const q = pts[(i + 1) % pts.length];
    return a + (p[0] * q[1] - q[0] * p[1]);
  }, 0);
  return area < 0 ? [...pts].reverse() : pts;
}

function gearedCornerMeshes(b: Builder, piece: number, chamfer: Manifold): PieceMesh {
  const { keep } = b;
  const v = CORNERS[PIECES[piece].corner].vertex;
  const { capLeg, carrierSink, edgeTabFrom, edgeTabTo, edgeTabInto, edgeTabDepth } = LAYOUT;
  const axes: Vec3[] = [[v[0], 0, 0], [0, v[1], 0], [0, 0, v[2]]];

  // carrier: the cell sunk below the faces, with the cap's seat cut flat and square to the diagonal
  let carrier = keep(b.solid(piece, 1 - carrierSink).intersect(chamfer));
  const seat = 3 - capLeg;
  carrier = keep(carrier.subtract(b.hull(slabBeyond(v, seat - 0.02))));

  // edge tabs on the carrier
  const stickers: StickerMesh[] = [];
  const cell = b.solid(piece, 1.0);
  for (let k = 0; k < 3; k++) {
    const e = axes[k]; // the edge leaves the vertex along -e's axis... the two faces are the other two
    const faces = axes.filter((_, i) => i !== k);
    const dir: Vec3 = scale(e, -1); // along the edge, away from the vertex
    const at = (t: number): Vec3 => add(v, scale(dir, t));
    const into = (face: Vec3, t: number): Vec3 => {
      // from the edge point towards the middle of the face, within the face
      const p = at(t);
      const toward = sub(face, p);
      const inPlane = sub(toward, add(scale(face, dot(toward, face)), scale(dir, dot(toward, dir))));
      return add(p, scale(normalize(inPlane), edgeTabInto));
    };
    const tm = (edgeTabFrom + edgeTabTo) / 2;
    const [fa, fb] = faces;
    const pts: Vec3[] = [at(edgeTabFrom), at(edgeTabTo), into(fa, tm), into(fb, tm)];
    const inward = (p: Vec3): Vec3 => sub(p, scale(add(fa, fb), edgeTabDepth));
    const chunk = keep(b.hull([...pts, ...pts.map(inward)]).intersect(cell));
    carrier = keep(carrier.add(chunk));
    for (const [face, apex] of [[fa, pts[2]], [fb, pts[3]]] as [Vec3, Vec3][]) {
      const f = FRAMES[faceOf(face)];
      const tri = b.poly(orderCcw([toFace(f, pts[0]), toFace(f, pts[1]), toFace(f, apex)]));
      const s = b.sticker(f, tri, 1, 1, true);
      if (s) stickers.push(s);
    }
  }

  // gear: the cap, a cube corner cut square to the diagonal, flush with the faces
  const capPts: Vec3[] = [v, ...axes.map((a) => sub(v, scale(a, capLeg)))];
  const cap = keep(b.hull(capPts).intersect(chamfer));
  const capStickers: StickerMesh[] = [];
  for (const a of axes) {
    const f = FRAMES[faceOf(a)];
    const tri = b.poly(orderCcw(cornerTriangle(f, v).map(([cu, cv]) => {
      const [u0, v0] = toFace(f, v);
      return [u0 + (cu - u0) * capLeg, v0 + (cv - v0) * capLeg] as P2;
    })));
    const s = b.sticker(f, tri, 1, 1, true);
    if (s) capStickers.push(s);
  }
  return {
    body: meshOf(carrier),
    stickers,
    gear: { body: meshOf(cap), stickers: capStickers },
    volume: carrier.volume(),
  };
}

/** Points of a big convex block on the vertex's side of the plane v . x = d (for the cap's seat). */
function slabBeyond(v: Vec3, d: number): Vec3[] {
  const n = normalize(v);
  const [u, w] = perp(n);
  const base = scale(n, d / length(v));
  const far = scale(n, 4);
  const pts: Vec3[] = [];
  for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const o = add(scale(u, 4 * a), scale(w, 4 * c));
    pts.push(add(base, o), add(far, o));
  }
  return pts;
}

function perp(n: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, n));
  return [u, cross(n, u)];
}

/** Build the meshes of all 14 pieces, indexed like PIECES. */
export function buildPieceMeshes(wasm: ManifoldToplevel): PieceMesh[] {
  return scoped((keep) => {
    const b = new Builder(wasm, keep);
    const chamfer = b.chamfered();
    return PIECES.map((p, i) => {
      if (p.kind === 'centre') return sunMeshes(b, i, chamfer);
      return CORNERS[p.corner].geared ? gearedCornerMeshes(b, i, chamfer) : plainCornerMeshes(b, i, chamfer);
    });
  });
}
