/** Watertight rounded bodies for every piece, with their stickers or painted outsides, one mesh each. */

import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { type Crease, type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { addStickers, fittedFaces } from '../../render/fitted';
import { colourThrough } from '../../render/through';
import type { Model, Piece } from '../model';
import type { Post } from '../spec';
import { type Dome, type Surf, curveAt, domeArc, domeHeight, frameOf, gap, grown, normalAt, openGap } from '../surface';
import { type P2, stickerOutline } from './outline';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** The colour of a vertex as an index into the spec's colours, or -1 for the plastic. */
  readonly paint: Int8Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
  /** The number of parts of each sticker, by site. */
  readonly parts: readonly number[];
}

type Keep = <T extends { delete(): void }>(m: T) => T;

interface Prim {
  readonly solid: Manifold;
  readonly id: number;
  readonly s: Surf;
}

/** Half the gap between two pieces, if the look does not say. */
export const GAP = 0.003;
const LIFT = 0.004;
const SUNK = -0.006;
const SEGS = 96;
/** Size of the tiles a sticker on a curved face is made of. */
const TILE = 0.12;
/** Bodies and cuts are made this large. */
const FAR = 6;

/** The inside of a surface as a solid, large enough to cut any body. */
function solidOf(wasm: ManifoldToplevel, s: Surf, keep: Keep, round = SEGS): Manifold {
  const { Manifold: M } = wasm;
  // Facets on the true surface at their middles as much as at their corners.
  const fair = 2 / (1 + Math.cos(Math.PI / round));
  /** Puts a solid made round the z axis at q, along a. */
  const place = (m: Manifold, a: Vec3, q: Vec3) => {
    const [u, w] = frameOf(a);
    return keep(m).transform([...u, 0, ...w, 0, ...a, 0, ...q, 1]);
  };
  const flat = (loop: P2[]): CrossSection => keep(new wasm.CrossSection([loop], 'Positive'));
  switch (s.kind) {
    case 'ball': {
      const segs = s.r > 8 ? 4 * round : s.r > 3 ? 2 * round : round;
      return keep(M.sphere((s.r * 2) / (1 + Math.cos(Math.PI / segs)), segs)).translate([s.c[0], s.c[1], s.c[2]]);
    }
    case 'plane':
      return place(keep(M.cube([2 * FAR, 2 * FAR, FAR])).translate([-FAR, -FAR, -FAR]), s.n, scale(s.n, s.d));
    case 'cylinder':
      return place(keep(M.cylinder(2 * FAR, s.r * fair, s.r * fair, round)).translate([0, 0, -FAR]), s.a, s.q);
    case 'lathe': {
      const h = (l: number) => Math.max(-FAR, Math.min(FAR, curveAt(s.curve, l)[0]));
      const top: P2[] = [];
      const straight = s.curve.length === 2;
      if (straight) top.push([FAR * fair, h(FAR)]);
      else {
        // As few points as keep within a third of a thousandth of the curve.
        const fine = Array.from({ length: 181 }, (_, i): P2 => [1.8 - i * 0.01, h(1.8 - i * 0.01)]);
        const thin = (i: number, j: number): number[] => {
          const [[a, x], [c, y]] = [fine[i], fine[j]];
          let [most, at] = [3e-4, -1];
          for (let k = i + 1; k < j; k++) {
            const off = Math.abs(fine[k][1] - x - ((y - x) * (fine[k][0] - a)) / (c - a)) / Math.hypot(1, (y - x) / (c - a));
            if (off > most) [most, at] = [off, k];
          }
          return at < 0 ? [i] : [...thin(i, at), ...thin(at, j)];
        };
        top.push([FAR * fair, h(FAR)], ...thin(0, 180).map((i): P2 => [fine[i][0] * fair, fine[i][1]]));
      }
      // Clamped heights bend a steep straight profile: keep the bend where it is reached.
      if (straight) {
        const g = curveAt(s.curve, 0)[1];
        const h0 = curveAt(s.curve, 0)[0];
        const bend = g > 0 ? (FAR - h0) / g : g < 0 ? (-FAR - h0) / g : Infinity;
        if (bend > 0 && bend < FAR) top.splice(1, 0, [bend * fair, h(bend)]);
      }
      const loop: P2[] = [[0, -2 * FAR], [FAR * fair, -2 * FAR], ...top, [0, h(0)]];
      return place(keep(M.revolve(flat(loop), round)), s.a, s.q);
    }
    case 'column': {
      const k = Math.max(0, Math.min(s.r, s.half));
      const loop: P2[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], i) =>
        Array.from({ length: 9 }, (_, j): P2 => {
          const t = ((i + j / 8) * Math.PI) / 2;
          return [x * (s.half - k) + k * Math.cos(t), y * (s.half - k) + k * Math.sin(t)];
        }),
      );
      const bar = keep(keep(flat(loop).extrude(2 * FAR)).translate([0, 0, -FAR]));
      return bar.transform([...s.u, 0, ...cross(s.a, s.u), 0, ...s.a, 0, 0, 0, 0, 1]);
    }
    case 'spin': {
      // The outline on both sides of the axis, so that thinning it leaves the axis alone.
      const both: P2[] = [...s.outline.map(([l, h]): P2 => [l, h]), ...[...s.outline].reverse().map(([l, h]): P2 => [-l, h])];
      const layer = keep(new wasm.CrossSection([both], 'NonZero'));
      const loop = Math.abs(s.off) > 1e-9 ? keep(layer.offset(-s.off, 'Miter', 2)) : layer;
      const turned = place(keep(M.revolve(loop, round)), s.a, [0, 0, 0]);
      return keep(M.cube([4 * FAR, 4 * FAR, 4 * FAR], true)).subtract(keep(turned));
    }
    case 'wedge': {
      const e = normalize(cross(s.n, s.m));
      const mid = normalize(add(s.n, s.m));
      const side = cross(e, mid);
      const half = Math.acos(dot(s.n, s.m)) / 2;
      const c = (s.d - s.r) / Math.cos(half);
      // Seen along the edge: x to the side, y up the bisector.
      const loop: P2[] = [];
      const run = 2 * FAR;
      const end = (sign: number): P2 => {
        const [x, y] = [Math.sin(sign * half), Math.cos(half)];
        return [x * s.r + sign * y * run, c + y * s.r - Math.abs(x) * run];
      };
      loop.push(end(-1), [-2 * run, -2 * run], [2 * run, -2 * run], end(1));
      const N = 48;
      for (let i = 0; i <= N; i++) {
        const t = half - (2 * half * i) / N;
        loop.push([Math.sin(t) * s.r, c + Math.cos(t) * s.r]);
      }
      const bar = keep(keep(flat(loop).extrude(2 * FAR)).translate([0, 0, -FAR]));
      // x to `side`, y to `mid`, z along the edge.
      const right = dot(cross(side, mid), e) > 0;
      const z = right ? e : scale(e, -1);
      return bar.transform([...side, 0, ...mid, 0, ...z, 0, 0, 0, 0, 1]);
    }
    case 'twist':
    case 'dome':
      throw new Error('Twisted and domed faces come as a whole body');
  }
}

