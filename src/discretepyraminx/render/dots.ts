import * as THREE from 'three';
import { polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { bladeHullPoints, postHullPoints, wingHullPoints } from '../collide';
import { BALL_R, CELL_GAP, LOOK, MM, PATTERN } from '../config';
import {
  CELL_HOME,
  EDGE_NAMES,
  EDGE_OF_FACE,
  HALVES,
  TIPS,
  TIP_POS,
  WING_POLY,
  WINGS,
  wingMatrix,
  bladePlanes,
  cellMatrix,
  dirVec,
  faceCentre,
  halfMatrix,
  halfShape,
  octantSigns,
} from '../geometry';
import type { DiscreteState } from '../state';

/**
 * The plane finder: a dot at every point where pieces meet (blade corners, wing corners, cap corners), each of
 * which can be selected. Through three or more selected dots a plane is fitted (least squares), and every piece is
 * sorted by which side of it it lies on, or whether the plane cuts it.
 */

/** Points of different pieces closer than this merge into one junction dot. */
const MERGE = 0.075;
const DOT_R = 0.03;

export type Side = 'beyond' | 'below' | 'cut';

export interface PlaneFit {
  /** Unit normal and offset: the plane is n . p = d (model units). */
  readonly n: Vec3;
  readonly d: number;
  /** Largest distance of a selected dot from the plane, in mm. */
  readonly errMm: number;
  /** The nearest standard plane of the puzzle and the angle to it (degrees), offset difference in mm. */
  readonly nearest: { readonly name: string; readonly angle: number; readonly offsetMm: number };
  /** Every blade's side (by half id), every wing's side (by wing id) and every core cell's side (by cell id). */
  readonly halves: readonly Side[];
  readonly wings: readonly Side[];
  readonly wingCutMm: readonly number[];
  readonly cells: readonly Side[];
  /** How deep the plane runs into each cut half edge, in mm (the smaller of its two sides). */
  readonly cutDepthMm: readonly number[];

}

/** The puzzle's standard planes: name, unit normal, offset. */
const STANDARD: readonly { name: string; n: Vec3; d: number }[] = (() => {
  const out: { name: string; n: Vec3; d: number }[] = [];
  const axes = ['x (core plane of *UF/*RL)', 'y (core plane of *UR/*FL)', 'z (core plane of *UL/*FR)'];
  for (let a = 0; a < 3; a++) {
    const n: Vec3 = [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0];
    out.push({ name: axes[a], n, d: 0 });
  }
  for (const t of TIPS) {
    const n = normalize(scale(TIP_POS[t], -1));
    out.push({ name: `face opposite ${t} (its own plane)`, n, d: 1 / Math.sqrt(3) });
    out.push({ name: `parallel to the face opposite ${t}, through the centre`, n, d: 0 });
    out.push({ name: `parallel to the face opposite ${t}, through the 3 edge midpoints round tip ${t}`, n, d: -1 / Math.sqrt(3) });
  }
  return out;
})();

export class JunctionDots {
  readonly group = new THREE.Group();
  private readonly planeGroup = new THREE.Group();
  private points: Vec3[] = [];
  private meshes: THREE.Mesh[] = [];
  private selected = new Set<number>();
  private readonly geo = new THREE.SphereGeometry(DOT_R, 14, 10);
  private readonly matOff = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private readonly matHover = new THREE.MeshBasicMaterial({ color: '#7fd4ff' });
  private readonly matOn = new THREE.MeshBasicMaterial({ color: '#ff2fb0' });
  /** A dark rim round every dot (a larger back-facing sphere), so white dots show on yellow plastic too. */
  private readonly rimMat = new THREE.MeshBasicMaterial({ color: '#111114', side: THREE.BackSide });
  private hovered = -1;

  constructor(root: THREE.Group) {
    root.add(this.group, this.planeGroup);
    this.group.visible = false;
    this.planeGroup.visible = false;
  }

  get visible(): boolean {
    return this.group.visible;
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    this.planeGroup.visible = on;
  }

  /** The dot meshes, for raycasting; userData.dot is the dot index. */
  get targets(): readonly THREE.Object3D[] {
    return this.group.visible ? this.meshes : [];
  }

  /** Selected dots, in model coordinates. */
  get selection(): Vec3[] {
    return [...this.selected].sort((a, b) => a - b).map((i) => this.points[i]);
  }

  /** Every dot, in model coordinates (index = dot number). */
  get all(): readonly Vec3[] {
    return this.points;
  }

  get count(): number {
    return this.points.length;
  }

  /** Rebuild the dots for the pose `st` (clears the selection). */
  rebuild(st: DiscreteState): void {
    for (const m of this.meshes) this.group.remove(m);
    this.selected.clear();
    this.hovered = -1;
    this.points = junctions(st);
    this.meshes = this.points.map((p, i) => {
      const m = new THREE.Mesh(this.geo, this.matOff);
      m.position.set(p[0], p[1], p[2]);
      m.userData = { dot: i };
      m.renderOrder = 2;
      const rim = new THREE.Mesh(this.geo, this.rimMat);
      rim.scale.setScalar(1.4);
      rim.raycast = () => {};
      m.add(rim);
      this.group.add(m);
      return m;
    });
    this.drawPlane(null);
  }

  setHover(i: number): void {
    this.hovered = i;
    this.meshes.forEach((m, k) => this.paint(m, k));
  }

  toggle(i: number): void {
    if (this.selected.has(i)) this.selected.delete(i);
    else this.selected.add(i);
    this.meshes.forEach((m, k) => this.paint(m, k));
  }

  clear(): void {
    this.selected.clear();
    this.meshes.forEach((m, k) => this.paint(m, k));
    this.drawPlane(null);
  }

  private paint(m: THREE.Mesh, k: number): void {
    const on = this.selected.has(k);
    m.material = on ? this.matOn : k === this.hovered ? this.matHover : this.matOff;
    m.scale.setScalar(on ? 1.6 : k === this.hovered ? 1.35 : 1);
  }

  /** Fit a plane through the selected dots and sort the pieces; null with fewer than three dots. */
  fit(st: DiscreteState): PlaneFit | null {
    const pts = this.selection;
    if (pts.length < 3) {
      this.drawPlane(null);
      return null;
    }
    const f = fitPlane(pts);
    if (!f) {
      this.drawPlane(null);
      return null;
    }
    const { n, d } = f;
    const errMm = Math.max(...pts.map((p) => Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d))) / MM;
    let nearest = { name: '', angle: 180, offsetMm: 0 };
    for (const s of STANDARD) {
      const dp = n[0] * s.n[0] + n[1] * s.n[1] + n[2] * s.n[2];
      const same = dp >= 0 ? 1 : -1;
      const angle = (Math.acos(Math.min(1, Math.abs(dp))) * 180) / Math.PI;
      const offsetMm = Math.abs(d - same * s.d) / MM;
      if (angle + offsetMm * 0.5 < nearest.angle + nearest.offsetMm * 0.5) nearest = { name: s.name, angle, offsetMm };
    }
    const tol = 0.6 * MM; // half a millimetre of slack either way
    const sideOf = (ps: Vec3[]): { side: Side; depth: number } => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const p of ps) {
        const v = n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d;
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
      if (lo >= -tol) return { side: 'beyond', depth: 0 };
      if (hi <= tol) return { side: 'below', depth: 0 };
      return { side: 'cut', depth: Math.min(-lo, hi) / MM };
    };
    const halves: Side[] = [];
    const cutDepthMm: number[] = [];
    HALVES.forEach((h) => {
      const m = halfMatrix(h.id, st.halves[h.id]);
      const r = sideOf(bladeHullPoints(h.id).map((p) => mat3Vec(m, p)));
      halves.push(r.side);
      cutDepthMm.push(r.depth);
    });
    const wings: Side[] = [];
    const wingCutMm: number[] = [];
    WINGS.forEach((w) => {
      const m = wingMatrix(w.id, st.wings[w.id]);
      const r = sideOf(wingHullPoints(w.id).map((p) => mat3Vec(m, p)));
      wings.push(r.side);
      wingCutMm.push(r.depth);
    });
    const cells: Side[] = new Array(8);
    st.cells.forEach((id, o) => {
      const m = cellMatrix(CELL_HOME.indexOf(id), o);
      const ps: Vec3[] = ballOctantPoints(CELL_HOME.indexOf(id)).map((p) => mat3Vec(m, p));
      if (id < 4) for (const part of postHullPoints(id)) for (const p of part) ps.push(mat3Vec(m, p));
      cells[id] = sideOf(ps).side;
    });
    this.drawPlane({ n, d });
    return { n, d, errMm, nearest, halves, wings, wingCutMm, cells, cutDepthMm };
  }

  private drawPlane(p: { n: Vec3; d: number } | null): void {
    this.planeGroup.clear();
    if (!p) return;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 96),
      new THREE.MeshBasicMaterial({ color: '#ff2fb0', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.17, 2.2, 96), new THREE.MeshBasicMaterial({ color: '#ff2fb0', side: THREE.DoubleSide }));
    const g = new THREE.Group();
    g.add(disc, ring);
    const n = new THREE.Vector3(...p.n);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    g.position.copy(n.multiplyScalar(p.d));
    this.planeGroup.add(g);
  }
}

