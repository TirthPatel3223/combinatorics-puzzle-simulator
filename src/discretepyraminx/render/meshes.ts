import * as THREE from 'three';
import type { Plane } from '../../puzzle/planes';
import { polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { colourBall } from '../../render/colourBall';
import { flatFace } from '../../render/through';
import { BALL_R, CELL_GAP, COLORS, LOOK, WING_DEPTH } from '../config';
import {
  CELL_HOME,
  bladePlanes,
  FACE_COLOR,
  FACE_NORMAL,
  HALVES,
  type Slot,
  TIPS,
  TIP_POS,
  cellMatrix,
  halfMatrix,
  wingMatrix,
  WINGS,
  capOutline,
  halfShape,
  octantSigns,
  wingOutline,
} from '../geometry';

/** Layer of the picking meshes' raycasts is the default one; highlights use emissive colour. */
export interface PieceVisual {
  readonly kind: 'half' | 'wing' | 'cell';
  readonly id: number;
  readonly group: THREE.Group;
  /** The meshes (one for a blade, a wing or a core cell). */
  readonly meshes: readonly THREE.Mesh[];
  readonly materials: readonly THREE.MeshPhysicalMaterial[];
  /** Parts marked by the piece picker (they keep the mark colour over any highlight). */
  readonly marked: Set<number>;
}

const darken = (c: THREE.Color, f: number) => c.clone().multiplyScalar(f);

interface Builder {
  positions: number[];
  normals: number[];
  colors: number[];
}

function pushTri(b: Builder, p: Vec3[], n: Vec3[], c: THREE.Color[]): void {
  for (let i = 0; i < 3; i++) {
    b.positions.push(p[i][0], p[i][1], p[i][2]);
    b.normals.push(n[i][0], n[i][1], n[i][2]);
    b.colors.push(c[i].r, c[i].g, c[i].b);
  }
}

/** Number of steps of the quarter-circle that rounds the top rim of a smooth prism. */
const RIM_STEPS = 4;

/**
 * A smooth prism: the closed convex outline `outline` (counter-clockwise seen from outside, in a plane with outward
 * unit normal `n`) pushed `depth` along -n. The top rim is rounded with a quarter circle of radius `rim` and the
 * bottom one with radius `rimBottom`, with analytic normals, so the surface shades smoothly all the way round.
 * The colour runs from `top` over the rim to `wall`, down the wall to `wallLow`, and `under` on the underside.
 */
function addSmoothPrism(
  b: Builder,
  outline: Vec3[],
  n: Vec3,
  depth: number,
  rim: number,
  top: THREE.Color,
  wall: THREE.Color,
  wallLow: THREE.Color = wall,
  under: THREE.Color = wallLow,
  rimBottom = rim * 0.6,
): void {
  const N = outline.length;
  // outward in-plane direction at each outline point
  const out: Vec3[] = outline.map((_, i) => {
    const t = sub(outline[(i + 1) % N], outline[(i + N - 1) % N]);
    return normalize(cross(t, n));
  });
  type R = { p: Vec3; n: Vec3; c: THREE.Color };
  const ring = (inward: number, down: number, nrm: (i: number) => Vec3, c: THREE.Color): R[] =>
    outline.map((P, i) => ({ p: sub(sub(P, scale(out[i], inward)), scale(n, down)) as Vec3, n: nrm(i), c }));
  const rings: R[][] = [];
  for (let k = 0; k <= RIM_STEPS; k++) {
    const phi = (Math.PI / 2) * (k / RIM_STEPS);
    const cs = Math.cos(phi);
    const sn = Math.sin(phi);
    rings.push(ring(rim * (1 - sn), rim * (1 - cs), (i) => normalize(add(scale(n, cs), scale(out[i], sn))), top.clone().lerp(wall, sn)));
  }
  // the wall, then the bottom rim rounding under
  const low = depth - rimBottom;
  rings.push(ring(0, low, (i) => out[i], wallLow));
  for (let k = 1; k <= RIM_STEPS; k++) {
    const phi = (Math.PI / 2) * (k / RIM_STEPS);
    const cs = Math.cos(phi);
    const sn = Math.sin(phi);
    rings.push(
      ring(rimBottom * (1 - cs), low + rimBottom * sn, (i) => normalize(add(scale(out[i], cs), scale(n, -sn))), wallLow.clone().lerp(under, sn)),
    );
  }
  // top face: fan round the centroid of the first ring
  const fan = (r: R[], nn: Vec3, c: THREE.Color, flip: boolean) => {
    const centre = scale(r.reduce((acc, x) => add(acc, x.p), [0, 0, 0] as Vec3), 1 / N);
    for (let i = 0; i < N; i++) {
      const a = r[i];
      const d = r[(i + 1) % N];
      if (flip) pushTri(b, [centre, d.p, a.p], [nn, d.n, a.n], [c, d.c, a.c]);
      else pushTri(b, [centre, a.p, d.p], [nn, a.n, d.n], [c, a.c, d.c]);
    }
  };
  fan(rings[0], n, top, false);
  for (let k = 0; k + 1 < rings.length; k++) {
    const hi = rings[k];
    const lo = rings[k + 1];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      pushTri(b, [hi[i].p, lo[i].p, lo[j].p], [hi[i].n, lo[i].n, lo[j].n], [hi[i].c, lo[i].c, lo[j].c]);
      pushTri(b, [hi[i].p, lo[j].p, hi[j].p], [hi[i].n, lo[j].n, hi[j].n], [hi[i].c, lo[j].c, hi[j].c]);
    }
  }
  fan(rings[rings.length - 1], scale(n, -1) as Vec3, under, true);
}

