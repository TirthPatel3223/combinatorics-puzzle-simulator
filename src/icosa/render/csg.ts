/** Watertight rounded bodies and stickers for every piece shape of a puzzle, joined into one mesh each. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale } from '../../puzzle/vec';
import { type BodyData, type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { V } from '../frame';
import type { Model, Shape, Wall } from '../model';
import { cutDistance, cutNormal, grown } from '../solid';
import { type RoundBody, roundBody } from './body';
import { stickerOutline } from './outline';

export interface BuiltShape extends BodyData {
  /** Where each sticker's vertices start and end, in the order of the shape's faces; the body comes first. */
  readonly stickers: ReadonlyArray<readonly [from: number, to: number]>;
  readonly bodyVerts: number;
  /** Stickers that came out in more or less than one part. */
  readonly faults: number;
}

const SEGS = 128;
type Keep = <T extends { delete(): void }>(m: T) => T;

/** Half the gap between two pieces, in units. */
export const GAP = 0.003;

function placed(m: Manifold, a: Vec3, at: number): Manifold {
  const u = normalize(cross(Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a));
  const w = cross(a, u);
  return m.transform([...u, 0, ...w, 0, ...a, 0, a[0] * at, a[1] * at, a[2] * at, 1]);
}

/** The part of space inside a cut moved out by `grow`. */
function insideOf(M: ManifoldToplevel['Manifold'], wall: Wall, grow: number, keep: Keep): Manifold {
  const s = grown(wall.surface, grow);
  // Facets on the true surface at their middles as much as at their corners.
  const fair = 2 / (1 + Math.cos(Math.PI / SEGS));
  if (s.kind === 'plane') {
    const box = keep(M.cube([8, 8, 4]));
    return placed(keep(box.translate([-4, -4, 0])), wall.a, s.h);
  }
  if (s.kind === 'ball') return placed(keep(M.sphere(s.r * fair, SEGS)), wall.a, s.c);
  const long = 3;
  return placed(keep(M.cylinder(long, 0, long * Math.tan(s.w) * fair, SEGS)), wall.a, s.t);
}

