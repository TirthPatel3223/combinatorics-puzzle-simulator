import type { Plane } from '../puzzle/planes';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Mul, mat3Transpose, normalize, scale, sub } from '../puzzle/vec';
import { PATTERN } from './config';
import { CAP_TRIM, CORNER_K, CORNER_SAMPLES, WING_TRIMS, WING_VERTS } from './outlines';

/**
 * Geometry and naming of the Discrete Pyraminx.
 *
 * Mechanism (Twisty Puzzles museum: "Cross Cube (2x2x2)": a 2x2x2 core and one extra layer on each side):
 *   - The tetrahedron is the cube [-1, 1]^3's four alternate corners, so the three 2x2x2 turning axes run
 *     through the midpoints of opposite tetrahedron edges (the Pyramorphix layout).
 *   - Each cube face carries one tetrahedron edge: a bar made of two "half edges" (a long blade with a
 *     small wing on each side). The bar turns in its face plane in 45 degree steps (an "edge turn").
 *   - The core's eight corner cells turn in half layers by 90 degrees (a "core turn"), which also carries the
 *     half edges on that layer. The half edges of the four side faces have to line up with the axis first.
 */

export type ColorName = 'blue' | 'green' | 'orange' | 'yellow';
export const TIPS = ['U', 'F', 'R', 'L'] as const;
export type TipName = (typeof TIPS)[number];

/** The tetrahedron's tips: four alternate corners of the cube. */
export const TIP_POS: Readonly<Record<TipName, Vec3>> = {
  U: [1, 1, 1],
  F: [1, -1, -1],
  R: [-1, 1, -1],
  L: [-1, -1, 1],
};

/**
 * A tetrahedron face is named by the tip opposite to it. Colours follow the shop photos:
 * the chirality (blue, green, orange and yellow turning the same way round every tip) was fixed from
 * two corner photos.
 */
export const FACE_COLOR: Readonly<Record<TipName, ColorName>> = {
  U: 'blue',
  F: 'green',
  R: 'orange',
  L: 'yellow',
};

/** Centre of the face opposite `tip`: also where a core cell's cap sits. */
export const faceCentre = (tip: TipName): Vec3 => scale(TIP_POS[tip], -1 / 3);

// ------------------------------------------------------------------ cube faces and directions

/** The six cube faces = the six tetrahedron edges. Index order: +x, -x, +y, -y, +z, -z. */
export const CUBE_NORMAL: readonly Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** In-plane basis of each cube face with u x w = outward normal, so a growing angle is anticlockwise from outside. */
const BASIS: readonly { u: Vec3; w: Vec3 }[] = [
  { u: [0, 1, 0], w: [0, 0, 1] },
  { u: [0, 0, 1], w: [0, 1, 0] },
  { u: [0, 0, 1], w: [1, 0, 0] },
  { u: [1, 0, 0], w: [0, 0, 1] },
  { u: [1, 0, 0], w: [0, 1, 0] },
  { u: [0, 1, 0], w: [1, 0, 0] },
];

/** The eight directions a bar half can point, 45 degrees apart: even = along an edge of the cube face, odd = diagonal. */
export const DIRS: readonly (readonly [number, number])[] = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

/** Integer direction vector (components -1, 0, 1; not normalised) of direction `dir` on cube face `face`. */
export function dirVec(face: number, dir: number): Vec3 {
  const { u, w } = BASIS[face];
  const [a, b] = DIRS[dir];
  return [a * u[0] + b * w[0], a * u[1] + b * w[1], a * u[2] + b * w[2]];
}

/** Inverse of dirVec for a vector lying in the face's plane. */
export function dirIndex(face: number, v: Vec3): number {
  const { u, w } = BASIS[face];
  const a = Math.round(dot(v, u));
  const b = Math.round(dot(v, w));
  const i = DIRS.findIndex(([x, y]) => x === a && y === b);
  if (i < 0) throw new Error(`not a bar direction: ${v.join(',')} on face ${face}`);
  return i;
}

export const faceOfNormal = (n: Vec3): number => {
  const i = CUBE_NORMAL.findIndex((m) => m[0] === n[0] && m[1] === n[1] && m[2] === n[2]);
  if (i < 0) throw new Error(`not a cube face normal: ${n.join(',')}`);
  return i;
};

/** The axis (0 = x, 1 = y, 2 = z) and side (+1 / -1) of a cube face. */
export const faceAxis = (face: number): number => face >> 1;
export const faceSide = (face: number): 1 | -1 => (face & 1 ? -1 : 1);

