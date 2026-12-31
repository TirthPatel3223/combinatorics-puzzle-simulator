/** Puzzles that are not made of boxes: a body cut up by planes. */

import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { CUT, type Face, JOIN, type P2, type Poly, between, clip, frameOf, middleOf, roundedPoly, split } from '../geom';
import { CUBE_VIEWS, faceGrips } from '../grids';
import type { Grip, Piece, Tile } from '../spec';
import { type Draft, SOLID, STICKERS } from './common';

type Plane = readonly [n: Vec3, d: number];

/** A tile on every coloured face of a solid. */
export function tilesOf(poly: Poly): Tile[] {
  return poly.filter((f) => f.tag >= 0).map((f) => {
    const [u, v] = frameOf(f.n);
    const o = scale(f.n, f.d);
    return { plane: { o, u, v }, outline: f.pts.map((p): P2 => [dot(sub(p, o), u), dot(sub(p, o), v)]), color: f.tag };
  });
}

function cutUp(bodies: readonly Poly[], planes: readonly Plane[]): Poly[] {
  let cells = [...bodies];
  for (const [n, d] of planes) cells = cells.flatMap((c) => split(c, n, d).filter((x) => x !== null));
  return cells;
}

const piece = (cells: readonly Poly[], kind?: string): Piece => {
  const tiles = cells.flatMap(tilesOf);
  return { kind: kind ?? (tiles.length ? `${tiles.length}` : 'inside'), cells, tiles, hidden: !tiles.length };
};

const S3 = Math.sqrt(3);
const signs: readonly Vec3[] = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): Vec3 => [x, y, z])));

/** Eight corner axes with cuts through the middle of the cube and through the face diagonals next to it. */
export function lattice(): Draft {
  const h = 1.5;
  const body = between([[[0, 1, 0], h, 0], [[1, 0, 0], h, 1], [[0, 0, 1], h, 2], [[0, -1, 0], h, 3], [[-1, 0, 0], h, 4], [[0, 0, -1], h, 5]])!;
  const planes = signs.filter((s) => s[0] > 0).flatMap((s) => [-h, 0, h].map((d): Plane => [scale(s, 1 / S3), d / S3]));
  const name = ([x, y, z]: Vec3) => `${y > 0 ? 'U' : 'D'}${z > 0 ? 'F' : 'B'}${x > 0 ? 'R' : 'L'}`;
  const corners = [...signs].sort((a, b) => b[1] - a[1] || b[2] - a[2] || b[0] - a[0]);
  const at = (s: Vec3, d: number, half: boolean): Grip => ({ name: name(s) + (half ? 'w' : ''), label: `${name(s)} corner${half ? ', half the cube' : ''}`, group: half ? 'Half the cube' : 'Corners', axis: scale(s, 1 / S3), degrees: 120, region: [[scale(s, 1 / S3), d / S3]], rank: half ? -1 : 0 });
  return {
    name: 'Okamoto & Greg Lattice Cube', kind: 'Corner-turning cube', meta: 'Dino cut plus Skewb cut',
    about: 'Katsuhiko Okamoto and Grégoire Pfennig\'s cube with eight turning corners and three cuts to every axis. The cuts draw a lattice of diamonds on each face.',
    colors: ['#1566b4', '#d62b2b', '#f1dc2a', '#f3f3f0', '#f0862a', '#1c9c56'], look: { ...STICKERS, radius: 0.045, border: 0.075, corner: 0.05 },
    pieces: cutUp([body], planes).map((c) => piece([c])),
    grips: [...corners.map((s) => at(s, h, false)), ...corners.map((s) => at(s, 0, true))],
    example: "UFR UFLw UFR' UFLw'", views: CUBE_VIEWS,
  };
}