export function buildShape(wasm: ManifoldToplevel, model: Model, shape: Shape, round: RoundBody, fillet = true): BuiltShape {
  const { spec } = model;
  const { look } = spec;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    const { overhang } = spec;
    // A piece under a cap ends at the cap's underside.
    const under = (g: number) => {
      const k = (overhang!.from * spec.solid.faces[0].d - g) / spec.solid.faces[0].d;
      return M.hull(spec.solid.faces.flatMap((f) => f.corners.map((p): [number, number, number] => [p[0] * k, p[1] * k, p[2] * k])));
    };
    const start = keep(keep(round.mesh(wasm)).asOriginal());
    let solid: Manifold = start;
    prims.set(start.originalID(), [surfaces.push({ kind: 'body', g: round.distance, n: round.normal, outer: true, group: 0 }) - 1]);
    const cut = (made: Manifold, s: Pick<Surface, 'g' | 'n'>, isIn: boolean) => {
      const prim = keep(keep(made).asOriginal());
      prims.set(prim.originalID(), [surfaces.push({ kind: 'cut', ...s, outer: false, group: surfaces.length }) - 1]);
      solid = keep(isIn ? solid.intersect(prim) : solid.subtract(prim));
    };
    const cuts = [...shape.inside.map((i) => [i, true] as const), ...shape.outside.map((i) => [i, false] as const)];
    for (const [i, isIn] of cuts) {
      const wall = model.walls[i];
      const s = grown(wall.surface, isIn ? -GAP : GAP);
      const sign = isIn ? 1 : -1;
      cut(insideOf(M, wall, isIn ? -GAP : GAP, keep), { g: (p) => sign * cutDistance(s, wall.a, p), n: (p) => scale(cutNormal(s, wall.a, p), sign) }, isIn);
    }
    const core = spec.core + GAP;
    cut(M.sphere(core, 64), { g: (p) => core - length(p), n: (p) => scale(normalize(p), -1) }, false);

    // Pieces on the same side of every cut come out together: keep the one round this shape's middle.
    const dir = normalize(shape.center);
    const pick = (m: Manifold): Manifold => {
      const parts = m.decompose();
      if (parts.length <= 1) {
        parts.forEach((p) => p.delete());
        return m;
      }
      let best = -1;
      let most = -Infinity;
      parts.forEach((p, k) => {
        const { min, max } = p.boundingBox();
        const c: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
        const v = p.volume() < 1e-7 ? -2 : dot(normalize(c), dir);
        if (v > most) [best, most] = [k, v];
      });
      parts.forEach((p, k) => (k === best ? keep(p) : p.delete()));
      return parts[best];
    };
    solid = pick(solid);
    if (shape.buried) {
      const low = under(GAP);
      const k = overhang!.from - GAP;
      const n = (p: Vec3) => spec.solid.faces.reduce((a, b) => (dot(b.n, p) > dot(a.n, p) ? b : a)).n;
      cut(low, { g: (p) => dot(n(p), p) - k, n }, true);
    }
    if (overhang && !shape.buried) {
      // The cap out to the plane square to a corner: this piece's own, or room for a neighbour's.
      for (const a of shape.cap ? [shape.cap] : V.map((v) => v.a).filter((v) => dot(v, shape.center) > 0.5)) {
        const sign = shape.cap ? 1 : -1;
        const h = overhang.plane + sign * GAP;
        const prim = keep(placed(keep(keep(M.cube([8, 8, 4])).translate([-4, -4, 0])), a, h).asOriginal());
        prims.set(prim.originalID(), [surfaces.push({ kind: 'rim', g: (p) => sign * (h - dot(p, a)), n: () => scale(a, -sign), outer: false, group: surfaces.length }) - 1]);
        const low = keep(keep(under(shape.cap ? 0 : GAP)).asOriginal());
        const top = (p: Vec3) => spec.solid.faces.reduce((x, b) => (dot(b.n, p) > dot(x.n, p) ? b : x)).n;
        const d = overhang.from - (shape.cap ? 0 : GAP);
        prims.set(low.originalID(), [surfaces.push({ kind: 'cap', g: (p) => sign * (d - dot(top(p), p)), n: (p) => scale(top(p), -sign), outer: false, group: surfaces.length }) - 1]);
        if (shape.cap) solid = keep(solid.add(keep(keep(start.intersect(prim)).subtract(low))));
        else solid = keep(solid.subtract(keep(prim.subtract(low))));
      }
    }
    if (fillet) {
      const opts: FilletOptions = { outerRadius: look.border * 0.45, innerRadius: 0.006, step: 0.03, arcStep: Math.PI / 6, maxReach: look.border * 0.5, maxTurn: Math.PI / 12 };
      const removers = findCreases(solid.getMesh(), surfaces, prims).flatMap((c) => creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, opts).map(keep));
      if (removers.length) solid = pick(keep(M.difference([solid, ...removers])));
    }
    // After the rounding: the slivers a ball leaves at a petal's tip are thinner than the rounding tool.
    if (spec.knob) {
      const { r, at } = spec.knob;
      for (const a of shape.knob ? [shape.knob] : V.map((v) => v.a).filter((v) => dot(v, normalize(shape.center)) > 0.5)) {
        const c = scale(a, at);
        const far = (p: Vec3) => add(p, scale(c, -1));
        if (!shape.knob) cut(M.sphere(r + GAP, 48).translate([...c]), { g: (p) => length(far(p)) - r - GAP, n: (p) => scale(normalize(far(p)), -1) }, false);
        else {
          // What is left of the corner under the ball holds it.
          const k = 0.96;
          const low = M.hull(spec.solid.faces.flatMap((f) => f.corners.map((p): [number, number, number] => [p[0] * k, p[1] * k, p[2] * k])));
          const top = (p: Vec3) => spec.solid.faces.reduce((x, f) => (dot(f.n, p) / f.d > dot(x.n, p) / x.d ? f : x));
          cut(low, { g: (p) => dot(top(p).n, p) - k * top(p).d, n: (p) => top(p).n }, true);
          const ball = keep(keep(M.sphere(r, 48).translate([...c])).asOriginal());
          prims.set(ball.originalID(), [surfaces.push({ kind: 'ball', g: (p) => length(far(p)) - r, n: (p) => normalize(far(p)), outer: true, group: surfaces.length }) - 1]);
          solid = keep(solid.add(ball));
        }
      }
      solid = pick(solid);
    }
    const body = bodyData(solid.getMesh(), surfaces, prims);
    const positions = [...body.positions];
    const normals = [...body.normals];
    const indices = [...body.indices];
    const bodyVerts = positions.length / 3;
    let faults = 0;
    const stickers = (shape.bare ? [] : shape.faces).map((face): [number, number] => {
      const f = spec.solid.faces[face];
      const from = positions.length / 3;
      const loops = stickerOutline(wasm, model, shape, face, look.border, look.corner);
      if (loops.length !== 1) faults++;
      for (const loop of loops) {
        const base = positions.length / 3;
        for (const h of [f.d + look.lift, f.d - 0.004]) {
          for (const [x, y] of loop) {
            positions.push(...add(scale(f.n, h), add(scale(f.u, x), scale(f.w, y))));
            // The rim is thinner than a pixel; shaded like the top its edge does not glint.
            normals.push(...f.n);
          }
        }
        const m = loop.length;
        for (const t of wasm.triangulate([loop.map((p): [number, number] => [p[0], p[1]])])) indices.push(base + t[0], base + t[1], base + t[2]);
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m;
          indices.push(base + i, base + m + i, base + m + j, base + i, base + m + j, base + j);
        }
      }
      return [from, positions.length / 3];
    });
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), stickers, bodyVerts, faults };
  });
}

export function buildShapes(wasm: ManifoldToplevel, model: Model, fillet = true): BuiltShape[] {
  const round = roundBody(model.spec.solid, model.spec.look.ridge);
  return model.shapes.map((s) => buildShape(wasm, model, s, round, fillet));
}
