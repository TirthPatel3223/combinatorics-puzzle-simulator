/** 3×3×3s (and one 3×3×2) that are held up by a rule or a mechanism rather than by glued cubies. */

import { type Vec3, add, dot, mat3Vec, scale } from '../../puzzle/vec';
import { type Mesher, type P2, type Poly, between, box, clip, insetConvex, plate, roundedPoly, to3 } from '../geom';
import { type Cell, CUBE_VIEWS, FACES, FACE_NAME, type FaceId, type GridPiece, NORMAL, RIGHT, UP, beyond, cellAt, drawn, even, faceGrips, gridPieces, planeOf } from '../grids';
import type { Art, Grip, Piece, Spec, Tile } from '../spec';
import type { State } from '../state';
import { CALVIN, type Draft, SOLID, STICKERS } from './common';

const s3 = even(3);
export const three = (c = 0.5) => gridPieces({ at: [1, 2, 3].map(() => [-1.5, -c, c, 1.5]) as unknown as [number[], number[], number[]] });
const DARK = -3;

const arc = (r: number, from: number, to: number, n = 24): P2[] => Array.from({ length: n + 1 }, (_, i) => {
  const t = from + ((to - from) * i) / n;
  // Clockwise from the top, as a dial is read.
  return [r * Math.sin(t), r * Math.cos(t)] as P2;
});
/** Part of a ring, clockwise from `from` to `to` in radians, as one outline anticlockwise. */
const sector = (r0: number, r1: number, from: number, to: number): P2[] => [...arc(r0, from, to), ...arc(r1, from, to).reverse()];
export const disc = (r: number, n = 40): P2[] => arc(r, 0, -2 * Math.PI, n).slice(1);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Quarters clockwise that a centre has turned from home. */
function dial(state: State, piece: number, f: FaceId): number {
  const v = mat3Vec(state.motion(piece).r, UP[f]);
  const [x, y] = [dot(v, RIGHT[f]), dot(v, UP[f])];
  return y > 0.5 ? 0 : x > 0.5 ? 1 : y < -0.5 ? 2 : 3;
}

const centreOf = (pieces: readonly GridPiece[], f: FaceId) => pieces.findIndex((p) => p.own.length === 1 && p.own[0].join() === cellAt(f, 1, 1, [3, 3, 3]).join());

/** A limit of a face that has none. */
export const FREE = 360;
const stopped = (limit: number) => limit > 0 && limit < FREE;

/** Every face turns clockwise from home up to its limit, and back. */
function limited(limits: Readonly<Record<FaceId, number>>, cut = 0.5): Pick<Spec, 'rule' | 'oneWay' | 'grips' | 'trace'> & { pieces: Piece[] } {
  const pieces = three(cut);
  const centres = Object.fromEntries(FACES.map((f) => [f, centreOf(pieces, f)])) as Record<FaceId, number>;
  const grips = faceGrips(cut);
  return {
    grips, oneWay: true,
    trace: (i) => FACES.filter((f) => centres[f] === i && stopped(limits[f])).map((f) => UP[f]),
    rule: (state, grip, steps) => {
      const f = grips[grip].name as FaceId;
      const now = dial(state, centres[f], f);
      const to = now + steps;
      if (limits[f] >= FREE || (to >= 0 && to <= limits[f] / 90)) return null;
      return limits[f] === 0 ? `${f} is locked for good` : steps > 0 ? `${f} is at its stop: it only turns back` : `${f} is home: it only turns clockwise`;
    },
    pieces: pieces.map((p, i) => {
      const f = FACES.find((q) => centres[q] === i);
      return f ? { ...p, marks: stopped(limits[f]) ? [add(scale(NORMAL[f], 1.5), scale(UP[f], 0.3))] : [] } : p;
    }),
  };
}

export const TOMZ = ['#1a4fc0', '#c3202a', '#f3f2ee', '#1c8a45', '#f07a1c', '#f4d51c'];
/** Half the width of their middle layers, from the photos. */
export const TOMZ_CUT = 0.61;
/** Degrees of the tooth, and the ring it runs in. */
const TOOTH = 34;
const GROOVE = [0.315, 0.4] as const;