/** Points on the ball octant of a cell in its home octant (for sorting the cell by side). */
function ballOctantPoints(homeOctant: number): Vec3[] {
  const sg = octantSigns(homeOctant);
  const out: Vec3[] = [];
  const N = 6;
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= N - i; j++) {
      const k = N - i - j;
      const v = normalize([i / N + 1e-9, j / N + 1e-9, k / N + 1e-9]);
      out.push(add(scale([v[0] * sg[0], v[1] * sg[1], v[2] * sg[2]], BALL_R), scale(sg, CELL_GAP)) as Vec3);
    }
  out.push(scale(sg, CELL_GAP) as Vec3);
  return out;
}

/** Least-squares plane through the points: the normal is the direction of least spread. */
function fitPlane(pts: readonly Vec3[]): { n: Vec3; d: number } | null {
  const c = scale(pts.reduce((a, p) => add(a, p), [0, 0, 0] as Vec3), 1 / pts.length);
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const p of pts) {
    const q = sub(p, c);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) m[r * 3 + k] += q[r] * q[k];
  }
  const { values, vectors } = jacobi3(m);
  const i = values.indexOf(Math.min(...values));
  let n = normalize(vectors[i]);
  if (!Number.isFinite(n[0])) return null;
  // point the normal away from the centre (or along +x, +y, +z when the plane goes through it)
  let d = n[0] * c[0] + n[1] * c[1] + n[2] * c[2];
  const flip = Math.abs(d) > 1e-6 ? d < 0 : n[0] + n[1] * 1e-3 + n[2] * 1e-6 < 0;
  if (flip) {
    n = scale(n, -1) as Vec3;
    d = -d;
  }
  return { n, d };
}

