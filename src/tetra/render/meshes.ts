import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Plane, insetPlane, samePlane } from '../../puzzle/planes';
import { type ConvexPolyhedron, type PolyFace, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, distance, dot, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type EdgeLook, crispCorner, edgeLoss, turnOf } from '../../render/crisp';
import { type P2, type PlaneBasis, insetConvexBy, planeBasis, roundConvex, signedArea, to2D, to3D } from '../../render/polygon2d';
import { colourBall } from '../../render/colourBall';
import { type Seam, type Soup, splitAt } from '../../render/split';
import { flatFace } from '../../render/through';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { LOOK } from '../config';
import { FACE_NORMALS, V } from '../directions';
import type { RoundDef, RoundKind } from '../round';
import type { Look } from '../specs';
import { type RoundSolid, buildRoundSolid, carried } from './csg';
import { digitTriangles } from './digits';
import type { SolidReply, SolidRequest } from './worker';
import { type TetraModel, type TetraPiece as AnyPiece, type TetraTile, clipPolygon, zoneCuts } from '../pieces';

export const PICK_LAYER = 1;

/** A piece of a flat-cut puzzle. */
type TetraPiece = AnyPiece & { readonly atom: ConvexPolyhedron };
const isFlat = (p: AnyPiece): p is TetraPiece => p.atom !== null;

/** Which faces of the piece's atom are outer faces of the puzzle, by plane. */
const isOuter = (piece: TetraPiece, plane: Plane): boolean => piece.stickers.some((s) => samePlane(piece.atom.faces[s.side].plane, plane, 1e-6));

/** The piece with its cut faces moved in by half the gap; the outer faces stay where they are. */
export function shrink(model: TetraModel, piece: TetraPiece): ConvexPolyhedron {
  const half = (LOOK.gapMm / 2) * model.mm;
  const planes = piece.atom.faces.map((f) => (isOuter(piece, f.plane) ? f.plane : insetPlane(f.plane, half)));
  return polyhedronFromPlanes(planes, 1e-12) ?? piece.atom;
}

/** For every side of an outer face: whether the face beyond it is an outer face too (a rim of the puzzle). */
function rimsOf(piece: TetraPiece, body: ConvexPolyhedron, face: PolyFace): boolean[] {
  return face.verts.map((v, i) => {
    const w = face.verts[(i + 1) % face.verts.length];
    return body.faces.some((g) => g !== face && g.verts.includes(v) && g.verts.includes(w) && isOuter(piece, g.plane));
  });
}

/** Rounding of the puzzle's own edges: on stickered plastic never so much that the stickers would have to give way to it. */
const edgeOf = ({ edge, border, stickerless }: TetraModel['spec']['look']): number => (stickerless || !border ? edge : Math.min(edge, border));

const ARC = 6;
/**
 * Hull of the piece's faces, each drawn in within its own plane, so edges are bevelled and never leave the
 * piece. The puzzle's own rims are rounded: points on a circle that touches both faces.
 */