export function constrained(id: string, limits: Readonly<Record<FaceId, number>>, about: string, colors: readonly string[] = TOMZ): Draft {
  const own = limited(limits, TOMZ_CUT);
  const pieces = own.pieces.map((p): Piece => {
    const f = FACES.find((q) => p.kind === 'centre' && p.tiles[0]?.color === FACES.indexOf(q));
    if (!f || limits[f] >= FREE) return p;
    // A groove in the centre as long as the face can turn, open at the tooth of the disc inside it.
    const [from, to] = [rad(-TOOTH / 2), rad(limits[f] + TOOTH / 2)];
    const groove = sector(GROOVE[0], GROOVE[1], -to, -from);
    return { ...p, arts: [drawn(f, 1.5, [0, 0], sector(GROOVE[0] - 0.012, GROOVE[0] + 0.002, 0, 2 * Math.PI - 1e-3), DARK, 0), ...(limits[f] ? [drawn(f, 1.5, [0, 0], groove, DARK, 1)] : [])] };
  });
  // The disc with its tooth belongs to the core and never turns.
  const teeth = FACES.filter((f) => limits[f] < FREE).map((f): Piece => ({
    kind: 'tooth', cells: [], tiles: [], reach: [[0, 0, 0]], hidden: true,
    arts: [drawn(f, 1.5, [0, 0], [...arc(GROOVE[1], rad(-TOOTH / 2), rad(TOOTH / 2), 8).reverse(), ...arc(0.2, rad(-TOOTH / 2), rad(TOOTH / 2), 8)], FACES.indexOf(f), 3), drawn(f, 1.5, [0, 0], disc(GROOVE[0] - 0.012), FACES.indexOf(f), 2)],
  }));
  return { ...own, name: `TomZ Constrained Cube ${id}`, kind: 'Constrained 3×3×3', meta: '3×3×3', about, colors, look: SOLID, pieces: [...pieces, ...teeth], example: id === 'Ultimate' ? "R F R' F'" : "R U R' U'", views: CUBE_VIEWS };
}

const same = (n: number): Record<FaceId, number> => ({ U: n, R: n, F: n, D: n, L: n, B: n });
export const constrained90 = () => constrained('90', same(90), 'TomZ\'s 3×3×3 whose faces stop after a quarter turn. The groove in each centre is as long as the face can go: once clockwise, then only back.');
export const constrained180 = () => constrained('180', same(180), 'TomZ\'s 3×3×3 whose faces stop after half a turn. The groove in each centre is as long as the face can go.');
export const constrained270 = () => constrained('270', same(270), 'TomZ\'s 3×3×3 whose faces stop after three quarters of a turn. Every position of a face can be reached, but never straight on round.');
export const constrainedUltimate = () => constrained('Ultimate', { U: 90, F: 0, R: 180, D: 90, B: 0, L: 180 }, 'TomZ\'s 3×3×3 with a different stop on different faces. White is locked, orange turns by a quarter, blue by half a turn, as the grooves on the photos show. The three faces across from them are taken to be the same.', ['#ff8c1f', '#1a4db8', '#f3f2ee', '#c3202a', '#1c8a45', '#f4d51c']);

export function quarterTurn(): Draft {
  const own = limited(same(90));
  return {
    ...own, name: 'Okamoto Quarter-Turn Cube', kind: 'Constrained 3×3×3', meta: '3×3×3',
    about: 'Katsuhiko Okamoto\'s cube, also called Latch Cube II: every face turns a quarter clockwise from home and then only back. The slit in the black dial of each centre shows which way the face stands.',
    colors: ['#f3f3f0', '#1b3fa8', '#d4232c', '#17814a', '#f0862a', '#f4d51c'], look: { ...STICKERS, border: 0.085 },
    pieces: own.pieces.map((p): Piece => {
      const f = FACES.find((q) => p.kind === 'centre' && p.tiles[0]?.color === FACES.indexOf(q));
      if (!f) return p;
      // Two corners of a sticker round a black dial with a slit; on the right and left faces a quarter turn round, as on the photo.
      const on = 'RL'.includes(f) ? 1 : 0;
      const put = ([x, y]: P2): P2 => (on ? [y, -x] : [x, y]);
      const e = 0.4;
      const patch: P2[] = [[-e, e], [-e, -0.08], ...arc(0.355, rad(-94), rad(4), 14), [0.08, e]];
      const slit: P2[] = [[-0.036, -0.2], [0.036, -0.2], [0.036, 0.2], [-0.036, 0.2]];
      const flip = ([x, y]: P2): P2 => [-x, -y];
      return { ...p, tiles: [], arts: [patch, patch.map(flip), slit].map((q) => drawn(f, 1.5, [0, 0], q.map(put), FACES.indexOf(f), 1)) };
    }),
    example: "R U R' U'", views: CUBE_VIEWS,
  };
}