// ------------------------------------------------------------------ edges and half edges

export interface EdgeDef {
  readonly name: string;
  readonly a: TipName;
  readonly b: TipName;
  /** The cube face carrying this edge (the face through its midpoint). */
  readonly face: number;
  readonly mid: Vec3;
}

const mkEdge = (a: TipName, b: TipName): EdgeDef => {
  const mid = scale(add(TIP_POS[a], TIP_POS[b]), 0.5);
  return { name: a + b, a, b, face: faceOfNormal(mid), mid };
};

export const EDGES: readonly EdgeDef[] = [mkEdge('U', 'F'), mkEdge('U', 'R'), mkEdge('U', 'L'), mkEdge('F', 'R'), mkEdge('F', 'L'), mkEdge('R', 'L')];
export const EDGE_NAMES: readonly string[] = EDGES.map((e) => e.name);
/** Edge index of each cube face (the inverse of EdgeDef.face). */
export const EDGE_OF_FACE: readonly number[] = CUBE_NORMAL.map((_, f) => EDGES.findIndex((e) => e.face === f));

export interface Slot {
  /** The cube face the half edge sits on. */
  readonly face: number;
  /** Which of the eight directions its tip points. */
  readonly dir: number;
}

export interface HalfEdgeDef {
  readonly id: number;
  readonly edge: number;
  /** The tip this half reaches in the solved puzzle. */
  readonly tip: TipName;
  /** The two tetrahedron faces it touches (named by their opposite tip) and their colours. */
  readonly faces: readonly [TipName, TipName];
  readonly colors: readonly [ColorName, ColorName];
  readonly home: Slot;
}

/** 12 half edges, two per edge. Together they are the "centres" of a 4x4x4 with no outer layer. */
export const HALVES: readonly HalfEdgeDef[] = EDGES.flatMap((e, edge) =>
  ([e.a, e.b] as const).map((tip, end): HalfEdgeDef => {
    const others = TIPS.filter((t) => t !== e.a && t !== e.b) as [TipName, TipName];
    return {
      id: 2 * edge + end,
      edge,
      tip,
      faces: others,
      colors: [FACE_COLOR[others[0]], FACE_COLOR[others[1]]],
      home: { face: e.face, dir: dirIndex(e.face, sub(TIP_POS[tip], e.mid)) },
    };
  }),
);

export const slotKey = (s: Slot): number => s.face * 8 + s.dir;
/** Slots of the solved pyramid: a bar on every face along the tetrahedron edge. */
export const HOME_SLOT_KEYS: ReadonlySet<number> = new Set(HALVES.map((h) => slotKey(h.home)));

// ------------------------------------------------------------------ core cells

/** Octant index of a sign vector: bit 0 = x > 0, bit 1 = y > 0, bit 2 = z > 0. */
export const octantIndex = (s: Vec3): number => (s[0] > 0 ? 1 : 0) | (s[1] > 0 ? 2 : 0) | (s[2] > 0 ? 4 : 0);
export const octantSigns = (i: number): Vec3 => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];

/**
 * Core cells: ids 0-3 carry the coloured caps seen at the face centres (cap k on the face opposite tip k);
 * ids 4-7 are the plain cells under the tips.
 */
export const CELL_HOME: readonly number[] = (() => {
  const home = new Array<number>(8);
  TIPS.forEach((t, k) => {
    home[octantIndex(scale(TIP_POS[t], -1))] = k;
    home[octantIndex(TIP_POS[t])] = 4 + k;
  });
  return home;
})();

// ------------------------------------------------------------------ rotations of the puzzle

/** One quarter turn about +axis (right-handed) of an integer vector. */
export function rot90(axis: number, v: Vec3): Vec3 {
  if (axis === 0) return [v[0], -v[2], v[1]];
  if (axis === 1) return [v[2], v[1], -v[0]];
  return [-v[1], v[0], v[2]];
}

export function rotQuarters(axis: number, quarters: number, v: Vec3): Vec3 {
  let q = ((quarters % 4) + 4) % 4;
  let r = v;
  while (q-- > 0) r = rot90(axis, r);
  return r;
}

/** Orthonormal frame (rows = world, columns = normal, direction, normal x direction) of a slot. */
export function slotFrame(s: Slot): Mat3 {
  const n = CUBE_NORMAL[s.face];
  const d = normalize(dirVec(s.face, s.dir));
  const e = cross(n, d);
  return [n[0], d[0], e[0], n[1], d[1], e[1], n[2], d[2], e[2]];
}