/** A column with a square foot wrung by a quarter turn: four twisted faces at once, which would each need too many triangles alone. */
function twistedColumn(wasm: ManifoldToplevel, keep: Keep): Manifold {
  const H = 1.5;
  const side = keep(keep(wasm.Manifold.cube([2, 2 * H, 2])).translate([-1, -H, -1]));
  // A point (x, z) of the foot goes to where the corners (-y, 1) and (1, y) say.
  return keep(side.refineToLength(0.06)).warp((v) => {
    const [x, y, z] = v;
    const [a, b] = [(1 - y) / 2, (1 + y) / 2];
    [v[0], v[2]] = [x * b + z * a, z * b - x * a];
  });
}

/** A tetrahedron with puffed-up faces. Each face is laid out from its three corners, along the straight lines of their cones. */
function domedTetrahedron(wasm: ManifoldToplevel, dome: Dome): Manifold {
  const { corners, rise } = dome;
  const { r, most } = domeArc(rise);
  const [N, M] = [24, 36];
  const verts: number[] = [];
  const ids = new Map<string, number>();
  const id = (p: Vec3): number => {
    const key = p.map((x) => Math.round(x * 1e5)).join();
    let i = ids.get(key);
    if (i === undefined) {
      ids.set(key, (i = verts.length / 3));
      verts.push(...p);
    }
    return i;
  };
  const tris: number[] = [];
  corners.forEach((_, face) => {
    const s = { ...dome, face };
    const n = scale(normalize(corners[face]), -1);
    const middle = scale(corners[face], -1 / 3);
    corners.forEach((tip, c) => {
      if (c === face) return;
      const m = normalize(sub(middle, tip));
      const side = cross(n, m);
      const half = length(sub(corners[(c + 1) % 4], tip)) / 2;
      const end = Math.asin(most / r);
      const at = (i: number, j: number): number => {
        const u = r * Math.sin(end * ((2 * j) / M - 1));
        const long = (half / (Math.cos(Math.PI / 6) + 0.5 * Math.abs(u))) * (i / N);
        const p = add(tip, add(scale(m, long), scale(side, u * long)));
        return id(i === 0 ? tip : j === 0 || j === M ? p : add(p, scale(n, domeHeight(s, p))));
      };
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M; j++) {
          const [a, b, d, e] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
          tris.push(a, b, d);
          if (i) tris.push(a, d, e);
        }
      }
    });
  });
  return new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) }));
}