const LATCH = { ...STICKERS };

/** One-way arrows: which face they start on, on which side of it, and which way they point. */
export type Arrow = readonly [face: FaceId, side: FaceId, way: 1 | -1];

export function latches(arrows: readonly Arrow[], ink: (f: FaceId) => number, shade: (f: FaceId) => number): { pieces: Piece[]; rule: NonNullable<Spec['rule']>; trace: NonNullable<Spec['trace']>; grips: Grip[]; oneWay: true } {
  const pieces = three();
  const grips = faceGrips(0.5);
  const at = arrows.map(([f, side, way]) => {
    const want = [0, 1, 2].map((a) => 1 + NORMAL[f][a] + NORMAL[side][a]).join();
    return { piece: pieces.findIndex((p) => p.own[0].join() === want), n: NORMAL[f], way };
  });
  // As on the photos: a thin circle through the corner stickers, and outside it a darker shade.
  const [r0, r1, rim] = [1.05, 1.15, 1.32];
  const half = 0.5 - LATCH.border;
  const ring = (f: FaceId, p: GridPiece): Art[] => {
    // The circle runs over the edges and corners of the face; each shows its own part.
    const tile = p.tiles.find((t) => t.color === FACES.indexOf(f));
    if (!tile || p.kind === 'centre') return [];
    const mid: P2 = [dot(to3(tile.plane, mean(tile.outline)), RIGHT[f]), dot(to3(tile.plane, mean(tile.outline)), UP[f])];
    const within = ([x, y]: P2) => Math.abs(x - mid[0]) < half && Math.abs(y - mid[1]) < half;
    const step = Math.PI / 240;
    // The sticker itself has the darker shade; a disc in the lighter one lies on it.
    const c = LATCH.corner;
    let light: P2[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: 5 }, (_, i): P2 => {
      const t = ((q + i / 4) * Math.PI) / 2;
      return [mid[0] + sx * (half - c) + c * Math.cos(t), mid[1] + sy * (half - c) + c * Math.sin(t)];
    }));
    for (let i = 0; i < 72; i++) light = cutAlong(light, [Math.sin((i * Math.PI) / 36), Math.cos((i * Math.PI) / 36)], rim);
    const out: Art[] = [drawn(f, 1.5, [0, 0], light, FACES.indexOf(f), 0)];
    let run: number | null = null;
    for (let i = 0; i <= 480; i++) {
      const on = i < 480 && [r0, r1].every((r) => within([r * Math.sin((i + 0.5) * step), r * Math.cos((i + 0.5) * step)]));
      if (on && run === null) run = i;
      if (!on && run !== null) {
        out.push(drawn(f, 1.5, [0, 0], sector(r0, r1, run * step, i * step), ink(f), 1));
        run = null;
      }
    }
    return out;
  };
  const head = ([f, side, way]: Arrow): Art => {
    const [x, y] = [dot(NORMAL[side], RIGHT[f]), dot(NORMAL[side], UP[f])];
    // Along the circle, clockwise or not.
    const [tx, ty] = [y * way, -x * way];
    const p = (a: number, b: number): P2 => [x * (1.1 + a) + tx * b, y * (1.1 + a) + ty * b];
    const tri = [p(-0.03, 0.36), p(0.14, -0.02), p(0, 0.06), p(-0.16, 0)];
    return drawn(f, 1.5, [0, 0], way > 0 ? tri : tri.reverse(), ink(f), 2);
  };
  return {
    grips, oneWay: true,
    trace: (i) => at.filter((a) => a.piece === i).map((a) => scale(a.n, a.way > 0 ? 1 : 2)),
    pieces: pieces.map((p, i): Piece => ({
      ...p, tiles: p.tiles.map((t) => (p.kind !== 'centre' && arrows.some((a) => a[0] === FACES[t.color]) ? { ...t, color: shade(FACES[t.color]) } : t)),
      arts: [...FACES.filter((f) => arrows.some((a) => a[0] === f)).flatMap((f) => ring(f, p)), ...arrows.filter((_, k) => at[k].piece === i).map(head)],
    })),
    rule: (state, grip, steps) => {
      const n = grips[grip].axis;
      const ways = new Set(at.filter((a) => dot(mat3Vec(state.motion(a.piece).r, a.n), n) > 0.5).map((a) => a.way));
      const { name } = grips[grip];
      if (ways.size === 2) return `${name} is locked: its arrows point both ways`;
      return ways.size && !ways.has(Math.sign(steps) as 1 | -1) ? `The arrows on ${name} only let it turn the other way` : null;
    },
  };
}
export const mean = (pts: readonly P2[]): P2 => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];