/** Rotation that carries a half edge from its home slot to `slot` (apply it to geometry built in the solved pose). */
export function halfMatrix(id: number, slot: Slot): Mat3 {
  return mat3Mul(slotFrame(slot), mat3Transpose(slotFrame(HALVES[id].home)));
}

// ------------------------------------------------------------------ wings

/**
 * The 24 wings: the small triangles round the face centres, two per half edge in the solved puzzle (one under each
 * of its two faces). A wing is its own piece: a bar turn carries every wing on that cube face, but a core turn
 * takes each wing with the side of the plane its centre lies on, which is not always the side of its blade.
 *
 * A wing's place is written like a half edge's: the slot of the half edge it would sit beside, plus which side of
 * that blade it is on (`hand`: the sign of its centre along slot normal x slot direction). Turns never change the
 * hand, so a wing only needs its slot.
 */
export interface WingDef {
  readonly id: number;
  /** The half edge it starts beside, and which of that half's two faces (index into HalfEdgeDef.faces). */
  readonly half: number;
  readonly index: 0 | 1;
  readonly color: ColorName;
  readonly home: Slot;
  /** Side of the blade: +1 or -1 along slot normal x slot direction. */
  readonly hand: 1 | -1;
}

export const WINGS: readonly WingDef[] = HALVES.flatMap((h) =>
  ([0, 1] as const).map((index): WingDef => {
    const w = halfShape(h.id).wings[index];
    const n = CUBE_NORMAL[h.home.face];
    const e = cross(n, dirVec(h.home.face, h.home.dir));
    const c = add(w.centre, add(scale(w.a, 0.2 * w.rf), scale(w.b, 0.2 * w.rf)));
    return { id: 2 * h.id + index, half: h.id, index, color: h.colors[index], home: h.home, hand: dot(c, e) > 0 ? 1 : -1 };
  }),
);

/**
 * The two wings of a half edge lie under two faces and meet under the edge's midpoint. As separate pieces they split
 * along the half's middle plane (through the edge and the centre): wing `index` keeps to its own side, `gap` clear
 * of it. Returned as the half-space n . p <= d.
 */
export function wingClipPlane(half: number, index: 0 | 1, gap = 0.003): Plane {
  const { blade } = halfShape(half);
  let m = normalize(cross(blade.tip, blade.mid));
  if (dot(m, blade.feet[0]) < 0) m = scale(m, -1) as Vec3;
  const s = index === 0 ? 1 : -1;
  return { n: scale(m, -s) as Vec3, d: -gap };
}

/** Rotation that carries a wing from its home place to `slot` (apply it to geometry built in the solved pose). */
export function wingMatrix(id: number, slot: Slot): Mat3 {
  return mat3Mul(slotFrame(slot), mat3Transpose(slotFrame(WINGS[id].home)));
}

const SIGNED_PERMS: readonly Mat3[] = (() => {
  const out: Mat3[] = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms)
    for (let s = 0; s < 8; s++) {
      const sg = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      const m = new Array<number>(9).fill(0);
      for (let r = 0; r < 3; r++) m[r * 3 + p[r]] = sg[r];
      const det =
        m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
      if (det > 0) out.push(m as unknown as Mat3);
    }
  return out;
})();

/** A cube rotation taking octant `from` to octant `to` (cells are symmetric about their diagonal, so any will do). */
export function cellMatrix(from: number, to: number): Mat3 {
  const a = octantSigns(from);
  const b = octantSigns(to);
  const m = SIGNED_PERMS.find((p) => {
    const r: Vec3 = [p[0] * a[0] + p[1] * a[1] + p[2] * a[2], p[3] * a[0] + p[4] * a[1] + p[5] * a[2], p[6] * a[0] + p[7] * a[1] + p[8] * a[2]];
    return r[0] === b[0] && r[1] === b[1] && r[2] === b[2];
  });
  if (!m) throw new Error('no rotation');
  return m;
}

// ------------------------------------------------------------------ piece shapes (solved pose)

