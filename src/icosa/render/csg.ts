/** Watertight rounded bodies and stickers for every piece shape of a puzzle, joined into one mesh each. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { crispCorner } from '../../render/crisp';
import { type BodyData, type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { F, GROUP, V } from '../frame';
import type { Model, Shape, Wall } from '../model';
import { type Face, cutDistance, cutNormal, grown } from '../solid';
import type { Grip } from '../spec';
import { type RoundBody, roundBody } from './body';
import { pegOf } from './flower';
import { ballSticker, globe, plateOnBall } from './globe';
import { tracedOf } from './traced';
import { dishOutline, inDish, stickerOutline } from './outline';

export interface BuiltShape extends BodyData {
  /** Where each sticker's vertices start and end, in the order of the shape's faces; the body comes first. */
  readonly stickers: ReadonlyArray<readonly [from: number, to: number]>;
  readonly bodyVerts: number;
  /** Stickers that came out in more or less than one part. */
  readonly faults: number;
}

const SEGS = 128;
const DISH_SEGS = 168;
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
  if (shape.absent) return { positions: new Float32Array(), normals: new Float32Array(), indices: new Uint32Array(), stickers: [], bodyVerts: 0, faults: 0 };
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
    for (const i of shape.faces) {
      const { n, dish } = spec.solid.faces[i];
      if (!dish) continue;
      const c = scale(n, dish.c);
      const prim = keep(placed(keep(M.sphere(dish.r, DISH_SEGS)), n, dish.c).asOriginal());
      prims.set(prim.originalID(), [surfaces.push({ kind: 'body', g: (p) => dish.r - length(sub(p, c)), n: (p) => normalize(sub(c, p)), outer: true, group: surfaces.length }) - 1]);
      solid = keep(solid.subtract(prim));
    }
    const core = spec.core + GAP;
    cut(M.sphere(core, 64), { g: (p) => core - length(p), n: (p) => scale(normalize(p), -1) }, false);

    const traced = tracedOf(wasm, model, shape);
    if (traced) cut(traced.mesh(), traced, true);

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
    /** A flat plate on a face, its outline in the face's frame, between two heights over the middle of the puzzle. */
    const plate = (f: Face, loop: ReadonlyArray<readonly [number, number]>, high: number, low: number, sharp: boolean) => {
      const base = positions.length / 3;
      const m = loop.length;
      const at = ([x, y]: readonly [number, number], h: number) => add(scale(f.n, h), add(scale(f.u, x), scale(f.w, y)));
      // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
      for (const h of sharp ? [high] : [high, low]) for (const p of loop) (positions.push(...at(p, h)), normals.push(...f.n));
      for (const t of wasm.triangulate([loop.map((p): [number, number] => [p[0], p[1]])])) indices.push(base + t[0], base + t[1], base + t[2]);
      const wall = sharp ? positions.length / 3 : base;
      if (sharp) {
        for (const h of [high, low]) {
          loop.forEach((p, i) => {
            const [a, b] = [loop[(i + m - 1) % m], loop[(i + 1) % m]];
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            positions.push(...at(p, h));
            normals.push(...add(scale(f.u, (b[1] - a[1]) / l), scale(f.w, (a[0] - b[0]) / l)));
          });
        }
      }
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        indices.push(wall + i, wall + m + i, wall + m + j, wall + i, wall + m + j, wall + j);
      }
    };
    /** A flat plate with holes. */
    const patch = (f: Face, loops: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, high: number, low: number) => {
      const base = positions.length / 3;
      const all = loops.flat();
      for (const h of [high, low]) for (const [x, y] of all) (positions.push(...add(scale(f.n, h), add(scale(f.u, x), scale(f.w, y)))), normals.push(...f.n));
      for (const t of wasm.triangulate(loops.map((l) => l.map((p): [number, number] => [p[0], p[1]])))) indices.push(base + t[0], base + t[1], base + t[2]);
      let from = base;
      for (const { length: m } of loops) {
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m;
          indices.push(from + i, from + all.length + i, from + all.length + j, from + i, from + all.length + j, from + j);
        }
        from += m;
      }
    };
    const star = spec.grip && shape.middleOf >= 0 && model.axes[shape.middleOf].family === spec.grip.family ? starOf(wasm, model, shape, spec.grip) : null;
    if (star) plate(star.face, star.outline(0), star.face.d + spec.grip!.height, star.face.d - 0.01, true);
    const peg = pegOf(model, shape);
    const pour = (s: { readonly positions: ArrayLike<number>; readonly normals: ArrayLike<number> }) => {
      const base = positions.length / 3;
      for (let i = 0; i < s.positions.length; i++) (positions.push(s.positions[i]), normals.push(s.normals[i]));
      for (let i = 0; i < s.positions.length / 3; i++) indices.push(base + i);
    };
    if (peg) pour(peg.body);
    const bodyVerts = positions.length / 3;
    let faults = 0;
    const stickers = (shape.bare ? [] : shape.faces).map((face): [number, number] => {
      const f = spec.solid.faces[face];
      const from = positions.length / 3;
      if (traced) {
        for (const p of traced.stickers(face)) patch(f, p, f.d + look.lift, f.d - 0.004);
        return [from, positions.length / 3];
      }
      if (spec.solid.ball) {
        const patches = ballSticker(wasm, model, shape, shape.faces.indexOf(face), keep);
        if (patches.length !== 1) faults++;
        for (const p of patches) {
          const mesh = plateOnBall(wasm, p, spec.solid.radius - 0.004, spec.solid.radius + look.lift, keep).getMesh();
          const base = positions.length / 3;
          for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
            const q: Vec3 = [mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]];
            positions.push(...q);
            normals.push(...normalize(q));
          }
          for (const t of mesh.triVerts) indices.push(base + t);
        }
        return [from, positions.length / 3];
      }
      if (f.dish) {
        const own = dishOutline(wasm, model, shape, face, look.border, crispCorner(look.border, look.corner));
        if (own.length !== 1) faults++;
        const c = scale(f.n, f.dish.c);
        for (const loop of own) {
          // A flat plate, divided finely and laid into the hollow.
          const flat = keep(keep(new wasm.CrossSection([loop.map((p): [number, number] => [p[0], p[1]])], 'NonZero')).extrude(1));
          const laid = keep(
            keep(flat.refineToLength(0.05)).warp((v) => {
              const { r } = f.dish!;
              const p = inDish(f, v[0], v[1]);
              const out = v[2] > 0.5 ? look.lift : -0.004;
              const q = add(p, scale(sub(c, p), out / r));
              [v[0], v[1], v[2]] = q;
            }),
          );
          const mesh = laid.getMesh();
          const base = positions.length / 3;
          for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
            const p: Vec3 = [mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]];
            positions.push(...p);
            normals.push(...normalize(sub(c, p)));
          }
          for (const t of mesh.triVerts) indices.push(base + t);
        }
        return [from, positions.length / 3];
      }
      const loops = stickerOutline(wasm, model, shape, face, look.border, crispCorner(look.border, look.corner));
      if (loops.length !== 1) faults++;
      for (const loop of loops) plate(f, loop, f.d + look.lift, f.d - 0.004, false);
      if (star) plate(f, star.outline(look.border), f.d + spec.grip!.height + look.lift, f.d + spec.grip!.height - 0.004, false);
      if (peg?.capFace === face) pour(peg.sticker);
      return [from, positions.length / 3];
    });
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), stickers, bodyVerts, faults };
  });
}

