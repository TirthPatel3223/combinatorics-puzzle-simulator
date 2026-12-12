import * as THREE from 'three';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Plane, halfSpace } from '../../puzzle/planes';
import { type Mat3, type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { CELL, COLORS, CORE_R, LOOK, WING_DEPTH } from '../config';
import {
  CELL_HOME,
  FACE_COLOR,
  FACE_NORMAL,
  HALVES,
  type Slot,
  TIPS,
  TIP_POS,
  cellMatrix,
  halfMatrix,
  halfShape,
  wingPolygon,
  octantSigns,
} from '../geometry';

/** Layer of the picking meshes' raycasts is the default one; highlights use emissive colour. */
export interface PieceVisual {
  readonly kind: 'half' | 'cell';
  readonly id: number;
  readonly group: THREE.Group;
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshPhysicalMaterial;
}

const darken = (c: THREE.Color, f: number) => c.clone().multiplyScalar(f);

/** Plane through three points whose outward side faces away from `inside`. */
function planeThrough(a: Vec3, b: Vec3, c: Vec3, inside: Vec3): Plane {
  let n = normalize(cross(sub(b, a), sub(c, a)));
  if (dot(n, sub(inside, a)) > 0) n = scale(n, -1);
  return { n, d: dot(n, a) };
}

const inset = (p: Plane, by: number): Plane => ({ n: p.n, d: p.d - by });

interface Builder {
  positions: number[];
  normals: number[];
  colors: number[];
}

function addSolid(b: Builder, poly: ConvexPolyhedron, colorOf: (n: Vec3) => THREE.Color): void {
  for (const f of poly.faces) {
    const col = colorOf(f.plane.n);
    const vs = f.verts.map((i) => poly.vertices[i]);
    for (let t = 1; t + 1 < vs.length; t++) {
      for (const v of [vs[0], vs[t], vs[t + 1]]) {
        b.positions.push(v[0], v[1], v[2]);
        b.normals.push(f.plane.n[0], f.plane.n[1], f.plane.n[2]);
        b.colors.push(col.r, col.g, col.b);
      }
    }
  }
}

function toGeometry(b: Builder): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.colors, 3));
  g.computeBoundingSphere();
  return g;
}

/**
 * One half edge in the solved pose: the blade (a tetrahedron under the ridge of the edge) and a wing under
 * each of the two faces next to the edge. Inner faces of the blade take the darkened colour of its first face.
 */
export function halfGeometry(id: number): THREE.BufferGeometry {
  const s = halfShape(id);
  const g = LOOK.gapHair / 2;
  const b: Builder = { positions: [], normals: [], colors: [] };
  const colours = HALVES[id].colors.map((c) => new THREE.Color(COLORS[c]));
  const { tip, mid, feet } = s.blade;

  // Blade: the two outer faces lie on the tetrahedron's faces; the inner two are pushed in to leave a gap.
  const planes = [
    planeThrough(tip, mid, feet[0], feet[1]),
    planeThrough(tip, mid, feet[1], feet[0]),
    inset(planeThrough(tip, feet[0], feet[1], mid), g),
    inset(planeThrough(mid, feet[0], feet[1], tip), g),
  ];
  const blade = polyhedronFromPlanes(planes);
  if (!blade) throw new Error('blade collapsed');
  addSolid(b, blade, (n) => {
    for (let i = 0; i < 2; i++) if (dot(n, planes[i].n) > 0.999) return colours[i];
    return darken(colours[0], LOOK.wall);
  });

  // Wings: a thin prism under each face, bounded by the sector's sides.
  s.wings.forEach((w, i) => {
    const n = w.normal;
    const poly2 = wingPolygon(w, LOOK.gapHair, LOOK.gapChannel);
    const centroid = scale(poly2.reduce((acc, p) => add(acc, p), [0, 0, 0] as Vec3), 1 / poly2.length);
    const d0 = dot(n, poly2[0]);
    const planes: Plane[] = [
      { n, d: d0 },
      { n: scale(n, -1), d: -(d0 - WING_DEPTH) },
    ];
    for (let k = 0; k < poly2.length; k++) {
      const p = poly2[k];
      const q = poly2[(k + 1) % poly2.length];
      planes.push(planeThrough(p, q, add(p, n), centroid));
    }
    const wing = polyhedronFromPlanes(planes);
    if (!wing) throw new Error('wing collapsed');
    addSolid(b, wing, (fn) => (dot(fn, n) > 0.999 ? colours[i] : darken(colours[i], LOOK.wall)));
  });
  return toGeometry(b);
}