const surfaceOf = (kind: string, s: Surf, sign: number, outer: boolean, group: number): Surface => ({
  kind,
  g: (p) => sign * openGap(s, p),
  n: (p) => scale(normalAt(s, p), sign),
  outer,
  group,
});

/** Builds pieces one by one, so that a page can draw in between. */
export function* pieceBuilder(wasm: ManifoldToplevel, model: Model, pieces: readonly Piece[], fillet = true): Generator<BuiltPiece> {
  const owned = new Set<{ delete(): void }>();
  const keep: Keep = (m) => {
    owned.add(m);
    return m;
  };
  try {
    const { body, notches = [] } = model.spec;
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    const solids: Manifold[] = [];
    let whole: Manifold | null = null;
    const twists = body.flatMap((f, i) => (f.s.kind === 'twist' || f.s.kind === 'dome' ? [{ s: f.s, i }] : []));
    body.forEach((f, i) => {
      surfaces.push(surfaceOf('body', f.s, 1, true, i));
      const isTwist = f.s.kind === 'twist' || f.s.kind === 'dome';
      if (isTwist && i !== twists[0].i) return;
      const prim = keep(keep(f.s.kind === 'dome' ? domedTetrahedron(wasm, f.s) : f.s.kind === 'twist' ? twistedColumn(wasm, keep) : solidOf(wasm, f.s, keep, model.spec.look.segs)).asOriginal());
      prims.set(prim.originalID(), isTwist ? twists.map((t) => t.i) : [i]);
      solids[i] = prim;
      whole = whole ? keep(whole.intersect(prim)) : prim;
    });
    const tools: Manifold[] = [];
    for (const notch of notches) {
      let tool: Manifold | null = null;
      for (const f of notch) {
        // What lies outside the face, as a solid.
        const back = f.s.kind === 'plane' ? solidOf(wasm, { ...f.s, n: scale(f.s.n, -1), d: -f.s.d }, keep) : null;
        if (!back) throw new Error('Notches have flat faces');
        const prim = keep(keep(back).asOriginal());
        prims.set(prim.originalID(), [surfaces.push(surfaceOf('notch', f.s, 1, true, body.length)) - 1]);
        tool = tool ? keep(tool.intersect(prim)) : prim;
      }
      tools.push(tool!);
      whole = keep(whole!.subtract(tool!));
    }
    // Pieces share the solids of their cuts.
    const made = new Map<string, Prim>();
    const cutSolid = (s: Surf, side: number): Prim => {
      const key = `${side}${JSON.stringify(s)}`;
      let it = made.get(key);
      if (!it) {
        const own = grown(s, side * (model.spec.look.gap ?? GAP));
        const solid = keep(keep(solidOf(wasm, own, keep, model.spec.look.segs)).asOriginal());
        made.set(key, (it = { solid, id: solid.originalID(), s: own }));
      }
      return it;
    };
    const { parts } = model.spec;
    const wholes = new Map<string, Manifold>();
    /** The body as far as a piece's own faces bound it. */
    const around = (p: Piece): Manifold => {
      if (!parts) return whole!;
      const key = parts(p.sides).join();
      let it = wholes.get(key);
      if (!it) wholes.set(key, (it = tools.reduce((a, b) => keep(a.subtract(b)), parts(p.sides).map((i) => solids[i]).reduce((a, b) => keep(a.intersect(b))))));
      return it;
    };
    for (const p of pieces) yield buildPiece(wasm, model, p, around(p), surfaces, prims, cutSolid, fillet);
  } finally {
    owned.forEach((m) => m.delete());
  }
}