export const latchCube = (): Draft => ({
  ...latches([['U', 'F', -1], ['U', 'B', -1], ['L', 'U', -1], ['L', 'D', -1], ['B', 'L', -1], ['B', 'R', -1], ['F', 'L', 1], ['F', 'R', 1], ['R', 'U', 1], ['R', 'D', 1], ['D', 'F', 1], ['D', 'B', 1]], (f) => ('ULB'.includes(f) ? 6 : 7), (f) => 8 + FACES.indexOf(f)),
  name: 'Okamoto Latch Cube', kind: 'Constrained 3×3×3', meta: '3×3×3',
  about: 'Katsuhiko Okamoto\'s 3×3×3 with an arrow on one side of every edge. A face only turns the way its arrows point, turns freely without any, and is locked when they disagree. Undoing a turn means going on round.',
  colors: ['#e9e9e6', '#1f63ae', '#d02a30', '#45484f', '#4aa03c', '#dfc43a', '#17181b', '#f6f6f4', '#c9cacc', '#1a4f8c', '#b02026', '#202124', '#3b8632', '#c2ab30'], look: LATCH,
  example: "F3 L U'", views: CUBE_VIEWS,
});

export const latchCube2 = (): Draft => ({
  ...latches([['F', 'U', 1], ['F', 'D', 1], ['B', 'U', 1], ['B', 'D', 1]], () => 6, (f) => (f === 'F' ? 7 : 8)),
  name: 'Okamoto Latch Cube II (2 Latch Faces)', kind: 'Constrained 3×3×3', meta: '3×3×3',
  about: 'The Latch Cube with latches on two opposite faces only: four arrows, all clockwise. Wherever an arrow goes, its face turns clockwise only; the other faces are those of a plain 3×3×3.',
  colors: ['#f3f3f0', '#f0862a', '#1f5c94', '#f4d51c', '#d02a30', '#2f9a4c', '#f6f6f4', '#1a4a78', '#26803f'], look: LATCH,
  example: 'F R F3 R3', views: CUBE_VIEWS,
});

/** No-entry signs: a face that shows one cannot turn. */
export function crossRoad(): Draft {
  const pieces = three();
  const grips = faceGrips(0.5);
  // A column along each of three edges round the corner DFL.
  const signs: readonly (readonly [FaceId, readonly Cell[]])[] = [['F', [[0, 2, 2], [0, 1, 2], [0, 0, 2]]], ['L', [[0, 0, 0], [0, 0, 1], [0, 0, 2]]], ['D', [[2, 0, 2], [1, 0, 2], [0, 0, 2]]]];
  const has = (f: FaceId, p: GridPiece) => signs.some(([g, cells]) => g === f && cells.some((c) => c.join() === p.own[0].join()));
  const where = pieces.flatMap((p, i) => signs.filter(([f]) => has(f, p)).map(([f]) => ({ piece: i, n: NORMAL[f] })));
  return {
    name: 'Evgeniy Cross-Road Bandage Cube', kind: 'Constrained 3×3×3', meta: '3×3×3',
    about: 'Evgeniy Grigoriev\'s Latch Cube with no-entry signs instead of arrows. A face that shows a sign is locked, so the signs have to be led round the roads that are still open.',
    colors: ['#ee6a2c', '#0b84d6', '#ecdd2f', '#c9202f', '#1c9c66', '#f3f3f0', '#26282c'], look: { ...STICKERS, border: 0.09 },
    grips,
    pieces: pieces.map((p): Piece => {
      const tiles: Tile[] = [];
      const arts: Art[] = [];
      for (const t of p.tiles) {
        const f = FACES[t.color];
        if (!has(f, p)) {
          tiles.push(t);
          continue;
        }
        const [x, y] = mean(t.outline);
        tiles.push({ ...t, exact: true, outline: disc(0.4).map(([a, b]) => [a + x, b + y]) });
        // The bar runs along the row of signs.
        const along: P2 = f === 'F' ? [0.075, 0.26] : [0.26, 0.075];
        arts.push({ plane: t.plane, outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * along[0], y + b * along[1]]), color: 6, layer: 1 });
      }
      return { ...p, tiles, arts };
    }),
    trace: (i) => where.filter((w) => w.piece === i).map((w) => w.n),
    rule: (state, grip) => (where.some((w) => dot(mat3Vec(state.motion(w.piece).r, w.n), grips[grip].axis) > 0.5) ? `${grips[grip].name} shows a no-entry sign` : null),
    example: "U R U' R'", views: CUBE_VIEWS,
  };
}