export function bodyGeometry(model: TetraModel, piece: TetraPiece, body: ConvexPolyhedron): THREE.BufferGeometry {
  const { mm, spec, k } = model;
  const points: THREE.Vector3[] = [];
  // Where a cut meets a rim at a slant, the rounding would lean over the cut: such points go back onto it.
  const put = (p: Vec3) => {
    let q = p;
    for (let pass = 0; pass < 8; pass++) {
      for (const { plane } of body.faces) {
        const over = dot(plane.n, q) - plane.d;
        if (over > 0) q = sub(q, scale(plane.n, over));
      }
    }
    points.push(new THREE.Vector3(...q));
  };
  const outer = body.faces.map((f) => isOuter(piece, f.plane));
  const r = edgeOf(spec.look) * k;
  // Distance from a rim to where the rounding starts, on both faces.
  const reach = (a: Vec3, b: Vec3) => r * Math.tan((Math.PI - Math.acos(-dot(a, b))) / 2);
  body.faces.forEach((f, at) => {
    const b = planeBasis(body.vertices[f.verts[0]], f.plane.n);
    const ring = f.verts.map((v) => to2D(b, body.vertices[v]));
    const { stickerless } = spec.look;
    const bevel = (outer[at] ? (stickerless ? LOOK.bevelBareMm : LOOK.bevelOuterMm) : LOOK.bevelCutMm) * mm;
    const beyond = f.verts.map((v, i) => {
      const w = f.verts[(i + 1) % f.verts.length];
      return body.faces.findIndex((g, j) => j !== at && g.verts.includes(v) && g.verts.includes(w));
    });
    const rim = beyond.map((j) => outer[at] && j >= 0 && outer[j]);
    // Bare plastic tiles have rounded corners: the edges between two cut faces are cut back.
    const post = beyond.map((j) => stickerless && !outer[at] && j >= 0 && !outer[j]);
    let drawn: P2[] | null = null;
    let part = 1;
    const round = LOOK.tileCornerMm;
    for (part of [1, 0.5, 0.25, 0.1]) {
      drawn = insetConvexBy(ring, (i) => part * (rim[i] ? Math.max(bevel, reach(f.plane.n, body.faces[beyond[i]].plane.n)) : post[i] ? LOOK.postMm * mm : bevel) + (stickerless && outer[at] ? round * mm : 0));
      if (drawn) break;
    }
    if (drawn && stickerless && outer[at]) drawn = roundConvex(drawn, round * mm * part, 5);
    const mean = (i: 0 | 1) => ring.reduce((s, p) => s + p[i], 0) / ring.length;
    for (const p of drawn ?? [[mean(0), mean(1)] as P2]) {
      const q = to3D(b, p);
      put(q);
      // Round every rim this corner belongs to, from this face over to the middle of the arc.
      rim.forEach((is, i) => {
        if (!is || !drawn) return;
        const n = body.faces[beyond[i]].plane;
        const t = reach(f.plane.n, n.n) * part;
        const away = n.d - dot(n.n, q);
        // Only the corners that lie on the line where the rounding starts.
        const sin = Math.sqrt(1 - dot(f.plane.n, n.n) ** 2);
        if (Math.abs(away - t * sin) > 1e-6) return;
        const c = sub(q, scale(f.plane.n, r * part));
        for (let s = 1; s <= ARC / 2; s++) put(add(c, scale(normalize(add(scale(f.plane.n, ARC - s), scale(n.n, s))), r * part)));
      });
    }
  });
  const hull = new ConvexGeometry(points);
  return spec.look.stickerless || (r > 0 && outer.filter(Boolean).length > 1) ? toCreasedNormals(hull, spec.look.stickerless ? 0.2 : 0.45) : hull;
}

/** Outline of a sticker: the plastic's own face with an even border along cuts and along rims, corners rounded. */
export function stickerOutline(model: TetraModel, piece: TetraPiece, body: ConvexPolyhedron, tile: TetraTile): { b: PlaneBasis; outline: P2[] } | null {
  const f = body.faces.find((x) => samePlane(x.plane, piece.atom.faces[tile.side].plane, 1e-6));
  if (!f) return null;
  const b = planeBasis(body.vertices[f.verts[0]], f.plane.n);
  const ring = f.verts.map((v) => to2D(b, body.vertices[v]));
  const rims = rimsOf(piece, body, f);
  const { border, edgeBorder } = model.spec.look;
  // Along the puzzle's own edges as much black shows as along the cuts.
  const look: EdgeLook = { border, round: LOOK.bevelOuterMm * model.mm / model.k, ridge: edgeOf(model.spec.look), reach: Infinity };
  const beside = rims.map((is, i) => {
    if (!is) return 0;
    const [v, w] = [f.verts[i], f.verts[(i + 1) % f.verts.length]];
    return edgeLoss(look, turnOf(dot(body.faces.find((g) => g !== f && g.verts.includes(v) && g.verts.includes(w))!.plane.n, f.plane.n), -1), true);
  });
  const round = crispCorner(border, model.spec.look.corner);
  const own = edgeBorder !== undefined && isEdgePiece(piece) ? edgeBorder : null;
  for (const [part, corner] of [[1, 1], [1, 0.5], [1, 0.2], [0.75, 0.2], [0.5, 0.1]]) {
    const r = round * corner * model.k;
    const core = insetConvexBy(ring, (i) => ((own ?? border) + beside[i]) * part * model.k + r);
    if (core) return { b, outline: roundConvex(core, r, 4) };
  }
  return null;
}

/** Vulcano: the pieces between two tips; they show one big and two small triangles, the others trapezia. */
const isEdgePiece = (piece: TetraPiece): boolean => piece.stickers.length === 3 && piece.stickers.every((s) => s.verts.length === 3);