/** A tetrahedron with edges of 3. The front shows the left axial piece held to the bottom edge. */
export function pyraminx(): Draft {
  const r = Math.sqrt(6) / 4;
  const k = Math.sqrt(8) / 3;
  const tops: Readonly<Record<'U' | 'L' | 'R' | 'B', Vec3>> = { U: [0, 1, 0], L: [(-k * S3) / 2, -1 / 3, k / 2], R: [(k * S3) / 2, -1 / 3, k / 2], B: [0, -1 / 3, -k] };
  // Each face lies across from a corner: front from B, left from R, right from L, bottom from U.
  const body = between([[scale(tops.B, -1), r, 0], [scale(tops.R, -1), r, 1], [scale(tops.L, -1), r, 2], [scale(tops.U, -1), r, 3]])!;
  const names = ['U', 'L', 'R', 'B'] as const;
  const cells = cutUp([body], names.flatMap((n): Plane[] => [[tops[n], r / 3], [tops[n], (5 * r) / 3]]));
  const near = (p: Vec3) => (c: Poly) => Math.hypot(...sub(middleOf(c), p)) < 0.35;
  const axial = cells.find(near(scale(tops.L, r * 1.05)))!;
  const edge = cells.find((c) => c.length === 4 && dot(middleOf(c), tops.L) > 0.3 && dot(middleOf(c), tops.R) > 0.3)!;
  const held = piece([axial, edge], 'held');
  // One tile spans both on the front.
  const front = held.tiles.filter((t) => t.color === 0);
  const plane = front[0].plane;
  const pts = front.flatMap((t) => t.outline);
  const spanning: Tile = { plane, outline: hull(pts), color: 0 };
  return {
    name: 'CubeTwist Bandaged Pyraminx', kind: 'Bandaged tetrahedron', meta: 'Pyraminx',
    about: 'A Pyraminx on which one tile holds the left axial piece and the bottom edge of the front together, so the right corner cannot turn until the edge has been carried out of its way.',
    colors: ['#f4e01c', '#14893f', '#dc2430', '#1b62c4'], look: { ...STICKERS, radius: 0.05, sink: 0.015, border: 0.055, corner: 0.09, lift: 0.022 },
    pieces: [{ ...held, tiles: [spanning, ...held.tiles.filter((t) => t.color !== 0)] }, ...cells.filter((c) => c !== axial && c !== edge).map((c) => piece([c]))],
    grips: [
      ...names.map((n): Grip => ({ name: n, label: `${{ U: 'top', L: 'left', R: 'right', B: 'back' }[n]} corner, two layers`, group: 'Corners', axis: tops[n], degrees: 120, region: [[tops[n], r / 3]] })),
      ...names.map((n): Grip => ({ name: n.toLowerCase(), label: `${{ U: 'top', L: 'left', R: 'right', B: 'back' }[n]} tip`, group: 'Tips', axis: tops[n], degrees: 120, region: [[tops[n], (5 * r) / 3]], rank: 1 })),
    ],
    example: "U L U' L'",
    views: { corner: { dir: [0.75, 0.55, 1], up: [0, 1, 0] }, face: { dir: scale(tops.B, -1), up: [0, 1, 0] }, edge: { dir: [0, 0.9, 1], up: [0, 1, -0.9] } },
    middle: [0, r * 0.5, 0],
  };
}