/** Eigen decomposition of a symmetric 3x3 matrix (row-major) by Jacobi rotations. */
function jacobi3(a0: number[]): { values: number[]; vectors: Vec3[] } {
  const a = [...a0];
  const v = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) off += a[p * 3 + q] ** 2;
    if (off < 1e-24) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      const apq = a[p * 3 + q];
      if (Math.abs(apq) < 1e-30) continue;
      const theta = (a[q * 3 + q] - a[p * 3 + p]) / (2 * apq);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const cs = 1 / Math.sqrt(t * t + 1);
      const sn = t * cs;
      for (let k = 0; k < 3; k++) {
        const akp = a[k * 3 + p];
        const akq = a[k * 3 + q];
        a[k * 3 + p] = cs * akp - sn * akq;
        a[k * 3 + q] = sn * akp + cs * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p * 3 + k];
        const aqk = a[q * 3 + k];
        a[p * 3 + k] = cs * apk - sn * aqk;
        a[q * 3 + k] = sn * apk + cs * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k * 3 + p];
        const vkq = v[k * 3 + q];
        v[k * 3 + p] = cs * vkp - sn * vkq;
        v[k * 3 + q] = sn * vkp + cs * vkq;
      }
    }
  }
  return {
    values: [a[0], a[4], a[8]],
    vectors: [0, 1, 2].map((k) => [v[k], v[3 + k], v[6 + k]] as Vec3),
  };
}

/** Every junction point of the pose: corners of blades, wings and caps, merged where pieces meet. */
export function junctions(st: DiscreteState): Vec3[] {
  const raw: Vec3[] = [];
  HALVES.forEach((h) => {
    const m: Mat3 = halfMatrix(h.id, st.halves[h.id]);
    const poly = polyhedronFromPlanes(bladePlanes(h.id, LOOK.gapHair / 2));
    if (poly) for (const v of poly.vertices) raw.push(mat3Vec(m, v));
  });
  WINGS.forEach((wd) => {
    const m: Mat3 = wingMatrix(wd.id, st.wings[wd.id]);
    const w = halfShape(wd.half).wings[wd.index];
    for (const [x, y] of WING_POLY) raw.push(mat3Vec(m, add(w.centre, add(scale(w.a, x * w.rf), scale(w.b, y * w.rf)))));
  });
  st.cells.forEach((id, o) => {
    if (id >= 4) return;
    const m = cellMatrix(CELL_HOME.indexOf(id), o);
    const tip = TIPS[id];
    const c = faceCentre(tip);
    const rf = length(sub(TIP_POS[TIPS.find((t) => t !== tip)!], c));
    for (const t of TIPS) if (t !== tip) raw.push(mat3Vec(m, add(c, scale(normalize(sub(TIP_POS[t], c)), PATTERN.capR * rf))));
  });
  // merge: greedy clusters, each dot at its cluster's mean
  const clusters: { sum: Vec3; n: number; first: Vec3 }[] = [];
  for (const p of raw) {
    const c = clusters.find((k) => length(sub(k.first, p)) < MERGE);
    if (c) {
      c.sum = add(c.sum, p);
      c.n++;
    } else clusters.push({ sum: p, n: 1, first: p });
  }
  return clusters.map((c) => scale(c.sum, 1 / c.n) as Vec3);
}

/** Readable name of a half edge in its current place, e.g. "UF bar, half to (0,1,-1)". */
export const halfLabel = (st: DiscreteState, id: number): string => {
  const s = st.halves[id];
  const d = dirVec(s.face, s.dir);
  return `${EDGE_NAMES[EDGE_OF_FACE[s.face]]}→(${d.join(',')})`;
};