/** The outline of a face's grip, drawn in by some width, in the face's frame. */
function starOf(wasm: ManifoldToplevel, model: Model, shape: Shape, grip: Grip) {
  const face = model.spec.solid.faces[shape.faces[0]];
  const tips = F.filter((x) => dot(x.a, face.n) > 0.7).map((x) => Math.atan2(dot(x.a, face.w), dot(x.a, face.u)));
  tips.sort((a, b) => a - b);
  const pts = tips.flatMap((t): [number, number][] => [[t, grip.tip], [t + Math.PI / tips.length, grip.notch]].map(([a, r]) => [r * Math.cos(a), r * Math.sin(a)]));
  return {
    face,
    outline: (inset: number): [number, number][] =>
      scoped((keep) => {
        const raw = keep(new wasm.CrossSection([pts], 'NonZero'));
        const { corner } = grip;
        // Rounded at the tips, then in the notches.
        const round = keep(keep(keep(raw.offset(-corner, 'Miter', 6, 32)).offset(2 * corner, 'Round', 2, 32)).offset(-corner - inset, 'Round', 2, 32));
        return round.toPolygons()[0].map((p): [number, number] => [p[0], p[1]]);
      }),
  };
}

/** The hollow inside of a puzzle with openings: a shell of round lobes, one behind every turning part, held by screws at the corners. */
export interface BuiltCore {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  /** Where the screw heads sit, inside. */
  readonly screws: readonly Vec3[];
}

export function buildCore(wasm: ManifoldToplevel, model: Model): BuiltCore | null {
  const { spec } = model;
  const { open } = spec;
  if (!open) return null;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const LEDGE = 0.01;
    const holes = open.families.flatMap((family) => {
      const shape = model.shapes.find((s) => s.absent && model.axes[s.middleOf].family === family)!;
      let hole = keep(insideOf(M, model.walls[shape.inside[0]], 0, keep));
      for (const i of shape.outside) hole = keep(hole.subtract(keep(insideOf(M, model.walls[i], LEDGE, keep))));
      const axis = model.axes[shape.middleOf].a;
      // The part on the axis, not the far end of it.
      const from = keep(placed(keep(keep(M.cube([8, 8, 4])).translate([-4, -4, 0])), axis, open.inner * 0.8));
      hole = keep(hole.intersect(from));
      return model.axes.flatMap((x) => {
        if (x.family !== family) return [];
        const g = GROUP.find((m) => dot(mat3Vec(m, axis), x.a) > 1 - 1e-6)!;
        return [keep(hole.transform([g[0], g[3], g[6], 0, g[1], g[4], g[7], 0, g[2], g[5], g[8], 0, 0, 0, 0, 1]))];
      });
    });
    const outer = keep(M.sphere(spec.core, 128));
    const inner = keep(M.sphere(open.inner, 128));
    const shell = keep(M.difference([outer, inner, ...holes]));
    const mesh = shell.getMesh();
    const n = mesh.numProp;
    const positions = new Float32Array((mesh.vertProperties.length / n) * 3);
    for (let i = 0; i < positions.length / 3; i++) for (let k = 0; k < 3; k++) positions[3 * i + k] = mesh.vertProperties[n * i + k];
    const screws = new Map<string, Vec3>();
    for (const f of spec.solid.faces) for (const c of f.corners) screws.set(c.map((x) => x.toFixed(3)).join(), scale(normalize(c), open.inner));
    return { positions, indices: new Uint32Array(mesh.triVerts), screws: [...screws.values()] };
  });
}

export function buildShapes(wasm: ManifoldToplevel, model: Model, fillet = true): BuiltShape[] {
  const { solid } = model.spec;
  const round = solid.ball ? globe(solid.radius) : roundBody(solid, model.spec.look.ridge);
  return model.shapes.map((s) => buildShape(wasm, model, s, round, fillet));
}
