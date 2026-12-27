import { type Vec3, add, dot, normalize, scale, sub } from '../../puzzle/vec';
import type { BodyData } from '../../render/fillet';
import type { DirLoop } from './ballSketch';
import { Builder, capTriangles, insets, outwards } from './ballSolid';

/**
 * Radial prisms with the surface of a polyhedron on top: everything inside an outline of directions, from a floor
 * sphere up to a shell of flat or domed faces whose creases are softly rounded. As in `ballSolid.ts` and
 * `morphixSolid.ts` no boolean touches a visible surface, so all normals are exact.
 */

/**
 * A dome over a face: at the distance s along `along` and w across it from the middle of the face the surface lies
 * (k s² + kw w²) / 2 - q s⁴ below the plane. Without `along` it is round: s is the distance from the middle.
 */
export interface Dome {
  readonly k: number;
  readonly q: number;
  readonly kw?: number;
  readonly along?: Vec3;
}

/** A face of the shell: the plane n·p = d, or a dome that touches the plane in its middle. */
export interface ShellFace {
  readonly n: Vec3;
  readonly d: number;
  readonly dome?: Dome;
}

export interface Shell {
  readonly faces: readonly ShellFace[];
  /** Sharpness of the creases: the exponent of the blend (the crease lies about 0.7 / sharp of the radius lower). */
  readonly sharp: number;
}

/** Distance from the centre to one face along the unit direction `u`; Infinity where the ray misses it. */
export function faceReach({ n, d, dome }: ShellFace, u: Vec3): number {
  const c = dot(n, u);
  if (!dome) return c > 1e-6 ? d / c : Infinity;
  if (c <= 0.02) return Infinity;
  const all = Math.max(1 - c * c, 0);
  const s2 = dome.along ? dot(dome.along, u) ** 2 : all;
  const a = Math.max((dome.k * s2 + (dome.kw ?? 0) * Math.max(all - s2, 0)) / 2, 1e-9);
  const b = dome.q * s2 * s2;
  // c t + a t² - b t⁴ = d
  let t = (-c + Math.sqrt(c * c + 4 * a * d)) / (2 * a);
  for (let i = 0; i < 8; i++) {
    const step = (c * t - d + a * t * t - b * t ** 4) / Math.max(c + 2 * a * t - 4 * b * t ** 3, 0.15);
    t -= Math.min(Math.max(step, -0.3), 0.3);
  }
  return t;
}

/** Outward normal of a face at its point `p`. */
function faceNormal({ n, dome }: ShellFace, p: Vec3): Vec3 {
  if (!dome) return n;
  const side = sub(p, scale(n, dot(p, n)));
  const s = dome.along ? scale(dome.along, dot(side, dome.along)) : side;
  const w = sub(side, s);
  return normalize(add(n, add(scale(s, dome.k - 4 * dome.q * dot(s, s)), scale(w, dome.kw ?? 0))));
}

/** Distance from the centre to the sharp-edged shell, and the face that is met. */
export function shellHit(shell: Shell, u: Vec3): { r: number; face: number } {
  let r = Infinity;
  let face = -1;
  shell.faces.forEach((f, i) => {
    const q = faceReach(f, u);
    if (q < r) [r, face] = [q, i];
  });
  return { r, face };
}

/** Distance to the shell with its rounded creases, and its unit normal there. */
export function shellPoint(shell: Shell, u: Vec3): { r: number; n: Vec3 } {
  const { faces, sharp } = shell;
  const { r: r0 } = shellHit(shell, u);
  let sum = 0;
  let n: Vec3 = [0, 0, 0];
  for (const f of faces) {
    const reach = faceReach(f, u);
    const w = (r0 / reach) ** sharp;
    if (w < 1e-9) continue;
    sum += w;
    const at = scale(u, reach);
    const m = faceNormal(f, at);
    // The gauge of a face has the gradient m / (m·p) at its surface point p.
    n = add(n, scale(m, (w * reach) / dot(m, at)));
  }
  return { r: r0 * sum ** (-1 / sharp), n: normalize(n) };
}