export interface WingShape {
  /** The tetrahedron face it lies on (named by the opposite tip) and that face's colour. */
  readonly face: TipName;
  readonly color: ColorName;
  /** Outward unit normal of the face. */
  readonly normal: Vec3;
  /** In-face frame: the face centre, the unit vector to the blade's tip, the unit vector 90 degrees towards the edge, the face circumradius. */
  readonly centre: Vec3;
  readonly a: Vec3;
  readonly b: Vec3;
  readonly rf: number;
  /** The blade's inner end ("foot") on the tip axis and the edge midpoint. */
  readonly foot: Vec3;
  readonly mid: Vec3;
}

export interface BladeShape {
  readonly tip: Vec3;
  readonly mid: Vec3;
  /** Blade feet on the two faces (the blade is the tetrahedron tip, mid, foot0, foot1). */
  readonly feet: readonly [Vec3, Vec3];
}

export interface HalfShape {
  readonly blade: BladeShape;
  readonly wings: readonly [WingShape, WingShape];
}

/** Shape of a half edge in its home slot, from the measured face pattern (see PATTERN). */
export function halfShape(id: number): HalfShape {
  const h = HALVES[id];
  const e = EDGES[h.edge];
  const tip = TIP_POS[h.tip];
  const wings = h.faces.map((f, i): WingShape => {
    const c = faceCentre(f);
    const toTip = sub(tip, c);
    const rf = length(toTip);
    const a = scale(toTip, 1 / rf);
    const m = normalize(sub(e.mid, c));
    const b = normalize(sub(m, scale(a, dot(m, a))));
    const foot = add(c, scale(toTip, PATTERN.bladeFoot));
    return { face: f, color: h.colors[i], normal: scale(c, 1 / length(c)), centre: c, a, b, rf, foot, mid: e.mid };
  }) as [WingShape, WingShape];
  return { blade: { tip, mid: e.mid, feet: [wings[0].foot, wings[1].foot] }, wings };
}

/** Plane through three points whose outward side faces away from `inside`. */
function planeThrough(a: Vec3, b: Vec3, c: Vec3, inside: Vec3): Plane {
  let n = normalize(cross(sub(b, a), sub(c, a)));
  if (dot(n, sub(inside, a)) > 0) n = scale(n, -1);
  return { n, d: dot(n, a) };
}

/**
 * The five half-spaces of a half edge's blade (a tetrahedron tip, mid, foot0, foot1 cut at the edge midpoint): the
 * first two lie on the tetrahedron's faces, the others are pulled in by `gap` to leave room for the neighbours.
 */
export function bladePlanes(id: number, gap: number): Plane[] {
  const { tip, mid, feet } = halfShape(id).blade;
  const inset = (p: Plane): Plane => ({ n: p.n, d: p.d - gap });
  const n = normalize(sub(mid, tip));
  return [
    planeThrough(tip, mid, feet[0], feet[1]),
    planeThrough(tip, mid, feet[1], feet[0]),
    inset(planeThrough(tip, feet[0], feet[1], mid)),
    inset(planeThrough(mid, feet[0], feet[1], tip)),
    // The two halves of an edge are separate pieces: they split at the midpoint.
    { n, d: dot(n, mid) - gap },
  ];
}

type P2 = readonly [number, number];

/**
 * A closed outline: the polygon `verts` with every corner cut back by its trim and replaced by a cubic Bezier
 * curve (a polynomial, tangent to both sides where it joins them). Same winding as `verts`.
 */
export function roundedPolygon(verts: readonly P2[], trims: readonly number[], k = CORNER_K, samples = CORNER_SAMPLES): P2[] {
  const out: P2[] = [];
  const m = verts.length;
  for (let i = 0; i < m; i++) {
    const v = verts[i];
    const a = verts[(i + m - 1) % m];
    const b = verts[(i + 1) % m];
    const la = Math.hypot(a[0] - v[0], a[1] - v[1]);
    const lb = Math.hypot(b[0] - v[0], b[1] - v[1]);
    const p0: P2 = [v[0] + ((a[0] - v[0]) / la) * trims[i], v[1] + ((a[1] - v[1]) / la) * trims[i]];
    const p3: P2 = [v[0] + ((b[0] - v[0]) / lb) * trims[i], v[1] + ((b[1] - v[1]) / lb) * trims[i]];
    const p1: P2 = [p0[0] + (v[0] - p0[0]) * k, p0[1] + (v[1] - p0[1]) * k];
    const p2: P2 = [p3[0] + (v[0] - p3[0]) * k, p3[1] + (v[1] - p3[1]) * k];
    for (let j = 0; j < samples; j++) {
      const t = j / (samples - 1);
      const u = 1 - t;
      out.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ]);
    }
  }
  return out;
}