/** The part of an outline on one colour's side of the lines between colours. */
function clipOutline(model: TetraModel, tile: TetraTile, colour: number, b: PlaneBasis, outline: readonly P2[]): P2[][] {
  const { spec } = model;
  if (tile.parts.length === 1) return [outline.slice()];
  return [0, 1, 2, 3].flatMap((corner) => {
    if (corner === tile.face || spec.colour(tile.face, corner) !== colour) return [];
    let poly = outline.map((p) => to3D(b, p));
    for (const n of zoneCuts(tile.face, corner)) poly = clipPolygon(poly, n, 0);
    const flat = poly.map((p) => to2D(b, p)).filter((p, i, all) => Math.hypot(p[0] - all[(i + 1) % all.length][0], p[1] - all[(i + 1) % all.length][1]) > 1e-6);
    return flat.length >= 3 && signedArea(flat) > 1e-7 ? [flat] : [];
  });
}

function flatGeometry(poly: ConvexPolyhedron): THREE.BufferGeometry {
  const at: number[] = [];
  const push = (v: Vec3) => at.push(v[0], v[1], v[2]);
  for (const f of poly.faces) {
    for (let k = 1; k + 1 < f.verts.length; k++) [0, k, k + 1].forEach((i) => push(poly.vertices[f.verts[i]]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface TileGeometry {
  readonly tile: number;
  readonly face: number;
  readonly colour: number;
  readonly geometry: THREE.BufferGeometry;
}
export interface PieceGeometry {
  readonly body: THREE.BufferGeometry;
  readonly stickers: readonly TileGeometry[];
}

export function pieceGeometry(model: TetraModel, piece: TetraPiece): PieceGeometry {
  const body = shrink(model, piece);
  if (!piece.stickers.length) return { body: flatGeometry(body), stickers: [] };
  const lift = LOOK.stickerLiftMm * model.mm * (model.spec.look.stickerless ? 0.3 : 1);
  return {
    body: bodyGeometry(model, piece, body),
    stickers: piece.stickers.flatMap((s, tile) => {
      // Bare plastic in one colour needs nothing on top.
      if (model.spec.look.stickerless && s.parts.length === 1) return [];
      const o = stickerOutline(model, piece, body, s);
      if (!o) return [];
      return s.parts.flatMap((part) =>
        clipOutline(model, s, part.colour, o.b, o.outline).map((outline) => ({ tile, face: s.face, colour: part.colour, geometry: buildVinylStickerGeometry(o.b, outline, lift) })),
      );
    }),
  };
}

/** The faces of the puzzle, as tiles: they colour a piece that has none of its own. */
const wholeFaces = (model: TetraModel): TetraTile[] =>
  FACE_NORMALS.map((normal, face): TetraTile => {
    const corners = [0, 1, 2, 3].filter((c) => c !== face);
    const verts = corners.map((c) => V[c]);
    return { face, normal, verts, side: -1, parts: (model.spec.zones ? corners : corners.slice(0, 1)).map((c) => ({ colour: model.spec.colour(face, c), verts, centre: V[c] })) };
  });

/** Coloured plastic with flat cuts: every spot, inside too, takes the colour of the piece's own tile it is nearest to. */
function paintBody(model: TetraModel, piece: TetraPiece, geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const stickers = piece.stickers.length ? piece.stickers : wholeFaces(model);
  const above = (s: TetraTile, p: Vec3) => dot(s.normal, sub(p, s.verts[0]));
  const seams: Seam[] = stickers.flatMap((a, i) => stickers.slice(i + 1).map((b): Seam => (p) => above(a, p) - above(b, p)));
  for (const s of stickers) {
    if (s.parts.length > 1) for (const corner of [0, 1, 2, 3]) if (corner !== s.face) for (const n of zoneCuts(s.face, corner)) seams.push((p) => dot(n, p));
  }
  const soup = splitAt({ positions: geo.getAttribute('position').array as Float32Array, normals: geo.getAttribute('normal').array as Float32Array, outside: new Uint8Array(geo.getAttribute('position').count / 3) }, seams);
  const out = triangles(soup.positions, soup.normals);
  paint(out, 1, (p) => {
    const s = stickers.reduce((a, b) => (above(b, p) > above(a, p) ? b : a));
    return s.parts.length === 1 ? s.parts[0].colour : model.spec.colour(s.face, nearestCornerOf(s.face, p));
  });
  return out;
}
/** Of the three corners of a face the one a spot is nearest to. */
const nearestCornerOf = (face: number, p: Vec3): number => [0, 1, 2, 3].filter((k) => k !== face).reduce((a, b) => (dot(V[b], p) > dot(V[a], p) ? b : a));

export interface TetraVisual {
  readonly id: number;
  readonly group: THREE.Group;
  readonly pick: THREE.Mesh | null;
  readonly body: THREE.MeshPhysicalMaterial;
  readonly stickers: readonly THREE.MeshPhysicalMaterial[];
}

const plastic = (color: number, painted: boolean) =>
  new THREE.MeshPhysicalMaterial({
    color: painted ? 0xffffff : color, vertexColors: painted, roughness: 0.42, metalness: 0, specularIntensity: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.25, envMapIntensity: 0.7,
  });
const vinyl = (color: number) =>
  new THREE.MeshPhysicalMaterial({
    color, roughness: 0.45, metalness: 0, specularIntensity: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.3,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
const PICK = new THREE.MeshBasicMaterial();

/** The solids of a round-cut puzzle, one per kind of piece. */
export function roundSolids(wasm: ManifoldToplevel, model: TetraModel, body?: (solid: Manifold) => void): RoundSolid[] {
  return model.spec.round!.kinds.map((kind) => solidOfKind(wasm, model, kind, body));
}

/** The same, a few kinds at a time in workers. Without workers it takes a pause after every kind, so that the page can draw how far it is. */
export async function loadRoundSolids(model: TetraModel, wasm: () => Promise<ManifoldToplevel>, progress: (done: number, of: number) => void): Promise<RoundSolid[]> {
  const { kinds } = model.spec.round!;
  const solids: RoundSolid[] = Array(kinds.length);
  let done = 0;
  progress(0, kinds.length);
  const workers: Worker[] = [];
  try {
    // The piece with most tiles first: it takes longest.
    const queue = kinds.map((_, i) => i).sort((a, b) => kinds[b].tiles.length - kinds[a].tiles.length);
    const count = Math.min(kinds.length, Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 1)));
    await Promise.all(Array.from({ length: count }, () => new Promise<void>((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      workers.push(worker);
      const next = () => {
        const kind = queue.shift();
        if (kind === undefined) resolve();
        else worker.postMessage({ id: model.spec.id, kind, mm: model.mm, k: model.k } satisfies SolidRequest);
      };
      worker.onerror = (e) => reject(new Error(e.message));
      worker.onmessage = ({ data }: MessageEvent<SolidReply>) => {
        solids[data.kind] = data.solid;
        progress(++done, kinds.length);
        next();
      };
      next();
    })));
    return solids;
  } catch (e) {
    console.warn('Building the pieces without workers:', e);
    const kernel = await wasm();
    for (const [i, kind] of kinds.entries()) {
      progress(i, kinds.length);
      await new Promise((ok) => setTimeout(ok));
      solids[i] = solidOfKind(kernel, model, kind);
    }
    return solids;
  } finally {
    for (const w of workers) w.terminate();
  }
}

export function solidOfKind(wasm: ManifoldToplevel, model: Pick<TetraModel, 'spec' | 'mm' | 'k'>, kind: RoundKind, body?: (solid: Manifold) => void): RoundSolid {
  const { look, round } = model.spec;
  const lift = (LOOK.stickerLiftMm * model.mm) / model.k;
  return buildRoundSolid(wasm, round!, kind, {
    gap: (((look.stickerless ? LOOK.gapBareMm : LOOK.gapMm) / 2) * model.mm) / model.k,
    outer: look.groove ?? 0.03,
    rim: edgeOf(look),
    inner: look.inner ?? 0.02,
    sticker: look.stickerless ? null : { border: look.border, rim: look.rim, corner: crispCorner(look.border, look.corner), lift, ring: look.ring,
      edges: look.border ? { border: look.border, round: look.groove ?? 0.03, ridge: edgeOf(look), reach: Infinity } : undefined },
  }, body);
}

const triangles = (positions: Float32Array, normals: Float32Array | null): THREE.BufferGeometry => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (normals) geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geo;
};

/** The piece whose own tile spot is nearest to a printed number. */
const ownerOf = (model: TetraModel, at: Vec3): number => {
  let [best, id] = [Infinity, -1];
  for (const p of model.pieces) for (const s of p.stickers) {
    const d = distance(scale(s.verts[0], 1 / model.k), at);
    if (d < best) [best, id] = [d, p.id];
  }
  return id;
};

function printGeometry(print: NonNullable<NonNullable<TetraModel['spec']['round']>['prints']>[number], model: TetraModel, lift: number): THREE.BufferGeometry {
  const up = normalize(sub(print.up, scale(print.n, dot(print.up, print.n))));
  const right: Vec3 = [up[1] * print.n[2] - up[2] * print.n[1], up[2] * print.n[0] - up[0] * print.n[2], up[0] * print.n[1] - up[1] * print.n[0]];
  const xs = digitTriangles(print.text, 0.16).flatMap(([x, y]) => add(scale(add(print.at, add(scale(right, x * print.size), scale(up, y * print.size))), model.k), scale(print.n, lift)));
  const at = Float32Array.from(xs);
  const normals = new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 3) normals.set(print.n, i);
  return triangles(at, normals);
}

/** Coloured plastic is coloured through and through, with or without tiles on it. */
const isColoured = (look: Look): boolean => look.stickerless || look.tile !== undefined;

/**
 * The colours of a piece of coloured plastic, inside and out: every spot takes the colour of that one of the piece's own faces
 * which it is nearest to. So a piece of two colours is parted along the plane from its edge to the middle of the puzzle.
 * Hidden parts are `bare`, or have the colours of the faces over them if that is null.
 */
function plasticOf(def: RoundDef, tiles: readonly Vec3[], bare: number | null): { seams: Seam[]; colourAt: (p: Vec3) => number } {
  if (def.plastic && tiles.length) return def.plastic(tiles);
  const normals = def.faces ?? FACE_NORMALS;
  const own: { n: Vec3; colour: number }[] = [];
  for (const t of tiles) {
    const n = normals.reduce((a, b) => (dot(b, t) > dot(a, t) ? b : a));
    if (!own.some((o) => o.n === n)) own.push({ n, colour: def.colourAt(t) });
  }
  if (!own.length && bare === null) own.push(...normals.map((n) => ({ n, colour: def.colourAt(n) })));
  return {
    seams: own.flatMap((a, i) => own.slice(i + 1).map(({ n }): Seam => (p) => dot(sub(a.n, n), p))),
    colourAt: (p) => (own.length ? own.reduce((a, b) => (dot(b.n, p) > dot(a.n, p) ? b : a)).colour : bare ?? 0),
  };
}

/** Paints every triangle; `size` is the length of a unit of `colourAt`. */
function paint(geo: THREE.BufferGeometry, size: number, colourAt: (p: Vec3, triangle: number) => number): void {
  const at = geo.getAttribute('position');
  const rgb = new Float32Array(at.count * 3);
  const c = new THREE.Color();
  for (let t = 0; t < at.count / 3; t++) {
    const mid = [0, 1, 2].map((a) => (at.getComponent(3 * t, a) + at.getComponent(3 * t + 1, a) + at.getComponent(3 * t + 2, a)) / (3 * size)) as unknown as Vec3;
    c.setHex(colourAt(mid, t));
    for (let j = 0; j < 3; j++) rgb.set([c.r, c.g, c.b], 3 * (3 * t + j));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

function roundVisuals(model: TetraModel, solids: readonly RoundSolid[]): TetraVisual[] {
  const { look, round } = model.spec;
  const def = round!;
  const homes = def.kinds.flatMap((kind, i) => kind.at.map((m) => ({ solid: { ...solids[i], tiles: kind.tiles }, m })));
  return model.pieces.map((piece) => {
    const { solid, m } = homes[piece.id];
    const group = new THREE.Group();
    group.name = `tetra-piece-${piece.id}`;
    const coloured = isColoured(look);
    const own = plasticOf(def, solid.tiles.map((t) => mat3Vec(m, t)), look.stickerless ? null : look.body);
    const whole: Soup = { positions: carried(solid.positions, m, 1), normals: carried(solid.normals, m, 1), outside: solid.outside };
    const soup = coloured ? splitAt(whole, own.seams) : whole;
    const geo = triangles(soup.positions.map((x) => x * model.k), soup.normals);
    const painted = coloured || look.cut !== undefined;
    if (painted) paint(geo, model.k, (p, t) => (coloured ? own.colourAt(p) : soup.outside[t] ? look.body : look.cut!));
    const body = plastic(look.body, painted);
    if (look.opacity !== undefined) Object.assign(body, { transparent: true, opacity: look.opacity });
    group.add(new THREE.Mesh(geo, body));
    const stickers = solid.stickers.map((s) => {
      const at = carried(s.positions, m, model.k);
      const mid = [0, 1, 2].map((a) => at[a] / model.k) as unknown as Vec3;
      const mat = vinyl(look.tile ?? def.colourAt(mid));
      group.add(new THREE.Mesh(triangles(at, carried(s.normals, m, 1)), mat));
      return mat;
    });
    for (const print of def.prints ?? []) {
      // A number belongs to the piece whose sticker it lies on.
      if (!piece.stickers.some((s) => distance(scale(s.verts[0], 1 / model.k), print.at) < 0.45) || ownerOf(model, print.at) !== piece.id) continue;
      group.add(new THREE.Mesh(printGeometry(print, model, (look.stickerless ? 0 : LOOK.stickerLiftMm * model.mm) + 0.0015 * model.k), vinyl(def.colourAt(print.at))));
    }
    const stalk = def.stalk && solid.tiles.length === def.stalk.tiles ? stalkGeometry(model, def.stalk, normalize(mat3Vec(m, solid.tiles.reduce((a, t) => add(a, t))))) : null;
    if (stalk) group.add(new THREE.Mesh(stalk, body));
    const pick = new THREE.Mesh(triangles(carried(solid.pick, m, model.k), null), PICK);
    pick.layers.set(PICK_LAYER);
    pick.userData.pieceId = piece.id;
    group.add(pick);
    return { id: piece.id, group, pick, body, stickers };
  });
}

/** The foot of a piece whose cuts leave it standing on a point: a short cone from the ball in the middle up into the piece. */
function stalkGeometry(model: TetraModel, { from, to, foot }: NonNullable<RoundDef['stalk']>, n: Vec3): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(foot * model.k * 0.75, foot * model.k, (to - from) * model.k, 40);
  geo.translate(0, ((from + to) / 2) * model.k, 0);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)));
  return geo;
}