export interface ShellPrismSpec {
  /** Radius of the floor sphere, or how far (as a share of the radius) the floor lies below the shell (stickers). */
  readonly floor?: number;
  readonly depth?: number;
  /** How much larger the shell is on top, as a share of the radius: an even thickness on every flat face. */
  readonly lift: number;
  /** Radius of the rolled top edge. */
  readonly round: number;
  /** Facets across the rolled edge. */
  readonly steps: number;
}

export interface ShellPrism {
  readonly mesh: BodyData;
  /** How many of the first indices are walls and floor. */
  readonly wallIndices: number;
}

/** Lines beside every crease along which the mesh is cut, so that the rounding of the crease is even. */
const LEVELS = [-3.2, -1.1, 0, 1.1, 3.2];

interface Cut {
  readonly i: number;
  readonly j: number;
  readonly t: number;
}

/** Signed position of `u` relative to a cut line, and whether the line is a real crease there. */
function level(shell: Shell, { i, j, t }: Cut, u: Vec3): number {
  const a = 1 / faceReach(shell.faces[i], u);
  const b = 1 / faceReach(shell.faces[j], u);
  return (a - b) / (Math.abs(a) + Math.abs(b) + 1e-9) - t;
}

function onCrease(shell: Shell, { i, j }: Cut, u: Vec3): boolean {
  const { r } = shellHit(shell, u);
  const slack = 1 - 8 / shell.sharp;
  return r / faceReach(shell.faces[i], u) > slack && r / faceReach(shell.faces[j], u) > slack;
}

function crossing(shell: Shell, cut: Cut, a: Vec3, b: Vec3): Vec3 | null {
  let [p, q] = [a, b];
  let fp = level(shell, cut, p);
  const fq = level(shell, cut, q);
  if (fp * fq >= 0) return null;
  for (let k = 0; k < 40; k++) {
    const m = normalize(add(p, q));
    const fm = level(shell, cut, m);
    if (fm * fp > 0) [p, fp] = [m, fm];
    else q = m;
  }
  const m = normalize(add(p, q));
  return onCrease(shell, cut, m) ? m : null;
}

/** The cut lines that come near a set of directions. */
function cutsNear(shell: Shell, dirs: readonly Vec3[]): Cut[] {
  const seen = new Set<number>();
  for (const u of dirs) {
    const { r } = shellHit(shell, u);
    shell.faces.forEach((f, i) => {
      if (r / faceReach(f, u) > 1 - 12 / shell.sharp) seen.add(i);
    });
  }
  const list = [...seen].sort((a, b) => a - b);
  return list.flatMap((i, k) => list.slice(k + 1).flatMap((j) => LEVELS.map((t): Cut => ({ i, j, t: t / shell.sharp }))));
}

const near = (a: Vec3, b: Vec3, e = 8e-4): boolean => Math.hypot(...sub(a, b)) < e;

/** The outline with an extra point wherever it crosses a cut line. */
function cutLoop(shell: Shell, loop: DirLoop, cuts: readonly Cut[]): DirLoop {
  const dirs: Vec3[] = [];
  const convexRadius: number[] = [];
  const n = loop.dirs.length;
  loop.dirs.forEach((a, k) => {
    const b = loop.dirs[(k + 1) % n];
    dirs.push(a);
    convexRadius.push(loop.convexRadius[k]);
    const at = cuts.map((c) => crossing(shell, c, a, b)).filter((p): p is Vec3 => p !== null);
    at.sort((p, q) => Math.hypot(...sub(p, a)) - Math.hypot(...sub(q, a)));
    for (const p of at) {
      if (near(p, dirs[dirs.length - 1]) || near(p, b)) continue;
      dirs.push(p);
      convexRadius.push(Math.min(loop.convexRadius[k], loop.convexRadius[(k + 1) % n]));
    }
  });
  return { dirs, convexRadius };
}