/** A core cell in its home octant: a corner of the 2x2x2 ball, its outer corner cut flush with a tetrahedron face. */
export function cellGeometry(cell: number): THREE.BufferGeometry {
  const homeOctant = CELL_HOME.findIndex((c) => c === cell);
  const s = octantSigns(homeOctant);
  const planes: Plane[] = [];
  for (let i = 0; i < 3; i++) {
    const e: [number, number, number] = [0, 0, 0];
    e[i] = s[i];
    planes.push(halfSpace(scale(e, -1) as Vec3, -CELL.gap)); // s_i x_i >= gap
    planes.push(halfSpace(e as Vec3, CELL.size)); // s_i x_i <= size
  }
  // The cap lies in the face plane: x.(s) <= 1 (face distance sqrt(3)/3 from the centre).
  const cap = halfSpace(s, 1);
  planes.push(cap);
  const poly = polyhedronFromPlanes(planes);
  if (!poly) throw new Error('cell collapsed');
  const colour = cell < 4 ? new THREE.Color(COLORS[FACE_COLOR[TIPS[cell]]]) : new THREE.Color(LOOK.bodyColor);
  const dark = new THREE.Color(LOOK.bodyColor);
  const b: Builder = { positions: [], normals: [], colors: [] };
  addSolid(b, poly, (n) => (dot(n, cap.n) > 0.999 ? colour : dark));
  return toGeometry(b);
}

const poseOf = (g: THREE.Group, m: Mat3) => {
  const mat = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  g.quaternion.setFromRotationMatrix(mat);
  g.updateMatrix();
};

export const setHalfPose = (v: PieceVisual, slot: Slot) => poseOf(v.group, halfMatrix(v.id, slot));
export const setCellPose = (v: PieceVisual, octant: number) =>
  poseOf(v.group, cellMatrix(CELL_HOME.findIndex((c) => c === v.id), octant));

function material(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    specularIntensity: 0.4,
    side: THREE.FrontSide,
  });
}

/** The dark inside of the pyramid, seen through the gaps between pieces: a small tetrahedron round the core. */
export function shadowGeometry(): THREE.BufferGeometry {
  const planes = TIPS.map((t) => halfSpace(scale(TIP_POS[t], -1), LOOK.shadowFace * Math.sqrt(3)));
  const poly = polyhedronFromPlanes(planes);
  if (!poly) throw new Error('shadow collapsed');
  const b: Builder = { positions: [], normals: [], colors: [] };
  const c = new THREE.Color(LOOK.coreColor);
  addSolid(b, poly, () => c);
  return toGeometry(b);
}

export function buildVisuals(): { halves: PieceVisual[]; cells: PieceVisual[]; core: THREE.Object3D } {
  const make = (kind: 'half' | 'cell', id: number, geo: THREE.BufferGeometry): PieceVisual => {
    const mat = material();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { kind, id };
    const group = new THREE.Group();
    group.add(mesh);
    return { kind, id, group, mesh, material: mat };
  };
  const halves = HALVES.map((h) => make('half', h.id, halfGeometry(h.id)));
  const cells = Array.from({ length: 8 }, (_, id) => make('cell', id, cellGeometry(id)));
  const coreMat = new THREE.MeshStandardMaterial({ color: LOOK.coreColor, roughness: 0.6 });
  const core = new THREE.Group();
  core.add(new THREE.Mesh(new THREE.SphereGeometry(CORE_R, 48, 32), coreMat));
  core.add(new THREE.Mesh(shadowGeometry(), coreMat));
  return { halves, cells, core };
}

export type Highlight = 'none' | 'moving' | 'blocker';

export function setHighlight(v: PieceVisual, h: Highlight): void {
  const m = v.material;
  m.emissive.set(h === 'blocker' ? '#c0392b' : h === 'moving' ? '#3a6bff' : '#000000');
  m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.55 : 0.28;
}

export { FACE_NORMAL, TIP_POS };
