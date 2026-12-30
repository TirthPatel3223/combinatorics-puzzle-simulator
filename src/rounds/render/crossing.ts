/** The puzzles of arecibo.ts: solid plastic pieces in a black frame that is open on both sides, and Algol's clear ones between sheets of acrylic. */
import * as THREE from 'three';
import type { Vec3 } from '../../puzzle/vec';
import { type CrossingId, MARGIN, circlesOf } from '../puzzles/arecibo';
import { type P2, type Tile, lay, turned } from '../puzzles/flat';
import { rim, scallops } from '../puzzles/frames';
import { even, inside, rays, shrink } from './flat';
import { type BuiltPart, MeshBuilder } from './mesh';

/** Thickness of the whole puzzle: the collection's millimetres over the radius of a circle. */
const THICK: Readonly<Record<CrossingId, number>> = { arecibo: 0.34, 'arecibo-plus': 0.34, 'rainbow-arecibo': 0.32, 'rainbow-arecibo-plus': 0.26, pyramium: 0.46, algol: 0.24 };
/** Half the groove between two pieces. The Arecibo's are the widest on the photos. */
const GAP: Readonly<Record<CrossingId, number>> = { arecibo: 0.016, 'arecibo-plus': 0.008, 'rainbow-arecibo': 0.008, 'rainbow-arecibo-plus': 0.0075, pyramium: 0.009, algol: 0.012 };
/** How far the pieces lie below the edge of the frame. */
const SUNK = 0.018;
/** How deep the grooves between them are. */
const GROOVE = 0.05;
/** Half the thickness of Algol's middle sheet, and the band of plastic round the hole in a triangle. */
const SHEET = 0.06;
const BAND = 0.076;

const ring = (at: readonly P2[], h: number): Vec3[] => at.map((p) => lay(p, h));

/** A piece, the same from above and below: one colour through and through. `hole`: an open middle. `lip`: a raised edge. */
function solid(t: Tile, half: number, gap: number, look: { readonly hole?: boolean; readonly lip?: boolean } = {}): BuiltPart {
  const out = new MeshBuilder();
  const angles = rays(t, look.lip ? 12 : t.corners.length > 4 ? 7 : 8);
  const small = Math.min(...t.corners.map(([x, y]) => Math.hypot(x - t.middle[0], y - t.middle[1])));
  const round = Math.min(look.lip ? 0.022 : 0.01, small * 0.3);
  const line = (inset: number, r = round) => inside(t, angles, inset, r);
  const [wall, bevel, flat] = [line(gap), line(gap + 0.003), line(gap + (look.lip ? 0.014 : 0.009))];
  const soft = look.lip ? 0.022 : 0.012;
  const hole = look.hole ? line(gap + BAND, 0.015) : null;
  const [edge, dip] = [line(gap + 0.034), line(gap + 0.04)];
  // Bones and horns are too narrow for a hollow.
  const lip = look.lip && t.kind !== 'hub' && Math.min(...dip.map((p) => Math.hypot(p[0] - t.middle[0], p[1] - t.middle[1]))) > 0.05 ? [edge, dip] : null;
  for (const sign of [1, -1] as const) {
    const flip = sign < 0;
    const at = (p: readonly P2[], h: number) => ring(p, sign * h);
    out.skin([at(wall, 0), at(wall, half - soft)], t.color, { flip });
    out.skin([at(wall, half - soft), at(bevel, half - soft / 3), at(flat, half)], t.color, { flip });
    if (hole) {
      out.skin([at(flat, half), at(hole, half)], t.color, { flip });
      out.skin([at(hole, half), at(hole, 0)], t.color, { flip });
    } else if (lip) {
      out.skin([at(flat, half), at(lip[0], half)], t.color, { flip });
      out.skin([at(lip[0], half), at(lip[1], half - 0.014)], t.color, { flip });
      out.skin([at(lip[1], half - 0.014), at([t.middle], half - 0.014)], t.color, { flip });
    } else out.skin([at(flat, half), at([t.middle], half)], t.color, { flip });
  }
  return out.done();
}

/** Circles joined by straight lines: the outline of two of them side by side. */
function stadium(half: number, r: number): P2[] {
  const end = (s: 1 | -1) => Array.from({ length: 49 }, (_, i): P2 => {
    const a = (s > 0 ? -Math.PI / 2 : Math.PI / 2) + (Math.PI * i) / 48;
    return [s * half + r * Math.cos(a), r * Math.sin(a)];
  });
  return [...end(1), ...end(-1)];
}

/** A flat face with holes, looking up or down. */
function level(out: MeshBuilder, contour: readonly P2[], holes: readonly (readonly P2[])[], h: number, up: boolean, paint: number): void {
  const v = (p: P2) => new THREE.Vector2(p[0], p[1]);
  const inner = holes.map((q) => [...q].reverse());
  const faces = THREE.ShapeUtils.triangulateShape(contour.map(v), inner.map((q) => q.map(v)));
  out.add([...contour, ...inner.flat()].map((p) => lay(p, h)), faces.flat(), paint, !up);
}