/** Half the width of the middle layer of the Button Cube. */
export const BUTTON_CUT = 0.585;

/** Six split buttons, one on each face where four cubies meet. */
export function buttonCube(): Draft {
  const c = BUTTON_CUT;
  const s = [-1.5, -c, c, 1.5];
  const [r, low, top] = [0.36, 1.2, 2.05];
  const cube = gridPieces({ at: [s, s, s] });
  // Where each button stands and across which cut its two halves meet, from the photo.
  const buttons: readonly (readonly [FaceId, Vec3, axis: number])[] = [
    ['F', [c, c, 0], 0], ['R', [0, -c, -c], 1], ['D', [-c, 0, c], 0], ['B', [-c, -c, 0], 0], ['L', [0, c, c], 1], ['U', [c, 0, -c], 0],
  ];
  const halves = buttons.flatMap(([f, at, axis]) => [1, -1].map((side): Piece => {
    const plane = { ...planeOf(f, 0), o: at };
    const dir: Vec3 = [0, 1, 2].map((a) => (a === axis ? side : 0)) as unknown as Vec3;
    const [x, y] = [dot(dir, plane.u), dot(dir, plane.v)];
    const t0 = Math.atan2(y, x);
    const outline = Array.from({ length: 21 }, (_, i): P2 => [r * Math.cos(t0 - Math.PI / 2 + (Math.PI * i) / 20) + 0.012 * x, r * Math.sin(t0 - Math.PI / 2 + (Math.PI * i) / 20) + 0.012 * y]);
    const cap = insetConvex(outline, 0.035)!;
    return {
      kind: 'half', cells: [], tiles: [{ plane: { ...plane, o: add(at, scale(NORMAL[f], top)) }, outline: cap, color: FACES.indexOf(f), exact: true }],
      solid: (out) => {
        plate(out, plane, outline, low, top, 0.03, -1);
        // The collar round its foot, over the corners of the stickers.
        plate(out, plane, outline.map(([a, b]): P2 => [a * 1.16, b * 1.16]), 1.45, 1.53, 0.015, -1);
      },
      reach: [low, top].flatMap((h) => outline.map((p) => to3(plane, p, h))),
    };
  }));
  const twist = FACES.flatMap((f) => [1, -1].flatMap((v) => [1, -1].map((u): Grip => {
    const at = add(scale(RIGHT[f], u * c), scale(UP[f], v * c));
    const wall = (n: Vec3): [Vec3, number] => [n, dot(n, at) - r - 0.02];
    const [a, b] = [RIGHT[f], UP[f]];
    return {
      name: `${f.toLowerCase()}${v > 0 ? 'u' : 'd'}${u > 0 ? 'r' : 'l'}`, label: `button on the ${FACE_NAME[f]}, ${v > 0 ? 'upper' : 'lower'} ${u > 0 ? 'right' : 'left'}`, group: 'Buttons',
      axis: NORMAL[f], centre: at, degrees: 90, only: 'half', region: [beyond(f, 1), wall(a), wall(b), wall(scale(a, -1)), wall(scale(b, -1))], rank: 5, quiet: true,
    };
  })));
  return {
    name: 'Tim Button Cube (1 Hole, 1/2)', kind: 'Constrained 3×3×3', meta: '3×3×3',
    about: 'Tim Selkirk\'s 3×3×3 with one button per face, each split into halves that go with the cubies they stand on. A cut is free only when every button on it is split along it. A whole button twists by itself; half a one holds its two cubies together.',
    colors: CALVIN, look: { ...STICKERS, border: 0.09 }, pieces: [...cube, ...halves],
    grips: [...faceGrips(c), ...twist], example: 'fur R fur U', views: { ...CUBE_VIEWS, corner: { dir: [0.62, 0.5, 1.1], up: [0, 1, 0] } }, spins: 'Buttons',
  };
}