/** Order a planar outline counter-clockwise seen from outside (the side `normal` points to). */
function faceOutwardCcw(pts: Vec3[], normal: Vec3): Vec3[] {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const c = cross(pts[i], pts[(i + 1) % pts.length]);
    area += dot(c, normal);
  }
  return area >= 0 ? pts : [...pts].reverse();
}

/** Intersection of the lines n1 . p = d1 and n2 . p = d2. */
function meet(n1: P2, d1: number, n2: P2, d2: number): P2 {
  const det = n1[0] * n2[1] - n1[1] * n2[0];
  return [(d1 * n2[1] - d2 * n1[1]) / det, (n1[0] * d2 - n2[0] * d1) / det];
}

/**
 * The wing's corner points in its face frame (x towards its tip, y towards the edge midpoint, unit = face radius):
 * a quadrilateral. Its outer side is the fitted one along the blade; the other three sides run parallel to the
 * tip's axis, to the bar's split (the 60 degree line through the edge midpoint) and to the cap's side, each at its
 * gap from PATTERN.
 */
export const WING_POLY: readonly P2[] = (() => {
  const [A, , C] = WING_VERTS;
  // blade side: the fitted line through A and C, written as n . p = d with n pointing away from the face centre
  let nb: P2 = [C[1] - A[1], A[0] - C[0]];
  const lb = Math.hypot(nb[0], nb[1]);
  nb = [nb[0] / lb, nb[1] / lb];
  if (nb[0] * A[0] + nb[1] * A[1] < 0) nb = [-nb[0], -nb[1]];
  const db = nb[0] * A[0] + nb[1] * A[1];
  const s3 = Math.sqrt(3) / 2;
  const axis: [P2, number] = [[0, -1], -PATTERN.wingAxisGap]; // y >= gap
  const split: [P2, number] = [[-s3, 0.5], -PATTERN.wingSplitGap]; // on the wing's side of the 60 degree line
  const capIn = PATTERN.capR / 2;
  const cap: [P2, number] = [[-0.5, -s3], -(capIn + PATTERN.wingCapGap)]; // beyond the cap's side
  return [
    meet(nb, db, ...axis), // outer corner, by the blade's foot
    meet(...axis, ...cap), // inner corners, by the cap
    meet(...cap, ...split),
    meet(...split, nb, db), // by the edge midpoint
  ];
})();

/** Corner rounding of the wing (fraction of the face radius): the fitted trims at the outer corners, small ones by the cap. */
const WING_POLY_TRIMS: readonly number[] = [WING_TRIMS[0], 0.016, 0.016, WING_TRIMS[2]];

/** The wing's outline on its face (3D points, counter-clockwise seen from outside): a rounded quadrilateral. */
export function wingOutline(w: WingShape): Vec3[] {
  const pts = roundedPolygon(WING_POLY, WING_POLY_TRIMS).map(([x, y]) =>
    add(w.centre, add(scale(w.a, x * w.rf), scale(w.b, y * w.rf))),
  );
  return faceOutwardCcw(pts, w.normal);
}

/** Outline of the cap on the face opposite `tip` (a rounded triangle whose corners point at the three tips). */
export function capOutline(tip: TipName): Vec3[] {
  const c = faceCentre(tip);
  const rf = length(sub(TIP_POS[TIPS.find((t) => t !== tip)!], c));
  const dirs = TIPS.filter((t) => t !== tip).map((t) => normalize(sub(TIP_POS[t], c)));
  // Work in the face's own 2D frame: x along the first tip direction, y at 90 degrees.
  const n = FACE_NORMAL[tip];
  const ex = dirs[0];
  const ey = cross(n, ex);
  const v2 = dirs.map((d): P2 => [dot(d, ex) * PATTERN.capR, dot(d, ey) * PATTERN.capR]);
  const pts = roundedPolygon(v2, [CAP_TRIM, CAP_TRIM, CAP_TRIM]).map(([x, y]) =>
    add(c, add(scale(ex, x * rf), scale(ey, y * rf))),
  );
  return faceOutwardCcw(pts, n);
}

/** The four tetrahedron faces' outward unit normals, by opposite tip. */
export const FACE_NORMAL: Readonly<Record<TipName, Vec3>> = Object.fromEntries(
  TIPS.map((t) => [t, scale(TIP_POS[t], -1 / Math.sqrt(3))]),
) as Record<TipName, Vec3>;