/** What lies behind the pieces of a round-cut puzzle: a ball that never moves. */
export function buildCore(model: TetraModel): THREE.Mesh | null {
  const { round, look } = model.spec;
  if (!round || (round.open && round.coreColour === undefined)) return null;
  const radius = (round.ball ?? round.core * 0.99) * model.k;
  const mesh = look.stickerless && round.coreColour === undefined
    ? colourBall(radius, (round.faces ?? FACE_NORMALS).map((n) => ({ ...flatFace(n, 0, 0), color: round.colourAt(n) })))
    : new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), plastic(round.coreColour ?? look.body, false));
  mesh.name = 'tetra-core';
  return mesh;
}

/** `solids` are needed for the round-cut puzzles only. */
export function buildVisuals(model: TetraModel, solids: readonly RoundSolid[] = []): TetraVisual[] {
  const { look } = model.spec;
  if (model.spec.round) return roundVisuals(model, solids);
  const inside = plastic(look.body, look.stickerless);
  return model.pieces.filter(isFlat).map((piece) => {
    const geo = pieceGeometry(model, piece);
    const group = new THREE.Group();
    const surface = piece.id < model.surface;
    group.name = `tetra-${surface ? 'piece' : 'inside'}-${piece.id}`;
    const solid = look.stickerless ? paintBody(model, piece, geo.body) : geo.body;
    const body = surface ? plastic(look.body, look.stickerless) : inside;
    group.add(new THREE.Mesh(solid, body));
    const stickers = geo.stickers.map((s) => {
      const m = vinyl(s.colour);
      group.add(new THREE.Mesh(s.geometry, m));
      return m;
    });
    let pick: THREE.Mesh | null = null;
    if (surface) {
      pick = new THREE.Mesh(flatGeometry(piece.atom), PICK);
      pick.layers.set(PICK_LAYER);
      pick.userData.pieceId = piece.id;
      group.add(pick);
    }
    return { id: piece.id, group, pick, body, stickers };
  });
}

export function placeVisual(v: TetraVisual, m: Mat3): void {
  v.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
}

export type Highlight = 'none' | 'moving' | 'blocker';
export function highlight(v: TetraVisual, how: Highlight): void {
  if (!v.pick) return;
  v.body.emissive.setHex(how === 'blocker' ? 0x551818 : how === 'moving' ? 0x2a2f3a : 0);
  for (const s of v.stickers) s.emissive.setHex(how === 'blocker' ? 0x451212 : how === 'moving' ? 0x1e1e1e : 0);
}