export function constrained332(): Draft {
  const color = (f: FaceId, [i, , k]: Cell): number => {
    const odd = f === 'U' || f === 'D' ? (i + k) % 2 : f === 'F' || f === 'B' ? i % 2 : k % 2;
    const pair = { U: 0, D: 0, F: 2, B: 2, R: 4, L: 4 }[f];
    return pair + (f === 'U' || f === 'F' || f === 'R' ? odd : 1 - odd);
  };
  const half = (f: FaceId): Grip => ({ name: f, label: `${FACE_NAME[f]} side`, group: 'Sides · 180°', axis: NORMAL[f], degrees: 180, region: [beyond(f, 0.5)] });
  const minus = (f: FaceId): Vec3 => scale(NORMAL[f], -1);
  const mid = (name: string, f: FaceId): Grip => ({ name, label: 'middle slice', group: 'Middle slices · 90°', axis: NORMAL[f], degrees: 90, region: [beyond(f, -0.5), [minus(f), -0.5]] });
  return {
    name: 'CubeStyle Constrained 3×3×2', kind: 'Constrained 3×3×2', meta: '3×3×2',
    about: 'CubeStyle\'s 3×3×2 with a mechanism inside that holds the two big layers together for good: on the real one the top and the bottom never turn either, so there are no buttons for them. The sides turn by halves and the middle slices also stand up by a quarter, so it plays like a 3×3×1 with a checkerboard on it.',
    colors: ['#f5f5f3', '#ffe20a', '#1fa0dd', '#a0e02c', '#c8142c', '#ff7d12'], look: SOLID,
    pieces: gridPieces({ at: [s3, even(2), s3], color }),
    grips: [half('R'), half('L'), half('F'), half('B'), mid('M', 'L'), mid('S', 'F')],
    example: 'R F R F', views: CUBE_VIEWS,
  };
}

/** A box cut round by a ball about a point, for pieces that turn in the hollow of the others. */
function domed(poly: Poly, c: Vec3, r: number): Poly {
  let out = poly;
  const n = 90;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * i + 1) / n;
    const t = i * Math.PI * (3 - Math.sqrt(5));
    const d: Vec3 = [Math.cos(t) * Math.sqrt(1 - y * y), y, Math.sin(t) * Math.sqrt(1 - y * y)];
    out = clip(out, d, dot(d, c) + r) ?? out;
  }
  return out;
}

/** The round middle that the hollows between the pieces end on. */
function ball(out: Mesher, r: number): void {
  const [n, m] = [32, 48];
  const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => {
    const [a, b] = [(Math.PI * i) / n, (2 * Math.PI * j) / m];
    const d: Vec3 = [Math.sin(a) * Math.cos(b), Math.cos(a), -Math.sin(a) * Math.sin(b)];
    return out.vertex(scale(d, r), d, -1);
  }));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) out.indices.push(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j], rows[i + 1][j + 1], rows[i][j + 1]);
}