export const buildPieces = (wasm: ManifoldToplevel, model: Model, pieces: readonly Piece[] = model.pieces, fillet = true): BuiltPiece[] => [...pieceBuilder(wasm, model, pieces, fillet)];

/** A loop whose sides are short enough to bend with the face. */
const densified = (loop: readonly P2[], tile: number): P2[] =>
  loop.flatMap((p, i) => {
    const q = loop[(i + 1) % loop.length];
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / tile));
    return Array.from({ length: n }, (_, k): P2 => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
  });

/** Whether a solid lies well outside the layer beyond a cut. The solids here are cut from the body, so a layer that reaches one reaches its surface. */
function clears(solid: Manifold, cut: Surf): boolean {
  const { vertProperties: v, triVerts, numProp } = solid.getMesh();
  for (let i = 0; i < v.length; i += numProp) if (gap(cut, [v[i], v[i + 1], v[i + 2]]) > -0.04) return false;
  if (cut.kind === 'plane') return true;
  // A curved layer may pass between the corners. A distance tells how large a part of a triangle it clears at once.
  const at = (i: number): Vec3 => [v[i * numProp], v[i * numProp + 1], v[i * numProp + 2]];
  const free = (a: Vec3, b: Vec3, c: Vec3): boolean => {
    const mid = scale(add(add(a, b), c), 1 / 3);
    const reach = Math.max(length(sub(a, mid)), length(sub(b, mid)), length(sub(c, mid)));
    const g = gap(cut, mid);
    if (g > -0.04) return false;
    if (g < -0.04 - reach || reach < 0.02) return true;
    const [x, y, z] = [length(sub(a, b)), length(sub(b, c)), length(sub(c, a))];
    const [p, q, r] = x >= y && x >= z ? [a, b, c] : y >= z ? [b, c, a] : [c, a, b];
    const half = scale(add(p, q), 0.5);
    return free(p, half, r) && free(half, q, r);
  };
  for (let t = 0; t < triVerts.length; t += 3) if (!free(at(triVerts[t]), at(triVerts[t + 1]), at(triVerts[t + 2]))) return false;
  return true;
}