/** Convex hull, anticlockwise. */
function hull(points: readonly P2[]): P2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly P2[]) => {
    const out: P2[] = [];
    for (const q of list) {
      while (out.length > 1 && (out[out.length - 1][0] - out[out.length - 2][0]) * (q[1] - out[out.length - 2][1]) - (out[out.length - 1][1] - out[out.length - 2][1]) * (q[0] - out[out.length - 2][0]) <= 1e-6) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

/** How far from the middle the tips of the truncated star are cut, as a share of the way from the middle to the tip. */
export const STAR_CUT = 0.63;

/** Half the width of the star's middle layers, from the photos. */
export const STAR_LAYER = 0.42;

/** Colour of a big face of the star by its normal: 0 in front, 1 left, 2 right and 3 below as the photos have it. */
const starColor = ([x, y, z]: Vec3): number => {
  // The first tetrahedron has yellow in front, the second the same four colours, across from the same colour.
  const n = x * y * z > 0 ? [x, y, z] : [-x, -y, -z];
  const table: Readonly<Record<string, number>> = { '1,1,1': 0, '1,-1,-1': 1, '-1,1,-1': 3, '-1,-1,1': 2 };
  return table[n.map((v) => Math.sign(v)).join()];
};

/** A 3×3×3 as two crossed tetrahedra: eight tips on an octahedron, inside the cube of the usual cuts. */
function star(cut: number | null, palette: readonly string[]): Pick<Draft, 'pieces' | 'grips' | 'colors' | 'look' | 'views' | 'kind' | 'meta' | 'example'> {
  const h = 1.5;
  const tips = signs.map((c): Poly => {
    // Three outer faces, each through the tip and two corners of the octahedron.
    const outer = [0, 1, 2].map((a) => c.map((v, i) => (i === a ? -v : v)) as unknown as Vec3);
    const planes: [Vec3, number, number][] = [[scale(c, -1), -h, JOIN], ...outer.map((n): [Vec3, number, number] => [n, h, starColor(n)])];
    const t = between(planes)!;
    return cut === null ? t : clip(t, scale(c, 1 / S3), (cut * 3 * h) / S3, starColor(c))!;
  });
  const core = between(signs.map((s): [Vec3, number, number] => [s, h, JOIN]))!;
  const planes: Plane[] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).flatMap((n): Plane[] => [[n, -STAR_LAYER], [n, STAR_LAYER]]);
  const groups = new Map<string, Poly[]>();
  for (const c of cutUp([core, ...tips], planes)) {
    const key = middleOf(c).map((x) => (x > STAR_LAYER ? 1 : x < -STAR_LAYER ? -1 : 0)).join();
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  const kinds = ['inside', 'centre', 'edge', 'corner'];
  return {
    kind: '3×3×3 shape mod', meta: '3×3×3',
    colors: palette, look: { ...STICKERS, radius: 0.035, border: 0.075, corner: 0.03, gap: 0.01 },
    pieces: [...groups].map(([key, cells]) => piece(cells, kinds[key.split(',').filter((x) => x !== '0').length])),
    grips: faceGrips(STAR_LAYER), example: "R U R' U'",
    views: { corner: { dir: [1, 0.9, 1.25], up: [0, 1, 0] }, face: { dir: [0, 0, 1], up: [0, 1, 0] }, edge: { dir: [0, 1, 1], up: [0, 1, -1] } },
  };
}

export const star3d = (): Draft => ({
  ...star(null, ['#f6df10', '#d5342c', '#2ba3df', '#1f9d3f']), name: 'Troy 3D-Star',
  about: 'Troy Robinson\'s 3×3×3 in the shape of two tetrahedra grown through each other. The corners are the tips of the star, and every turn but a half turn changes the outline.',
});
export const truncatedStar = (): Draft => ({
  ...star(STAR_CUT, ['#f6df10', '#1f9d3f', '#2ba3df', '#d5342c']), look: { ...STICKERS, radius: 0.035, border: 0.055, corner: 0.03, gap: 0.01 }, name: 'Troy Truncated 3D-Star',
  about: 'Troy Robinson\'s 3D-Star with its eight tips cut flat. Each cut shows the colour of the big face behind it.',
});

/**
 * Three cubes, each turned by 45° about an axis of its own. All cuts are the planes of their faces: three axes that turn by
 * quarters and six by halves, with stops in between where the cuts meet again.
 */
/**
 * The black stalk of a cap: from each of its inner faces straight towards the middle, into the core. When the puzzle
 * jumbles, a cap comes to stand over a gap, and this is what is seen to hold it there.
 */
function stalk(cap: Poly): Poly[] {
  const mid = middleOf(cap);
  return cap.filter((f) => f.tag < 0 && dot(f.n, mid) < 0).map((f): Poly => {
    // Its outline a little inside that of the face; planes through the middle make its sides.
    const c = scale(f.pts.reduce(add), 1 / f.pts.length);
    const top = [...f.pts].reverse().map((q) => add(c, scale(sub(q, c), STALK.wide)));
    const low = top.map((q) => scale(q, STALK.deep));
    const n = scale(f.n, -1);
    const sides = top.map((a, i): Face => {
      const j = (i + 1) % top.length;
      const pts = [a, low[i], low[j], top[j]];
      return { n: normalize(cross(sub(low[i], a), sub(top[j], a))), d: 0, pts, tag: CUT };
    });
    return [{ n, d: dot(n, top[0]), pts: top, tag: CUT }, { n: f.n, d: dot(f.n, low[0]), pts: [...low].reverse(), tag: CUT }, ...sides];
  });
}
const STALK = { wide: 0.62, deep: 0.8 };

export function triCube(): Draft {
  const R = Math.SQRT1_2;
  const faces: readonly Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const edges: readonly Vec3[] = [0, 1, 2].flatMap((a) => [1, -1].flatMap((s) => [1, -1].map((t) => {
    const v: [number, number, number] = [0, 0, 0];
    v[(a + 1) % 3] = s * R;
    v[(a + 2) % 3] = t * R;
    return v as Vec3;
  })));
  /** The six faces of the cube turned about axis a. */
  const cubes = [0, 1, 2].map((a) => [...faces.filter((n) => n[a] !== 0), ...edges.filter((n) => n[a] === 0)]);
  const inside = (p: Vec3, a: number) => cubes[a].every((n) => dot(n, p) < 1);
  const whole = between(faces.map((n): [Vec3, number, number] => [n, 2, CUT]))!;
  const cells = cutUp([whole], [...faces, ...edges].filter((n) => dot(n, [1, 0.9, 0.8]) > 0).flatMap((n): Plane[] => [[n, -1], [n, 1]]));
  const pieces: Piece[] = [];
  for (const c of cells) {
    const mid = middleOf(c);
    const own = [0, 1, 2].filter((a) => inside(mid, a));
    if (!own.length) continue;
    const poly = c.map((f): Face => {
      const out = add(scale(f.pts.reduce(add), 1 / f.pts.length), scale(f.n, 1e-3));
      if ([0, 1, 2].some((a) => inside(out, a))) return f;
      const a = own.find((q) => cubes[q].some((n) => dot(n, f.n) > 0.9999))!;
      return { ...f, tag: 2 * a + (mid[a] > 0 ? 0 : 1) };
    });
    const seen = poly.filter((f) => f.tag >= 0).length;
    pieces.push({ kind: seen ? (seen > 2 ? 'corner cap' : 'small cap') : 'inside', cells: [poly], tiles: [], hidden: !seen, solid: seen ? (out) => stalk(poly).forEach((q) => roundedPoly(out, q, { gap: 0, radius: 0.01 }, () => -1)) : undefined });
  }
  const axisName = (n: Vec3) => `${n[1] ? (n[1] > 0 ? 'U' : 'D') : ''}${n[2] ? (n[2] > 0 ? 'F' : 'B') : ''}${n[0] ? (n[0] > 0 ? 'R' : 'L') : ''}`;
  const order = 'RLUDFB';
  const J = (Math.acos(1 / 3) * 180) / Math.PI;
  // An edge stops at 0, J, 180 - J and 180 from where the cuts line up. These are the ways between any two of them.
  const EDGE_STOPS = [0, 180 - 2 * J, J, 180 - J, 2 * J].flatMap((a) => [a, 180 + a]).sort((a, b) => a - b);
  const front = normalize([1, 1, 0]);
  return {
    name: "Eitan's TriCube", kind: 'Hybrid jumbler', meta: 'Compound of three cubes',
    about: 'Eitan Cher\'s compound of three cubes. The planes of the cubes\' faces are the cuts, so it turns by quarters about three face axes and by halves about six edge axes, and it jumbles where an edge stops part-way.',
    colors: ['#2fa07c', '#2c4fa0', '#ee7a1d', '#c0262e', '#f5e01a', '#f2f2f0'], look: { ...SOLID, plastic: '#141517', radius: 0.02, gap: 0.017 },
    pieces,
    grips: [
      ...[...faces].sort((a, b) => order.indexOf(axisName(a)) - order.indexOf(axisName(b))).map((n): Grip => ({ name: axisName(n), label: `${axisName(n)} face`, group: 'Faces · 90°', axis: n, degrees: 90, region: [[n, 1]], rank: 0 })),
      ...edges.map((n): Grip => ({ name: axisName(n), label: `${axisName(n)} edge`, group: 'Edges · 180° and jumbling stops', axis: n, degrees: 180, angles: EDGE_STOPS, click: 5, region: [[n, 1]], rank: 1 })),
    ],
    example: 'UF5 U UF5 U',
    views: { corner: { dir: [1, 0.8, 1.15], up: [0, 1, 0] }, face: { dir: front, up: normalize(cross([0, 0, 1], front)) }, edge: { dir: [0, 0, 1], up: [0, 1, 0] } },
  };
}