/** Radius of the ball a corner, an edge and a centre is cut from. */
export const SLIP = { corner: 1.02, edge: 0.6, centre: 0.42, core: 1.3 };
export function slip(): Draft {
  const letters = (c: Cell) => `${c[1] ? (c[1] > 0 ? 'u' : 'd') : ''}${c[2] ? (c[2] > 0 ? 'f' : 'b') : ''}${c[0] ? (c[0] > 0 ? 'r' : 'l') : ''}`;
  const spins: Grip[] = [];
  const pieces = three().map((p): Piece => {
    const at = p.own[0].map((x) => x - 1) as unknown as Cell;
    const sides = at.filter((x) => x).length;
    if (!sides) return { ...p, ghost: true, solid: (out) => ball(out, SLIP.core) };
    const lo = at.map((x) => x - 0.5) as unknown as Vec3;
    const hi = at.map((x) => x + 0.5) as unknown as Vec3;
    spins.push({
      name: letters(at), label: `${sides === 3 ? 'corner' : sides === 2 ? 'edge' : 'centre'} by itself`, group: 'Pieces', axis: scale(at, 1 / Math.hypot(...at)), degrees: [0, 90, 180, 120][sides],
      region: [0, 1, 2].flatMap((a): [Vec3, number][] => {
        const n = [0, 1, 2].map((i) => (i === a ? 1 : 0)) as unknown as Vec3;
        return [[n, lo[a]], [scale(n, -1), -hi[a]]];
      }), rank: 5, quiet: true,
    });
    const c = scale(at, 1.5);
    const r = sides === 3 ? SLIP.corner : sides === 2 ? SLIP.edge : SLIP.centre;
    const cell = box(lo, hi);
    const shape = sides === 1
      ? between([...cell.map((f): [Vec3, number, number] => [f.n, f.d, f.tag]), ...Array.from({ length: 32 }, (_, i): [Vec3, number, number] => {
        const f = FACES.find((q) => dot(NORMAL[q], at) > 0)!;
        const t = (i * Math.PI) / 16;
        return [add(scale(RIGHT[f], Math.cos(t)), scale(UP[f], Math.sin(t))), r, -1];
      })])!
      : domed(cell, c, r);
    const tiles = p.tiles.map((t): Tile => {
      const o: P2 = [dot(c, t.plane.u), dot(c, t.plane.v)];
      let outline = insetConvex(disc(r - 0.05).map(([x, y]): P2 => [x + o[0], y + o[1]]), 0)!;
      for (const [k, sgn] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
        const lim = Math.max(...t.outline.map((q) => q[k] * sgn)) - 0.06;
        outline = cutBy(outline, k, sgn, lim);
      }
      return { ...t, outline, exact: true };
    });
    // What the piece stands on, below the hollows.
    const [from, to] = [at.map((x) => (x < 0 ? -1.12 : x ? 0.4 : -0.5)), at.map((x) => (x > 0 ? 1.12 : x ? -0.4 : 0.5))] as unknown as [Vec3, Vec3];
    return {
      ...p, ghost: true, tiles, solid: (out) => {
        roundedPoly(out, shape, { gap: 0.012, radius: 0.03 }, () => -1);
        if (sides > 1) roundedPoly(out, box(from, to), { gap: 0, radius: 0.12 }, () => -1);
      },
    };
  });
  return {
    name: 'VeryPuzzle Slip 3×3', kind: 'Slipping 3×3×3', meta: '3×3×3',
    about: 'VeryPuzzle\'s 3×3×3 in which every corner, edge and centre also spins in its place, so only where the pieces are has to be solved. It comes unstickered with a choice of seven colours; six of them are used here.',
    colors: ['#f3f3f0', '#d4232c', '#1c9c66', '#f4d51c', '#ee6a2c', '#1f63c8'], look: { ...STICKERS, plastic: '#1b1c1f' },
    pieces, grips: [...faceGrips(0.5), ...spins], example: "R U R' U'", views: CUBE_VIEWS, spins: 'Pieces',
  };
}

const cutBy = (poly: readonly P2[], k: 0 | 1, sgn: 1 | -1, lim: number): P2[] => cutAlong(poly, k ? [0, sgn] : [sgn, 0], lim);

/** The part of an outline on the near side of a line. */
function cutAlong(poly: readonly P2[], [nx, ny]: P2, lim: number): P2[] {
  const h = (q: P2) => lim - q[0] * nx - q[1] * ny;
  const out: P2[] = [];
  poly.forEach((a, i) => {
    const q = poly[(i + 1) % poly.length];
    if (h(a) >= 0) out.push(a);
    if (h(a) * h(q) < 0) out.push([a[0] + ((q[0] - a[0]) * h(a)) / (h(a) - h(q)), a[1] + ((q[1] - a[1]) * h(a)) / (h(a) - h(q))]);
  });
  return out;
}

type Side = 'up' | 'down' | 'left' | 'right';
/** Circles where four tiles meet, and ribbons from them to the circle across the middle tile or to the middle of a side. */
const PICTURE: Readonly<Record<FaceId, { readonly dots: readonly (readonly [color: number, at: P2])[]; readonly ribbons: readonly (readonly [color: number, from: P2, to: 'across' | Side])[] }>> = {
  // Front, right and top from the photo of the loose cube, left and back from the one in the box. The bottom is made up to match.
  F: { dots: [[8, [-0.5, 0.5]], [8, [0.5, -0.5]], [7, [-0.5, -0.5]]], ribbons: [[8, [-0.5, 0.5], 'across'], [8, [0.5, -0.5], 'down'], [7, [-0.5, -0.5], 'left']] },
  R: { dots: [[6, [0.5, 0.5]]], ribbons: [] },
  U: { dots: [[6, [0.5, 0.5]], [6, [-0.5, -0.5]], [7, [0.5, -0.5]], [7, [-0.5, 0.5]]], ribbons: [[6, [0.5, 0.5], 'across'], [6, [-0.5, -0.5], 'left'], [7, [-0.5, 0.5], 'up']] },
  L: { dots: [[6, [-0.5, 0.5]], [6, [0.5, -0.5]], [7, [-0.5, -0.5]]], ribbons: [[6, [-0.5, 0.5], 'across'], [6, [-0.5, 0.5], 'up']] },
  B: { dots: [[7, [-0.5, 0.5]], [8, [0.5, 0.5]], [8, [-0.5, -0.5]]], ribbons: [[8, [0.5, 0.5], 'across'], [7, [-0.5, 0.5], 'up'], [8, [-0.5, -0.5], 'left']] },
  D: { dots: [[8, [-0.5, 0.5]], [6, [0.5, -0.5]]], ribbons: [[8, [-0.5, 0.5], 'up']] },
};