/** Split a convex polygon by the plane n . p = d: the part on the positive side and the part on the negative side. */
function splitPolygon(vs: readonly Vec3[], n: Vec3, d: number): [Vec3[], Vec3[]] {
  const pos: Vec3[] = [];
  const neg: Vec3[] = [];
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i];
    const c = vs[(i + 1) % vs.length];
    const da = dot(n, a) - d;
    const dc = dot(n, c) - d;
    if (da >= 0) pos.push(a);
    if (da <= 0) neg.push(a);
    if ((da > 0 && dc < 0) || (da < 0 && dc > 0)) {
      const t = da / (da - dc);
      const x = add(a, scale(sub(c, a), t)) as Vec3;
      pos.push(x);
      neg.push(x);
    }
  }
  return [pos, neg];
}

function fanPolygon(b: Builder, vs: readonly Vec3[], n: Vec3, c: THREE.Color): void {
  for (let t = 1; t + 1 < vs.length; t++) pushTri(b, [vs[0], vs[t], vs[t + 1]], [n, n, n], [c, c, c]);
}

/** Bevel width of the blade's inner edges (the ridge along the tetrahedron edge stays sharp). */
const BLADE_BEVEL = 0.005;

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
export function halfGeometry(id: number, part: 'all' | 'blade' | 'wings' | 'wing0' | 'wing1' = 'all'): THREE.BufferGeometry {
  const s = halfShape(id);
  const g = LOOK.gapHair / 2;
  const b: Builder = { positions: [], normals: [], colors: [] };
  const colours = HALVES[id].colors.map((c) => new THREE.Color(COLORS[c]));

  // Blade: the two outer faces lie on the tetrahedron's faces; the inner ones are pushed in to leave a gap.
  const planes = bladePlanes(id, g);
  const blade0 = polyhedronFromPlanes(planes);
  if (!blade0) throw new Error('blade collapsed');
  const addBlade = part === 'all' || part === 'blade';
  const addWings = part !== 'blade';
  if (addBlade) {
    // Every inner edge gets a narrow bevel (it catches the light like a moulded edge); the ridge along the
    // tetrahedron edge (planes 0 and 1) stays crisp, as in the photos.
    const bevels: Plane[] = [];
    for (let i = 0; i < blade0.faces.length; i++)
      for (let j = i + 1; j < blade0.faces.length; j++) {
        const fi = blade0.faces[i];
        const fj = blade0.faces[j];
        if (fi.planeIndex < 2 && fj.planeIndex < 2) continue;
        const shared = fi.verts.filter((v) => fj.verts.includes(v));
        if (shared.length < 2) continue;
        const n = normalize(add(fi.plane.n, fj.plane.n));
        bevels.push({ n, d: dot(n, blade0.vertices[shared[0]]) - BLADE_BEVEL });
      }
    const blade = polyhedronFromPlanes([...planes, ...bevels]) ?? blade0;
    // The piece is moulded in its two colours, meeting on the blade's middle plane (through the edge and the
    // puzzle's centre): every face is that solid colour on its side, inside and out.
    let mid = normalize(cross(s.blade.tip, s.blade.mid));
    if (dot(mid, s.blade.feet[0]) < 0) mid = scale(mid, -1) as Vec3;
    for (const f of blade.faces) {
      const vs = f.verts.map((k) => blade.vertices[k]);
      const outer = f.planeIndex < 2;
      const [p0, p1] = splitPolygon(vs, mid, 0);
      if (p0.length >= 3) fanPolygon(b, p0, f.plane.n, outer ? colours[0] : darken(colours[0], LOOK.inner));
      if (p1.length >= 3) fanPolygon(b, p1, f.plane.n, outer ? colours[1] : darken(colours[1], LOOK.inner));
    }
  }

  // Wings: a thin smooth prism under each face, solid colour all round.
  if (addWings) s.wings.forEach((w, i) => {
    if ((part === 'wing0' && i !== 0) || (part === 'wing1' && i !== 1)) return;
    const c = colours[i];
    addSmoothPrism(b, wingOutline(w), w.normal, WING_DEPTH, LOOK.rim, c, darken(c, LOOK.inner), darken(c, LOOK.innerLow), darken(c, LOOK.innerLow));
  });
  return toGeometry(b);
}