/** A corner of a painted triangle: place and normal. */
type Corner = readonly [Vec3, Vec3];
/** Cuts a triangle along f = 0. */
function split(t: readonly Corner[], f: (p: Vec3) => number): (readonly Corner[])[] {
  const v = t.map(([p]) => f(p));
  if (v.every((x) => x > -1e-5) || v.every((x) => x < 1e-5)) return [t];
  const at = (i: number, j: number): Corner => {
    const k = v[i] / (v[i] - v[j]);
    const mix = (a: Vec3, b: Vec3) => add(scale(a, 1 - k), scale(b, k));
    return [mix(t[i][0], t[j][0]), normalize(mix(t[i][1], t[j][1]))];
  };
  // The corner alone on its side.
  const i = [0, 1, 2].find((k) => v[k] > 0 !== v[(k + 1) % 3] > 0 && v[k] > 0 !== v[(k + 2) % 3] > 0)!;
  const [j, k] = [(i + 1) % 3, (i + 2) % 3];
  const [p, q] = [at(i, j), at(i, k)];
  return [[t[i], p, q], [p, t[j], t[k]], [p, t[k], q]];
}

/** Turns the outline of a cone with round ends about its axis. */
function addPost({ from, to, r, color }: Post, positions: number[], normals: number[], paint: number[], indices: number[]) {
  const axis = sub(to, from);
  const long = length(axis);
  const a = scale(axis, 1 / long);
  const [u, w] = frameOf(a);
  // The slope of a side that touches both balls.
  const tilt = Math.asin((r[0] - r[1]) / long);
  const [N, M] = [32, 10];
  const base = paint.length;
  for (let i = 0; i <= 2 * M + 1; i++) {
    const end = i > M ? 1 : 0;
    const t = end ? tilt + ((i - M - 1) / M) * (Math.PI / 2 - tilt) : -Math.PI / 2 + (i / M) * (Math.PI / 2 + tilt);
    for (let j = 0; j < N; j++) {
      const side = add(scale(u, Math.cos((2 * Math.PI * j) / N)), scale(w, Math.sin((2 * Math.PI * j) / N)));
      const n = add(scale(a, Math.sin(t)), scale(side, Math.cos(t)));
      positions.push(...add(end ? to : from, scale(n, r[end])));
      normals.push(...n);
      paint.push(color);
      if (i > 2 * M) continue;
      const [p, q] = [base + i * N + j, base + i * N + ((j + 1) % N)];
      indices.push(p, q, q + N, p, q + N, p + N);
    }
  }
}