export function tricky(): Draft {
  const r = 0.48;
  const pieces = three();
  return {
    name: 'David Tricky Cube V1', kind: 'Picture 3×3×3', meta: '3×3×3',
    about: 'David\'s 3×3×3 without a colour per face. Circles sit where four cubies meet, some of them joined by ribbons that run over the edges. Every quarter circle has to find its circle again, and the plain tiles have to stay out of the way.',
    colors: ['#403c41', '#403c41', '#403c41', '#403c41', '#403c41', '#403c41', '#e8442f', '#f5e31c', '#14a9ea'], look: { ...STICKERS, plastic: '#141517', border: 0.05, corner: 0.12 },
    pieces: pieces.map((p): Piece => {
      const arts: Art[] = [];
      for (const t of p.tiles) {
        const f = FACES[t.color];
        const own = insetConvex(t.outline, 0.085)!;
        const [x0, x1, y0, y1] = [Math.min(...own.map((q) => q[0])), Math.max(...own.map((q) => q[0])), Math.min(...own.map((q) => q[1])), Math.max(...own.map((q) => q[1]))];
        const show = (shape: readonly P2[], color: number, layer: number) => {
          let q = [...shape];
          for (const [k, sgn, lim] of [[0, 1, x1], [0, -1, -x0], [1, 1, y1], [1, -1, -y0]] as const) q = cutBy(q, k, sgn, lim);
          if (q.length > 2) arts.push({ plane: t.plane, outline: q, color, layer });
        };
        for (const [color, a, to] of PICTURE[f].ribbons) show(ribbon(a, to), color, 1);
        for (const [color, [x, y]] of PICTURE[f].dots) show(disc(r).map(([a, b]): P2 => [a + x, b + y]), color, 2);
      }
      return { ...p, arts, marks: arts.map((a) => to3(a.plane, mean(a.outline))) };
    }),
    grips: faceGrips(0.5), example: "R U R' U'", views: CUBE_VIEWS,
  };
}

/** A ribbon from the circle at a, bounded by quarter circles about the corners of the tile it runs over. */
function ribbon([x, y]: P2, to: 'across' | Side): P2[] {
  const quarter = ([ox, oy]: P2, rr: number, from: P2, till: P2): P2[] => Array.from({ length: 13 }, (_, i) => {
    const t = (i * Math.PI) / 24;
    return [ox + rr * (from[0] * Math.cos(t) + till[0] * Math.sin(t)), oy + rr * (from[1] * Math.cos(t) + till[1] * Math.sin(t))];
  });
  const [sx, sy] = [Math.sign(x), Math.sign(y)];
  let shape: P2[];
  if (to === 'across') shape = [[x, y], ...quarter([x, -y], 0.54, [0, sy], [-sx, 0]), [-x, -y], ...quarter([-x, y], 0.56, [0, -sy], [sx, 0])];
  else {
    const d: P2 = to === 'up' ? [0, 1] : to === 'down' ? [0, -1] : to === 'left' ? [-1, 0] : [1, 0];
    // Towards the middle of the side.
    const m: P2 = d[0] ? [0, -sy] : [-sx, 0];
    const at = (a: number, b: number): P2 => [x + m[0] * a + d[0] * b, y + m[1] * a + d[1] * b];
    shape = [[x, y], at(0.53, 0), at(0.5, 0.35), at(0.47, 1), ...quarter(at(0, 1), 0.38, m, [-d[0], -d[1]])];
  }
  const area = shape.reduce((sum, p, i) => sum + p[0] * shape[(i + 1) % shape.length][1] - p[1] * shape[(i + 1) % shape.length][0], 0);
  return area < 0 ? shape.reverse() : shape;
}
