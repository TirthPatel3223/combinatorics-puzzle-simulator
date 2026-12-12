import * as THREE from 'three';
import { type ConvexPolyhedron, polyhedronFromPlanes } from '../../puzzle/polyhedron';
import { type Mat3, type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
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
  capOutline,
  halfShape,
  octantSigns,
  wingOutline,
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

/** Colour of a side wall or underside: near-black plastic with a trace of the piece colour. */
const wallOf = (c: THREE.Color) => new THREE.Color(LOOK.bodyColor).lerp(c, LOOK.wall);

interface Builder {
  positions: number[];
  normals: number[];
  colors: number[];
}

function addSolid(b: Builder, poly: ConvexPolyhedron, colorOf: (n: Vec3) => THREE.Color, edgeOf?: (n: Vec3) => THREE.Color | null): void {
  for (const f of poly.faces) {
    const col = colorOf(f.plane.n);
    const edge = edgeOf?.(f.plane.n) ?? null;
    const vs = f.verts.map((i) => poly.vertices[i]);
    if (edge) {
      // Shaded from the edge colour at the border to the piece colour at the centre: a dark hairline where the
      // face is seen edge-on through a gap, the solid colour when the piece swings away and shows it.
      const c = scale(vs.reduce((acc, v) => add(acc, v), [0, 0, 0] as Vec3), 1 / vs.length);
      for (let t = 0; t < vs.length; t++) pushTri(b, [vs[t], vs[(t + 1) % vs.length], c], [f.plane.n, f.plane.n, f.plane.n], [edge, edge, col]);
      continue;
    }
    for (let t = 1; t + 1 < vs.length; t++) {
      for (const v of [vs[0], vs[t], vs[t + 1]]) {
        b.positions.push(v[0], v[1], v[2]);
        b.normals.push(f.plane.n[0], f.plane.n[1], f.plane.n[2]);
        b.colors.push(col.r, col.g, col.b);
      }
    }
  }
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
 * unit normal `n`) pushed `depth` along -n. The top rim is rounded with a quarter circle of radius `rim`, with
 * analytic normals, so the surface shades smoothly all the way round.
 */
function addSmoothPrism(b: Builder, outline: Vec3[], n: Vec3, depth: number, rim: number, top: THREE.Color, wall: THREE.Color, under: THREE.Color = wall): void {
  const N = outline.length;
  // outward in-plane direction at each outline point
  const out: Vec3[] = outline.map((_, i) => {
    const t = sub(outline[(i + 1) % N], outline[(i + N - 1) % N]);
    return normalize(cross(t, n));
  });
  const rings: { p: Vec3; n: Vec3; c: THREE.Color }[][] = [];
  for (let k = 0; k <= RIM_STEPS; k++) {
    const phi = (Math.PI / 2) * (k / RIM_STEPS);
    const inward = rim * (1 - Math.sin(phi));
    const down = rim * (1 - Math.cos(phi));
    rings.push(
      outline.map((P, i) => ({
        p: sub(sub(P, scale(out[i], inward)), scale(n, down)) as Vec3,
        n: normalize(add(scale(n, Math.cos(phi)), scale(out[i], Math.sin(phi)))),
        c: top.clone().lerp(darken(top, 0.78), Math.sin(phi)),
      })),
    );
  }
  // top face: fan round the centroid of the first ring
  const centre = scale(rings[0].reduce((acc, r) => add(acc, r.p), [0, 0, 0] as Vec3), 1 / N);
  for (let i = 0; i < N; i++) {
    const a = rings[0][i];
    const c = rings[0][(i + 1) % N];
    pushTri(b, [centre, a.p, c.p], [n, a.n, c.n], [top, a.c, c.c]);
  }
  // rim strips, then the vertical wall
  const wallStart = rings[RIM_STEPS];
  const wallEnd = wallStart.map((r, i) => ({ p: sub(r.p, scale(n, depth - rim)) as Vec3, n: out[i], c: wall }));
  const strips = [...rings.slice(0, -1).map((r, k) => [r, rings[k + 1]]), [wallStart.map((r, i) => ({ ...r, n: out[i], c: wall })), wallEnd]];
  for (const [hi, lo] of strips) {
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      pushTri(b, [hi[i].p, lo[i].p, lo[j].p], [hi[i].n, lo[i].n, lo[j].n], [hi[i].c, lo[i].c, lo[j].c]);
      pushTri(b, [hi[i].p, lo[j].p, hi[j].p], [hi[i].n, lo[j].n, hi[j].n], [hi[i].c, lo[j].c, hi[j].c]);
    }
  }
  // underside
  const cb = scale(wallEnd.reduce((acc, r) => add(acc, r.p), [0, 0, 0] as Vec3), 1 / N);
  const nd = scale(n, -1) as Vec3;
  for (let i = 0; i < N; i++) pushTri(b, [wallEnd[(i + 1) % N].p, wallEnd[i].p, cb], [nd, nd, nd], [wall, wall, under]);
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
export function halfGeometry(id: number, part: 'all' | 'blade' | 'wings' = 'all'): THREE.BufferGeometry {
  const s = halfShape(id);
  const g = LOOK.gapHair / 2;
  const b: Builder = { positions: [], normals: [], colors: [] };
  const colours = HALVES[id].colors.map((c) => new THREE.Color(COLORS[c]));

  // Blade: the two outer faces lie on the tetrahedron's faces; the inner ones are pushed in to leave a gap.
  const planes = bladePlanes(id, g);
  const blade0 = polyhedronFromPlanes(planes);
  if (!blade0) throw new Error('blade collapsed');
  const addBlade = part !== 'wings';
  const addWings = part !== 'blade';
  // Blades keep sharp edges: the ridge along the tetrahedron's edge is crisp in the photos.
  const blade = blade0;
  if (addBlade) addSolid(b, blade, (n) => {
    for (let i = 0; i < 2; i++) {
      const c = dot(n, planes[i].n);
      if (c > 0.999) return colours[i];
      if (c > 0.3) return darken(colours[i], 0.82);
    }
    // inner faces: the solid colour of the piece, shaded; they show when the bar swings away
    return darken(colours[0], LOOK.under);
  }, (n) => (dot(n, planes[0].n) > 0.3 || dot(n, planes[1].n) > 0.3 ? null : wallOf(colours[0])));

  // Wings: a thin smooth prism under each face, with the fitted rounded-triangle outline.
  if (addWings) s.wings.forEach((w, i) => {
    addSmoothPrism(b, wingOutline(w), w.normal, WING_DEPTH, LOOK.rim, colours[i], wallOf(colours[i]), darken(colours[i], LOOK.under));
  });
  return toGeometry(b);
}

/**
 * A core cell in its home octant: an octant of the dark ball of radius BALL_R (a cube-sphere patch with three flat
 * seam faces), pushed out along its diagonal by CELL_GAP. The four cells that face the tetrahedron's faces carry a
 * short post up to a coloured, flush cap.
 */
export function cellGeometry(cell: number): THREE.BufferGeometry {
  const homeOctant = CELL_HOME.findIndex((c) => c === cell);
  const sg = octantSigns(homeOctant);
  const dark = new THREE.Color(LOOK.coreColor);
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
    pushTri(b, pp.map((v) => add(v, shift) as Vec3), nn, [dark, dark, dark]);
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
  // post and cap
  if (cell < 4) {
    const tipName = TIPS[cell];
    const outline = capOutline(tipName);
    const n = FACE_NORMAL[tipName];
    const colour = new THREE.Color(COLORS[FACE_COLOR[tipName]]);
    const root = 0.8 * R; // the post is rooted inside the ball
    const depth = 1 / Math.sqrt(3) - root;
    addSmoothPrism(b, outline, n, depth, LOOK.rim * 0.6, colour, wallOf(colour));
  }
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
  // A dark filler inside the cells so the seams between them show black, never the background.
  core.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 0.8, 40, 28), coreMat));
  return { halves, cells, core };
}

export type Highlight = 'none' | 'moving' | 'blocker';

export function setHighlight(v: PieceVisual, h: Highlight): void {
  const m = v.material;
  m.emissive.set(h === 'blocker' ? '#c0392b' : h === 'moving' ? '#3a6bff' : '#000000');
  m.emissiveIntensity = h === 'none' ? 0 : h === 'blocker' ? 0.55 : 0.28;
}

export { FACE_NORMAL, TIP_POS };