/**
 * A core cell in its home octant: an octant of the ball of radius BALL_R (a cube-sphere patch with three flat
 * seam faces), pushed out along its diagonal by CELL_GAP. The four cells that face the tetrahedron's faces carry a
 * short post up to a coloured, flush cap.
 */
export function cellGeometry(cell: number): THREE.BufferGeometry {
  const homeOctant = CELL_HOME.findIndex((c) => c === cell);
  const sg = octantSigns(homeOctant);
  /** Coloured all through like the other pieces: a spot has the colour of the face it is nearest to. */
  const inside = (p: Vec3) => new THREE.Color(COLORS[FACE_COLOR[TIPS.reduce((a, b) => (dot(FACE_NORMAL[b], p) > dot(FACE_NORMAL[a], p) ? b : a))]]);
  const b: Builder = { positions: [], normals: [], colors: [] };
  const R = BALL_R;
  const NU = 10;
  const shift = scale(sg, CELL_GAP) as Vec3;
  const tri = (p: Vec3[], n: Vec3[], want: (c: Vec3) => Vec3) => {
    const c = scale(add(add(p[0], p[1]), p[2]), 1 / 3) as Vec3;
    const g = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const flip = dot(g, want(c)) < 0;
    const pp = flip ? [p[0], p[2], p[1]] : p;
    const nn = flip ? [n[0], n[2], n[1]] : n;
    pushTri(b, pp.map((v) => add(v, shift) as Vec3), nn, Array<THREE.Color>(3).fill(darken(inside(c), LOOK.inner)));
  };
  const sign = (v: Vec3): Vec3 => [v[0] * sg[0], v[1] * sg[1], v[2] * sg[2]];
  // spherical patches: the three cube faces u = 1 of the positive octant, mapped onto the sphere
  for (let axis = 0; axis < 3; axis++) {
    const at = (i: number, j: number): Vec3 => {
      const q: [number, number, number] = [0, 0, 0];
      q[axis] = 1;
      q[(axis + 1) % 3] = i / NU;
      q[(axis + 2) % 3] = j / NU;
      return sign(scale(normalize(q), R) as Vec3);
    };
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NU; j++) {
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        const nrm = q.map((v) => normalize(v));
        tri([q[0], q[1], q[2]], [nrm[0], nrm[1], nrm[2]], (c) => c);
        tri([q[0], q[2], q[3]], [nrm[0], nrm[2], nrm[3]], (c) => c);
      }
    // flat seam face in the plane coordinate `axis` = 0: a quarter disc facing the neighbouring cell
    const tw: [number, number, number] = [0, 0, 0];
    tw[axis] = -sg[axis];
    const toward: Vec3 = tw;
    const rim = Array.from({ length: 2 * NU + 1 }, (_, k): Vec3 => {
      const th = (Math.PI / 2) * (k / (2 * NU));
      const q: [number, number, number] = [0, 0, 0];
      q[(axis + 1) % 3] = R * Math.cos(th);
      q[(axis + 2) % 3] = R * Math.sin(th);
      return sign(q);
    });
    for (let k = 0; k < 2 * NU; k++) tri([[0, 0, 0], rim[k], rim[k + 1]], [toward, toward, toward], () => toward);
  }
  // post and cap: a cap as thick as a wing, on a post of the same colour rooted in the ball
  if (cell < 4) {
    const tipName = TIPS[cell];
    const outline = capOutline(tipName);
    const n = FACE_NORMAL[tipName];
    const colour = new THREE.Color(COLORS[FACE_COLOR[tipName]]);
    addSmoothPrism(b, outline, n, WING_DEPTH, LOOK.rim * 0.6, colour, darken(colour, LOOK.inner), darken(colour, LOOK.innerLow));
    const centre = scale(outline.reduce((acc, p) => add(acc, p), [0, 0, 0] as Vec3), 1 / outline.length);
    const postTop = outline.map((p) => sub(add(centre, scale(sub(p, centre), 0.7)), scale(n, WING_DEPTH)) as Vec3);
    const low = darken(colour, LOOK.innerLow);
    const root = 0.8 * R; // the post is rooted inside the ball
    addSmoothPrism(b, postTop, n, 1 / Math.sqrt(3) - WING_DEPTH - root, 0.004, low, low, low, low, 0.004);
  }
  return toGeometry(b);
}