/** The black frame. Between the pieces one looks onto a dark bed. */
function frame(id: CrossingId, colors: number): BuiltPart {
  const out = new MeshBuilder();
  const [black, dark] = [colors - 2, colors - 1];
  const circles = circlesOf(id);
  const half = THICK[id] / 2;
  const bed = half - SUNK - GROOVE;
  const outer = even(id === 'arecibo' ? stadium(circles[1][0], 1 + MARGIN[id]) : scallops(circles, 1 + MARGIN[id], 0.12), 0.05);
  const hole = rim(circles, 1.006, 0.04).map(({ p }) => p);
  const wide = shrink(hole, -0.012);
  const top = shrink(outer, 0.03);
  for (const sign of [1, -1] as const) {
    const flip = sign < 0;
    level(out, top, [wide], sign * half, sign > 0, black);
    out.skin([ring(outer, 0), ring(outer, sign * (half - 0.03))], black, { flip });
    out.skin([ring(outer, sign * (half - 0.03)), ring(shrink(outer, 0.01), sign * (half - 0.008)), ring(top, sign * half)], black, { flip });
    out.skin([ring(wide, sign * half), ring(hole, sign * (half - 0.012)), ring(hole, sign * bed)], black, { flip });
    level(out, hole, [], sign * bed, sign > 0, dark);
  }
  return out.done();
}

/** The slot a finger reaches the pieces through: a ring round a disc, open towards the other one. */
function slot(c: P2, away: number): P2[] {
  const [inner, outer, reach] = [0.61, 0.94, 109];
  const [mid, r] = [(inner + outer) / 2, (outer - inner) / 2];
  const put = (q: number, a: number): P2 => {
    const [x, y] = turned([q, 0], away + a);
    return [c[0] + x, c[1] + y];
  };
  const cap = (a: number, s: 1 | -1): P2[] => {
    const m = put(mid, a);
    return Array.from({ length: 9 }, (_, i) => {
      const [x, y] = turned([r, 0], away + a + s * 20 * (i + 0.5));
      return [m[0] + x, m[1] + y] as P2;
    });
  };
  const arc = (q: number, from: number, to: number) => Array.from({ length: 45 }, (_, i) => put(q, from + ((to - from) * i) / 44));
  return [...arc(outer, -reach, reach), ...cap(reach, 1), ...arc(inner, reach, -reach), ...cap(-reach, -1).reverse()];
}

/** Algol's three sheets of acrylic: their faces, their edges, which catch the light, and the screws that hold them. */
function acrylic(colors: number): BuiltPart[] {
  const [clear, steel, dark] = [colors - 3, colors - 2, colors - 1];
  const circles = circlesOf('algol');
  const half = THICK.algol / 2;
  const outer = even(stadium(circles[1][0], 1 + MARGIN.algol), 0.05);
  const slots = circles.map((c) => slot(c, c[0] < 0 ? 180 : 0));
  const hole = rim(circles, 1.012, 0.04).map(({ p }) => p);
  const [faces, edges, metal] = [new MeshBuilder(), new MeshBuilder(), new MeshBuilder()];
  for (const sign of [1, -1] as const) {
    level(faces, outer, slots, sign * half, sign > 0, clear);
    const flip = sign < 0;
    edges.skin([ring(outer, sign * SHEET), ring(outer, sign * half)], clear, { flip });
    // A thin line of light round the upper edge.
    edges.skin([ring(outer, sign * half), ring(shrink(outer, 0.014), sign * (half + 0.001))], clear, { flip });
    for (const s of slots) {
      edges.skin([ring(s, sign * half), ring(s, sign * SHEET)], clear, { flip });
      edges.skin([ring(shrink(s, -0.012), sign * (half + 0.001)), ring(s, sign * half)], clear, { flip });
    }
  }
  edges.skin([ring(outer, -SHEET), ring(outer, SHEET)], clear);
  edges.skin([ring(hole, SHEET), ring(hole, -SHEET)], clear);
  const x = 1.5;
  const screws: P2[] = [...circles, [0, 0.96], [0, -0.96], [x, 0.78], [-x, 0.78], [-x, -0.78], [x, -0.78]];
  const circle = (c: P2, r: number, h: number, n = 24): Vec3[] => Array.from({ length: n }, (_, i): Vec3 => lay([c[0] + r * Math.cos((2 * Math.PI * i) / n), c[1] + r * Math.sin((2 * Math.PI * i) / n)], h));
  for (const c of screws) {
    metal.skin([circle(c, 0.03, -half), circle(c, 0.03, half)], steel);
    // A round head with a hexagonal socket above, a cap nut below.
    metal.skin([circle(c, 0.062, half), circle(c, 0.062, half + 0.022), circle(c, 0.052, half + 0.045), circle(c, 0.034, half + 0.055), circle(c, 0.03, half + 0.055)], steel);
    metal.skin([circle(c, 0.03, half + 0.055, 6), circle(c, 0.03, half + 0.02, 6), [lay(c, half + 0.02)]], dark);
    const under = { flip: true };
    metal.skin([circle(c, 0.072, -half, 6), circle(c, 0.072, -half - 0.05, 6)], steel, under);
    metal.skin([circle(c, 0.072, -half - 0.05, 6), [lay(c, -half - 0.05)]], steel, under);
    metal.skin([circle(c, 0.055, -half - 0.05), circle(c, 0.046, -half - 0.08), circle(c, 0.026, -half - 0.1), [lay(c, -half - 0.105)]], steel, under);
  }
  return [faces.done(), edges.done(), metal.done()];
}

export function buildCrossing(id: CrossingId, tiles: readonly Tile[], colors: number, wrong = (t: Tile): Tile => t): BuiltPart[] {
  if (id === 'algol') return [...tiles.map((t) => solid(wrong(t), SHEET - 0.006, t.kind === 'hub' ? 0 : GAP[id], { hole: t.kind === 'k0', lip: true })), ...acrylic(colors)];
  return [...tiles.map((t) => solid(wrong(t), THICK[id] / 2 - SUNK, GAP[id])), frame(id, colors)];
}