function buildPiece(wasm: ManifoldToplevel, model: Model, piece: Piece, whole: Manifold, bodySurfaces: readonly Surface[], bodyPrims: ReadonlyMap<number, readonly number[]>, cutSolid: (s: Surf, side: number) => Prim, fillet: boolean): BuiltPiece {
  const { spec, faces } = model;
  const { look } = spec;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const surfaces = [...bodySurfaces];
    const prims = new Map(bodyPrims);
    let solid = whole;
    // First what the piece lies in: the other cuts then meet a small solid.
    for (const { s: cut, side } of [...piece.cuts].sort((a, b) => b.side - a.side)) {
      if (side < 0 && clears(solid, cut)) continue;
      const prim = cutSolid(cut, side);
      prims.set(prim.id, [surfaces.push(surfaceOf('cut', prim.s, -side, false, surfaces.length)) - 1]);
      solid = keep(side < 0 ? solid.intersect(prim.solid) : solid.subtract(prim.solid));
    }
    if (fillet && piece.sites.length) {
      const finer = look.segs ? 2 : 1;
      const opts: FilletOptions = { outerRadius: look.round, innerRadius: look.inner?.(piece.sides) ?? 0.008, step: 0.04 / finer, arcStep: Math.PI / 6 / finer, maxReach: look.paint ? 1.5 * look.round : look.border * 0.62, maxTurn: Math.PI / 12 / finer };
      const ridge: FilletOptions = { ...opts, outerRadius: look.ridge ?? look.round, maxReach: look.rim ? (look.border + look.rim) * 0.7 : opts.maxReach };
      // The rounding reaches equally far on both sides of a cut, however slanting it is: else it would run under the stickers
      // on the sharp side, and they would seem to lie off centre.
      const even = ({ a, b, points }: Crease): FilletOptions => {
        const phi = Math.max(...points.map((p) => Math.acos(Math.max(-1, Math.min(1, dot(surfaces[a].n(p), surfaces[b].n(p)))))));
        return { ...opts, outerRadius: look.round * Math.min(look.paint ? 1 : 1.5, 1 / Math.tan(phi / 2)) };
      };
      const removers = findCreases(solid.getMesh(), surfaces, prims).flatMap((c) =>
        // The edges of a window in a painted face stay sharp.
        look.paint && surfaces[c.a].outer && surfaces[c.b].outer && (surfaces[c.a].kind === 'notch' || surfaces[c.b].kind === 'notch') ? [] : creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, surfaces[c.a].outer && surfaces[c.b].outer ? ridge : surfaces[c.a].outer || surfaces[c.b].outer ? even(c) : opts).map(keep),
      );
      if (removers.length) solid = keep(M.difference([solid, ...removers]));
    }
    // Specks the rounding tool leaves at sharp tips.
    const parts = solid.decompose().map(keep);
    if (parts.length > 1) solid = parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));

    const data = bodyData(solid.getMesh(), surfaces, prims);
    const positions: number[] = [];
    const normals: number[] = [];
    const paint: number[] = [];
    const indices: number[] = [];
    // A piece of one colour needs no borders between paint and plastic.
    const through = look.solid && piece.sites.length && piece.sites.every((s) => s.color === piece.sites[0].color) ? piece.sites[0].color : null;
    if (!look.paint || through !== null) {
      for (const v of data.positions) positions.push(v);
      for (const v of data.normals) normals.push(v);
      for (let i = 0; i < data.positions.length / 3; i++) paint.push(through ?? -1);
      for (const i of data.indices) indices.push(i);
    } else {
      // The borders between the piece's colours: where two faces are equally near, and the planes that divide one face.
      const borders: ((p: Vec3) => number)[] = [(p) => model.under(p).h + 0.5 * look.round];
      piece.sites.forEach(({ face, color }, i) => {
        for (const [s] of faces[face].only ?? []) borders.push((p) => gap(s, p));
        for (const other of piece.sites.slice(i + 1)) {
          const [a, b] = [faces[face].s, faces[other.face].s];
          if (a !== b && other.color !== color) borders.push((p) => gap(a, p) - gap(b, p));
        }
      });
      const corner = (i: number): Corner => [
        [data.positions[3 * i], data.positions[3 * i + 1], data.positions[3 * i + 2]],
        [data.normals[3 * i], data.normals[3 * i + 1], data.normals[3 * i + 2]],
      ];
      const seen = new Map<number, number>();
      for (let t = 0; t < data.indices.length; t += 3) {
        const own = [0, 1, 2].map((k) => data.indices[t + k]);
        const whole = own.map(corner);
        const shown = whole.some(([p]) => model.under(p).h > -1.2 * look.round);
        const parts = shown ? borders.reduce((list, f) => list.flatMap((q) => split(q, f)), [whole as readonly Corner[]]) : [whole];
        for (const part of parts) {
          const m = scale(add(add(part[0][0], part[1][0]), part[2][0]), 1 / 3);
          const { h, face } = model.under(m);
          const color = piece.sites.find((s) => s.face === face)?.color ?? faces[face].color;
          // A wall that leaves the outside at a very flat angle still looks like a part of it.
          const steep = part.some(([p, n]) => dot(n, normalAt(faces[face].s, p)) < 0.8);
          const tag = h < (steep ? -0.5 : -4) * look.round ? -1 : color;
          part.forEach(([p, n], k) => {
            const id = parts.length === 1 ? own[k] * 32 + tag + 1 : -1;
            let v = id < 0 ? undefined : seen.get(id);
            if (v === undefined) {
              v = paint.length;
              if (id >= 0) seen.set(id, v);
              positions.push(...p);
              normals.push(...n);
              paint.push(tag);
            }
            indices.push(v);
          });
        }
      }
    }
    if (look.paint) {
      // Below its outside the piece has the same colours all the way through.
      const own = (piece.sites.length ? piece.sites : faces.map((f, face) => ({ face, color: f.color }))).filter((s) => s.color >= 0).map(({ face, color }) => {
        const { s, only = [] } = faces[face];
        return { color, depth: (p: Vec3) => gap(s, p) - Math.max(0, ...only.map(([o]) => gap(o, p))) };
      });
      const inner = colourThrough({ positions, normals, indices, paint }, own, faces.some((f) => f.s.kind !== 'plane' || f.only));
      for (const [list, by] of [[positions, inner.positions], [normals, inner.normals], [paint, inner.paint], [indices, inner.indices]]) {
        list.length = 0;
        for (const x of by) list.push(x);
      }
    }
    for (const post of piece.posts) addPost(post, positions, normals, paint, indices);
    const stickersFrom = indices.length;
    const sticks: number[] = [];
    if (look.silver) {
      const laid = addStickers(wasm, { positions, normals, paint, indices }, data, fittedFaces(faces.map(({ s, color }) => ({ s, paint: color })), gap, normalAt), look);
      for (const { face } of piece.sites) {
        sticks.push(laid.get(face) ?? 0);
        laid.delete(face);
      }
      // Faces of which the model has seen nothing, for a sliver.
      sticks.push(...[...laid.values()].filter((n) => n));
    }
    for (const site of look.paint || look.silver ? [] : piece.sites) {
      const { chart, loops, parts: count } = stickerOutline(wasm, model, piece, site);
      sticks.push(count);
      if (!loops.length) continue;
      const color = site.color;
      const isFlat = chart.s.kind === 'plane';
      const size = chart.s.kind === 'dome' ? 0.05 : TILE;
      const outline = isFlat ? loops : loops.map((l) => densified(l, size));
      const vertex = (x: number, y: number, h: number) => {
        const p = chart.from(x, y, h);
        positions.push(...p);
        // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
        normals.push(...normalAt(chart.s, p));
        paint.push(color);
      };
      const all = outline.flat();
      const base = paint.length;
      for (const h of [LIFT, SUNK]) for (const [x, y] of all) vertex(x, y, h);
      let start = base;
      for (const loop of outline) {
        const m = loop.length;
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m;
          indices.push(start + i, start + all.length + i, start + all.length + j, start + i, start + all.length + j, start + j);
        }
        start += m;
      }
      if (isFlat) {
        for (const t of wasm.triangulate(outline as P2[][])) indices.push(base + t[0], base + t[1], base + t[2]);
        continue;
      }
      // On a curved face the sticker is laid in small tiles.
      const whole = keep(new wasm.CrossSection(outline as P2[][], 'NonZero'));
      const { min, max } = whole.bounds();
      for (let i = Math.floor(min[0] / size); i * size < max[0]; i++) {
        for (let j = Math.floor(min[1] / size); j * size < max[1]; j++) {
          const [x, y] = [i * size, j * size];
          const tile = keep(whole.intersect(keep(new wasm.CrossSection([[[x, y], [x + size, y], [x + size, y + size], [x, y + size]]], 'NonZero'))));
          const polygons = tile.toPolygons();
          if (!polygons.length) continue;
          const at = paint.length;
          for (const q of polygons.flat()) vertex(q[0], q[1], LIFT);
          for (const t of wasm.triangulate(polygons)) indices.push(at + t[0], at + t[1], at + t[2]);
        }
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int8Array(paint), stickersFrom, parts: sticks };
  });
}