/** Split triangles along the cut lines. Rim edges (between neighbours of the ring) are never touched. */
function cutTriangles(shell: Shell, ring: number, pts: Vec3[], tris: number[][], cuts: readonly Cut[]): number[][] {
  const rim = (a: number, b: number): boolean => a < ring && b < ring && [1, ring - 1].includes(Math.abs(a - b));
  let list = tris;
  for (const cut of cuts) {
    const made = new Map<number, number>();
    const h = new Map<number, number>();
    const side = (a: number): number => {
      let v = h.get(a);
      if (v === undefined) h.set(a, (v = level(shell, cut, pts[a])));
      return v;
    };
    const mid = (a: number, b: number): number => {
      if (rim(a, b) || side(a) * side(b) >= 0) return -1;
      const key = Math.min(a, b) * 1e6 + Math.max(a, b);
      let m = made.get(key);
      if (m === undefined) {
        const p = crossing(shell, cut, pts[Math.min(a, b)], pts[Math.max(a, b)]);
        m = !p || near(p, pts[a], 2e-3) || near(p, pts[b], 2e-3) ? -1 : pts.push(p) - 1;
        made.set(key, m);
      }
      return m;
    };
    const next: number[][] = [];
    for (const [a, b, c] of list) {
      const m = [mid(a, b), mid(b, c), mid(c, a)];
      const k = m.filter((x) => x >= 0).length;
      if (k === 0) next.push([a, b, c]);
      else {
        // Turn the triangle so that its first edge is split and, with two splits, its last one is not.
        const v = [a, b, c];
        const s = [0, 1, 2].find((q) => m[q] >= 0 && (k === 1 || m[(q + 2) % 3] < 0)) ?? 0;
        const [p, q, r] = [v[s], v[(s + 1) % 3], v[(s + 2) % 3]];
        const [pq, qr, rp] = [m[s], m[(s + 1) % 3], m[(s + 2) % 3]];
        if (k === 1) next.push([p, pq, r], [pq, q, r]);
        else if (k === 2) next.push([p, pq, r], [pq, qr, r], [pq, q, qr]);
        else next.push([p, pq, rp], [pq, q, qr], [rp, qr, r], [pq, qr, rp]);
      }
    }
    list = next;
  }
  return list;
}

export function shellPrism(outline: DirLoop, shell: Shell, spec: ShellPrismSpec): ShellPrism {
  const { lift, round, steps } = spec;
  const cuts = cutsNear(shell, outline.dirs);
  const loop = cutLoop(shell, outline, cuts);
  const { dirs } = loop;
  const b = new Builder();
  const out = outwards(dirs);
  const top = (d: Vec3): number => shellPoint(shell, d).r * (1 + lift);
  const low = (d: Vec3): number => spec.floor ?? shellPoint(shell, d).r * (1 - (spec.depth ?? 0));
  const inset = insets(loop, Math.min(...dirs.map(top)), round);

  const foot = dirs.map((d, i) => b.vertex(scale(d, low(d)), out[i]));
  const shoulder = dirs.map((d, i) => b.vertex(scale(d, top(d) - round), out[i]));
  b.strip(foot, shoulder);
  const floor = capTriangles(dirs, 0.16);
  const under = [...dirs, ...floor.extra].map((d) => b.vertex(scale(d, low(d)), scale(d, -1)));
  for (const [p, q, s] of floor.tris) b.idx.push(under[p], under[s], under[q]);
  const wallIndices = b.idx.length;

  let prev = shoulder;
  let ring: Vec3[] = [...dirs];
  for (let j = 1; j <= steps; j++) {
    const a = (j / steps) * (Math.PI / 2);
    const [side, up] = j === steps ? [0, 1] : [Math.cos(a), Math.sin(a)];
    const ids: number[] = [];
    ring = dirs.map((d, i) => {
      const w = inset[i];
      const l = Math.hypot(w * side, round * up);
      const dir = normalize(sub(d, scale(out[i], (w - (w * w * side) / l) / top(d))));
      const r = top(dir) - round + (round * round * up) / l;
      ids.push(b.vertex(scale(dir, r), normalize(add(scale(out[i], side), scale(shellPoint(shell, dir).n, up)))));
      return dir;
    });
    b.strip(prev, ids);
    prev = ids;
  }
  const cap = capTriangles(ring, 0.12);
  const pts = [...ring, ...cap.extra];
  const tris = cutTriangles(shell, ring.length, pts, cap.tris, cuts);
  const ids = [...prev, ...pts.slice(ring.length).map((d) => b.vertex(scale(d, top(d)), shellPoint(shell, d).n))];
  for (const [p, q, s] of tris) b.idx.push(ids[p], ids[q], ids[s]);
  return { mesh: b.data(), wallIndices };
}