const poseOf = (g: THREE.Group, m: Mat3) => {
  const mat = new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  g.quaternion.setFromRotationMatrix(mat);
  g.updateMatrix();
};

export const setHalfPose = (v: PieceVisual, slot: Slot) => poseOf(v.group, halfMatrix(v.id, slot));
export const setWingPose = (v: PieceVisual, slot: Slot) => poseOf(v.group, wingMatrix(v.id, slot));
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

export function buildVisuals(): { halves: PieceVisual[]; wings: PieceVisual[]; cells: PieceVisual[]; core: THREE.Object3D } {
  const make = (kind: 'half' | 'wing' | 'cell', id: number, geos: THREE.BufferGeometry[]): PieceVisual => {
    const group = new THREE.Group();
    const materials = geos.map(() => material());
    const meshes = geos.map((geo, part) => {
      const mesh = new THREE.Mesh(geo, materials[part]);
      mesh.userData = { kind, id, part };
      group.add(mesh);
      return mesh;
    });
    return { kind, id, group, meshes, materials, marked: new Set() };
  };
  // Blades and wings are separate pieces: a core turn can take a wing away from its blade.
  const halves = HALVES.map((h) => make('half', h.id, [halfGeometry(h.id, 'blade')]));
  const wings = WINGS.map((w) => make('wing', w.id, [halfGeometry(w.half, w.index === 0 ? 'wing0' : 'wing1')]));
  const cells = Array.from({ length: 8 }, (_, id) => make('cell', id, [cellGeometry(id)]));
  const core = new THREE.Group();
  // A filler inside the cells, so that the seams between them never show the background.
  core.add(colourBall(BALL_R * 0.8, TIPS.map((t) => ({ ...flatFace(FACE_NORMAL[t], 0, 0), color: COLORS[FACE_COLOR[t]] }))));
  return { halves, wings, cells, core };
}

export type Highlight = 'none' | 'moving' | 'blocker';

export function setHighlight(v: PieceVisual, h: Highlight): void {
  v.materials.forEach((m, part) => {
    if (v.marked.has(part)) {
      m.emissive.set('#ff2fb0');
      m.emissiveIntensity = 0.75;
      return;
    }
    m.emissive.set(h === 'blocker' ? '#c0392b' : h === 'moving' ? '#3a6bff' : '#000000');
    m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.55 : 0.28;
  });
}

/** Mark or unmark one part of a piece for the piece picker. */
export function setMarked(v: PieceVisual, part: number, on: boolean): void {
  if (on) v.marked.add(part);
  else v.marked.delete(part);
  setHighlight(v, 'none');
}

export { FACE_NORMAL, TIP_POS };
