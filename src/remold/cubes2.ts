/** The 34 Skewb, Dino and other cubes, part two: extra layers inside layers, layers that lock each other, and jumbling ones. */

import { type Mat3, type Vec3, add, axisAngleMat3, cross, dot, mat3Vec, normalize, scale } from '../puzzle/vec';
import { FIT } from './config';
import { type Rest, CORNER_LEGEND, EIGHT, HUES, SIX, TILES, at, axisOf, bare, corners } from './cubes';
import { BOX_VIEWS, CUBE, O, X, Y, Z, look, neg, skewb, solid } from './frames';
import { BARE, type Face, type Grip, type Side, type Spec, type Stage } from './spec';
import { parseTurns } from './notation';
import type { State } from './state';
import { type Profile, type Surf, ball, plane, spin } from './surface';

const S2 = Math.SQRT1_2;
const S3 = Math.sqrt(1 / 3);
const VIEWS: Spec['views'] = { corner: { dir: look(40, 30), up: Y }, face: { dir: Z, up: Y }, edge: BOX_VIEWS.edge };
const base = { lead: [] as string[], views: VIEWS };
const SIDES = ['R', 'L', 'U', 'D', 'F', 'B'] as const;
const { red, orange, white, yellow, green, blue } = HUES;
/** Points along an arc of a circle round the origin of the half section, from one height to another. */
const arcOf = (r: number, from: number, to: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = Math.asin(from / r) + ((Math.asin(to / r) - Math.asin(from / r)) * i) / n;
    return [r * Math.cos(t), r * Math.sin(t)];
  });

/** The rotations that take every other corner of the cube to such corners, and with `all` those of the whole cube. */
function rotations(all: boolean): Mat3[] {
  const units = [X, neg(X), Y, neg(Y), Z, neg(Z)];
  const out: Mat3[] = [];
  for (const a of units) {
    for (const b of units) {
      const c = cross(a, b);
      if (Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) > 0.5) continue;
      const m = [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]] as unknown as Mat3;
      // Half turns about the faces and third turns about the corners do not swap the two sets of corners.
      const odd = (a[0] + b[0] + c[0]) * (a[1] + b[1] + c[1]) * (a[2] + b[2] + c[2]) < 0;
      if (all || !odd) out.push(m);
    }
  }
  return out;
}

const FOUR = ['UFR', 'UBL', 'DFL', 'DBR'];

/** An Ivy Cube whose centres are rings round holes: beyond the ring's groove each cut runs along a ball, so that the ring belongs to both layers beside it. */
const bubble = (): Rest => {
  const { ring, hole, border } = FIT.bubbleSkewb;
  const r = Math.hypot(1, ring);
  const outline: Profile = [[0, 0], ...arcOf(r, 0, S3, 10), [6, S3], [6, 9], [0, 9]];
  return {
    ...base, ...corners(FOUR, (a) => spin(a, outline)),
    name: 'AJ Bubble Skewb',
    kind: 'Ivy Cube',
    meta: 'AJ · hollow Ivy Cube',
    about: 'An Ivy Cube that you can see through. Round tunnels lead from face to face, and the ring round each opening is what the leaf is on an Ivy Cube: every corner’s turn takes the rings of its three faces round. Four corners turn, each with three large stickers; the other four are only points where they meet.',
    // The tunnels run straight through.
    body: [...solid(CUBE, SIX), ...[X, Y, Z].map((n): Face => ({ s: spin(n, [[0, -9], [hole, -9], [hole, 9], [0, 9]]), color: BARE }))],
    hollow: (sides) => sides.filter((s) => s > 0).length > 2,
    colors: [red, orange, blue, green, white, yellow],
    look: { ...TILES, plastic: '#3a3b40', border, corner: 0.012, round: 0.015 },
    scramble: 14,
    example: "UFR DFL' UBL",
    legend: CORNER_LEGEND,
  };
};

/** A square hole in the middle of a face, standing on a corner, with walls in the face's colour. */
function windowIn(i: number, half: number, depth: number): Face[] {
  const n = CUBE[i];
  const [a, b] = CUBE.filter((m) => Math.abs(dot(m, n)) < 0.5).filter((_, k) => k % 2 === 0);
  const walls = [add(a, b), add(a, neg(b)), add(neg(a), b), add(neg(a), neg(b))].map((v): Face => ({ s: plane(neg(v), -half * S2), color: i }));
  return [...walls, { s: plane(n, depth), color: i }];
}

/** A Skewb whose cuts all stand upright: a domino. */
const domino = (): Rest => {
  const columns = (['UR', 'UL', 'DL', 'DR'] as const).map((n) => ({ n, s: plane(axisOf(n), S2) }));
  const mid = plane(Z, 0);
  return {
    ...base,
    name: 'ZePuzzles Domino Skewb',
    kind: 'Domino',
    meta: 'ZePuzzles · domino',
    about: 'It looks like a Skewb from the front and like a 2x2x2 from the side. The front and the back half turn by quarters, the four upright edges by half turns, each taking its two corners along and swapping them front to back. Eight corners and two square centres.',
    cuts: [...columns.map((c) => c.s), mid],
    grips: [
      { name: 'F', label: 'the front half', group: 'Halves', axis: Z, region: [[mid, 1]], degrees: 90 },
      { name: 'B', label: 'the back half', group: 'Halves', axis: neg(Z), region: [[mid, -1]], degrees: 90 },
      ...columns.map(({ n, s }): Grip => ({ name: n, label: `the ${n} edge`, group: 'Edges', axis: axisOf(n), region: [[s, 1]], degrees: 180, rank: 1 })),
    ],
    body: solid(CUBE, SIX),
    colors: [orange, red, '#8f9ad8', green, yellow, white],
    look: { ...TILES, border: FIT.domino.border, corner: 0.04, round: 0.03 },
    scramble: 30,
    example: "F UR B2 DL",
    legend: '<code>F</code> and <code>B</code> turn halves, <code>UR</code> and the like turn an edge by half a turn.',
  };
};

/** Two Skewbs that turn together: an outer one with holes and the centres of an inner one, which go with the UFR corner. */
const double = (): Rest => {
  const { hole, depth, reach } = FIT.doubleSkewb;
  const plain = skewb();
  const outer = spin(axisOf('UFR'), [...arcOf(reach, -reach * 0.99999, 0, 24).map(([l, h], i): [number, number] => (i ? [l, h] : [0, -reach])), [6, 0], [6, 9], [0, 9]]);
  const inner = ball(O, reach);
  // The inner Skewb has all four cuts. The first of them ends inside: there the outer one bulges round the ball.
  const cuts: Surf[] = [outer, ...plain.cuts.slice(1), inner, plain.cuts[0]];
  const isIn = (sides: readonly Side[]) => sides[4] < 0;
  return {
    ...base,
    cuts,
    grips: plain.grips.map((g) => ({ ...g, region: g.region.map(([s, side]) => [cuts[plain.cuts.indexOf(s)], side] as const) })),
    halves: true,
    name: 'MFJS MeiLong Double Skewb',
    kind: 'Double Skewb',
    meta: 'MFJS · MeiLong · coloured plastic',
    about: 'A Skewb inside a Skewb. Every centre has a square window through which the centre of an inner Skewb shows. All corners turn both, but not alike: the turn of one corner takes all six inner centres along, that of the corner across from it none, and the other six take the three next to them. So the inner colours come out of step with the outer ones.',
    body: [...solid(CUBE, SIX), ...solid(CUBE, [6, 7, 8, 9, 10, 11], O, depth)],
    parts: (sides) => (isIn(sides) ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]),
    notches: CUBE.map((_, i) => windowIn(i, hole, depth)),
    within: { 5: isIn },
    // The corners of the inner Skewb never show.
    hollow: (sides) => isIn(sides) && !CUBE.some((n) => plain.cuts.every((c, i) => c.kind === 'plane' && dot(n, c.n) * sides[i || 5] > 0)),
    // The inner centres have the same colours, drawn as they look in the shade of their windows.
    colors: ['#d8202c', '#f07c1f', '#2fb84a', '#2358c8', '#f5c51c', white, '#a01520', '#b85a12', '#208434', '#173f92', '#bd9412', '#c3c6ca'],
    look: { ...bare(0.04, 0.012) },
    scramble: 22,
    example: "UFR DBL' UBL",
    legend: 'A corner’s name turns the half of the puzzle round it. <code>UFR</code> takes all inner centres along, <code>DBL</code> none.',
  };
};

/** The twelve edges of the cube. */
const EDGES = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL', 'BR', 'BL', 'DF', 'DR', 'DB', 'DL'];

/** The sides of the six centres: which face, and the corner beyond. Each is named like Fdl, the front centre's side towards DFL. */
const CENTRE_SIDES = SIDES.flatMap((f, face) => EIGHT.filter((c) => c.includes(f)).map((c) => ({ face, corner: at(c), name: f + c.replace(f, '').toLowerCase(), axis: normalize(add(at(c), at(f))) })));

/** Half-turns of a corner bring centres of both halves side against side. There, and only there, three parts of each can swap. */
const mapleFlips = (_: State, rng: () => number): string => {
  const any = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const out: string[] = [];
  for (let k = 0; k < 12; k++) {
    const c = any(EIGHT);
    // The half that stays keeps its centres; their sides along the cut are the free ones.
    const open = CENTRE_SIDES.filter((s) => dot(s.axis, axisOf(c)) ** 2 < 1e-6 && dot(CUBE[s.face], at(c)) < 0);
    const [a, b] = [any(['', "'"]), any(['', "'"])];
    out.push(`${c}h${a}`, ...open.filter(() => rng() < 0.7).map((s) => s.name), `${c}h${b}`, any(EIGHT.filter((x) => Math.abs(dot(axisOf(x), axisOf(c))) < 0.9)) + any(['', "'"]));
  }
  return out.join(' ');
};

const maple = (): Rest => {
  const { hole, leaf } = FIT.maple;
  const plain = skewb();
  // Round the middle of a side, a circle on the face runs through the face's middle and the side's ends. This is what it sweeps.
  const outline: Profile = [[0, 0.55], [0.5, 0.72], ...Array.from({ length: 11 }, (_, i): [number, number] => {
    const t = Math.sin(((10 - i) * Math.PI) / 20);
    return [leaf * Math.sqrt((1 - (t * t) / 3) / 2), Math.sqrt(1.5) - t / Math.sqrt(6)];
  }), [leaf * S2, 3], [0, 3]];
  const flips = CENTRE_SIDES.map((c) => ({ ...c, s: spin(c.axis, outline) }));
  const inCentre = (sides: readonly Side[]) => sides.slice(0, 4).filter((x) => x > 0).length === 2;
  const centre = (sides: readonly Side[]) => CUBE.findIndex((n) => FOUR.every((c, i) => dot(n, at(c)) * sides[i] > 0));
  const corner = (sides: readonly Side[]) => EIGHT.find((n) => FOUR.every((c, i) => dot(at(n), at(c)) * sides[i] > 0))!;
  return {
    ...base,
    cuts: [...plain.cuts, ...flips.map((f) => f.s)],
    // Each of these cuts is in its own centre, and inside takes a little off the corners that it comes past.
    within: Object.fromEntries(flips.map((f, i) => [4 + i, (sides: readonly Side[]) => (inCentre(sides) ? centre(sides) === f.face : Math.abs(dot(f.axis, at(corner(sides))) - 2 / Math.sqrt(6)) < 1e-6)])),
    hollow: (sides) => !inCentre(sides) && flips.some((f, i) => sides[4 + i] > 0 && Math.abs(dot(f.axis, at(corner(sides))) - 2 / Math.sqrt(6)) < 1e-6),
    grips: [
      ...plain.grips,
      ...plain.grips.map((g): Grip => ({ ...g, name: `${g.name}h`, label: `the ${g.name} corner by 60°`, group: 'Half-way turns', degrees: 60, rank: 1 })),
      ...flips.map((f): Grip => ({ name: f.name, label: `the side ${f.name}`, group: 'Flips', axis: f.axis, region: [[f.s, 1]], degrees: 180, rank: 2 })),
    ],
    name: 'MFJS MeiLong Maple Leaf Skewb',
    kind: 'Maple Leaf Skewb',
    meta: 'MFJS · MeiLong · coloured plastic',
    about: 'A Skewb whose centres are cut into four leaves and four triangles. It turns like a Skewb, but when a corner stops half-way, after 60°, centres of the two halves lie side against side. Then a side can flip by half a turn and swap a triangle and two leaves of one centre with those of the other.',
    body: solid(CUBE, SIX),
    notches: CUBE.map((_, i) => windowIn(i, hole, 0.8)),
    colors: ['#f58a1f', '#e02a2a', '#f5d51f', white, '#5fd02f', blue],
    look: bare(0.02, 0.0055),
    scramble: 40,
    recipe: { group: rotations(false), stages: [{ groups: ['Corners'], turns: 12, first: mapleFlips }] },
    example: "UFRh Bur UFRh' DFL",
    legend: 'A corner’s name turns the half of the puzzle round it, <code>UFRh</code> only half as far. Then <code>Bur</code> and the like flip a side: here that of the back centre towards the UBR corner.',
  };
};

/** The layer of a disc let into a face: as wide as `r` on the face, and inside a cone that keeps clear of the others' below it. */
const disc = (n: Vec3, r: number, depth: number): Surf => spin(n, [[0, depth], [depth * 0.96, depth], [r, 1], [r + 0.02, 1.1], [r + 0.02, 3], [0, 3]]);

const compy = (): Rest => {
  const { off, r, chamfer, border } = FIT.compy;
  const eight = corners(EIGHT, (a) => plane(a, (1 + off) * S3));
  const discs = CUBE.map((n) => disc(n, r, 0.78));
  return {
    ...base,
    cuts: [...eight.cuts, ...discs],
    grips: [...eight.grips, ...SIDES.map((name, i): Grip => ({ name, label: `the ${name} disc`, group: 'Discs', axis: CUBE[i], region: [[discs[i], 1]], degrees: 90, rank: 1 }))],
    name: 'ZePuzzles Circle Compy Cube',
    kind: 'Compy Cube',
    meta: 'ZePuzzles · Jacob Keener · 3D printed',
    about: 'A Compy Cube with a round disc in every face. The eight corners turn by thirds, each with three edges and a part of three discs; the discs turn by quarters. Because the cuts of the corners run on through the discs, nothing ever locks.',
    body: [...solid(CUBE, SIX), ...EDGES.map((e): Face => ({ s: plane(at(e), (2 - chamfer) * S2), color: BARE }))],
    colors: ['#c83a40', '#e8862a', '#5fb4e0', '#2f9f4a', '#d8c71f', white],
    look: { ...TILES, border, corner: 0.03, round: 0.022 },
    scramble: 80,
    example: "UFR U DFL' F2",
    legend: 'A corner’s name turns the layer round it, a face’s letter its disc.',
  };
};

const unicorn = (): Rest => {
  const { cut, off, border } = FIT.unicorn;
  const layers = CUBE.map((n) => plane(n, cut));
  const four = corners(FOUR, (a) => plane(a, (1 + off) * S3));
  return {
    ...base,
    cuts: [...layers, ...four.cuts],
    grips: [
      ...SIDES.map((name, i): Grip => ({ name, label: `the ${name} layer`, group: 'Layers', axis: CUBE[i], region: [[layers[i], 1]], degrees: 90 })),
      ...four.grips.map((g) => ({ ...g, rank: 1 })),
    ],
    name: 'mf8 Unicorn Cube',
    kind: 'Unicorn Cube',
    meta: 'mf8',
    about: 'A 3x3x3 with four cuts more: every other corner also turns by thirds, with half of each edge beside it and a small triangle of each centre. Half turns of the faces leave these cuts in line. After a quarter turn the halves of the edges no longer match, and corners stay locked until edges are put together again.',
    body: solid(CUBE, SIX),
    colors: [green, blue, red, orange, white, yellow],
    look: { ...TILES, border, corner: 0.025, round: 0.022 },
    scramble: 60,
    recipe: {
      group: rotations(false),
      stages: [
        { groups: ['Layers', 'Corners'], turns: 44, steps: { Layers: [2] } },
        { groups: ['Layers'], turns: 24 },
        { groups: ['Layers', 'Corners', 'Corners'], turns: 30 },
      ],
    },
    example: "R2 UFR U2 DFL' F",
    legend: '<code>U</code>, <code>F</code> … turn faces by quarters, <code>UFR</code> <code>UBL</code> <code>DFL</code> <code>DBR</code> the corners that turn by themselves.',
  };
};

/** For the Octo-Star's edges: to which side the cut one of the two points. A turn moves it like the edge. */
const cutSide = (name: string): Vec3 => at(name).map((x, k) => (x && at(name)[(k + 2) % 3] === 0 ? x : 0)) as unknown as Vec3;
const roundTo = (v: Vec3): Vec3 => v.map((x) => Math.round(x) || 0) as unknown as Vec3;
let starTable: { steps: Map<number, readonly [string, number]>; ends: Map<number, number> } | null = null;
const starBits = (points: ReadonlyMap<string, Vec3>): number => EDGES.reduce((bits, e, i) => (dot(points.get(at(e).join())!, at(e[0])) > 0.5 ? bits | (1 << i) : bits), 0);
/** From every way the cut sides can lie, the first turn of a shortest way to one in which two opposite faces show eight of them. */
function starWays() {
  if (starTable) return starTable;
  const steps = new Map<number, readonly [string, number]>();
  const ends = new Map<number, number>();
  const turns = SIDES.flatMap((name, i) => [1, 2, 3].map((k) => ({ name, k, n: CUBE[i], back: axisAngleMat3(CUBE[i], (k * Math.PI) / 2) })));
  let edge: number[] = [];
  for (let bits = 0; bits < 4096; bits++) {
    const axis = [0, 1, 2].find((a) => EDGES.every((e, i) => at(e)[a] === 0 || Math.abs(at(bits & (1 << i) ? e[0] : e[1])[a]) > 0));
    if (axis === undefined) continue;
    ends.set(bits, axis);
    edge.push(bits);
  }
  const seen = new Set(edge);
  while (edge.length) {
    const next: number[] = [];
    for (const bits of edge) {
      const now = new Map(EDGES.map((e, i) => [at(e).join(), at(bits & (1 << i) ? e[0] : e[1])]));
      for (const { name, k, n, back } of turns) {
        // Before the turn: what it brings here lay a turn back.
        const was = new Map([...now].map(([p, v]): [string, Vec3] => {
          const place = p.split(',').map(Number) as unknown as Vec3;
          return dot(place, n) > 0.5 ? [roundTo(mat3Vec(back, place)).join(), roundTo(mat3Vec(back, v))] : [p, v];
        }));
        const key = starBits(was);
        if (seen.has(key)) continue;
        seen.add(key);
        steps.set(key, [name, k]);
        next.push(key);
      }
    }
    edge = next;
  }
  return (starTable = { steps, ends });
}

/** Turns the layers until two opposite faces have only cut edges, and there swaps corners with 45° turns, keeping the cube. */
function openStars(state: State, rng: () => number): string {
  const { pieces } = state.model;
  const out: string[] = [];
  const st = state.clone();
  const make = (text: string) => {
    for (const t of parseTurns(state.model, text)) if (!st.apply(t)) throw new Error(`${text} is blocked`);
    out.push(text);
  };
  const { steps, ends } = starWays();
  const whole = pieces.flatMap((p, i) => (p.sites.length === 2 ? [{ i, name: EDGES.find((e) => dot(axisOf(e), normalize(p.center)) > 0.97)! }] : []));
  for (;;) {
    const bits = starBits(new Map(whole.map(({ i, name }) => [roundTo(mat3Vec(st.matrix(i), at(name))).join(), roundTo(mat3Vec(st.matrix(i), cutSide(name)))])));
    const step = steps.get(bits);
    if (!step) {
      const axis = ends.get(bits)!;
      const [up, down] = [SIDES[2 * axis], SIDES[2 * axis + 1]];
      const beside = SIDES.filter((_, i) => i >> 1 !== axis);
      const any = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
      for (let k = 0; k < 5; k++) {
        const [a, b] = [any(['', "'"]), any(['', "'"])];
        const other = (x: string) => (x ? '' : "'");
        make(`${up}h${a} ${down}h${b} ${any(beside)}2 ${up}h${any([a, other(a)])} ${down}h${any([b, other(b)])} ${any(beside)}2 ${any([up, down])}${any(['', "'"])}`);
      }
      return out.join(' ');
    }
    make(step[0] + ['', '', '2', "'"][step[1]]);
  }
}

const octoStar = (): Rest => {
  const { cut, border } = FIT.octoStar;
  const layers = CUBE.map((n) => plane(n, cut));
  // In each outer layer eight cuts stand round the face: the four of the layers beside it and the same turned by 45°. The
  // second four are in the centre and in two of the four edges; the other two have theirs from their other side.
  const slants = CUBE.flatMap((_, i) => {
    const [a, b] = [CUBE[(i - (i % 2) + 2) % 6], CUBE[(i - (i % 2) + 4) % 6]];
    return [add(a, b), add(a, neg(b)), add(neg(a), b), add(neg(a), neg(b))].map((v) => ({ i, s: plane(v, cut) }));
  });
  /** The faces beside which a face's edges are whole. */
  const plain = (i: number) => (i - (i % 2) + 4) % 6;
  return {
    ...base,
    cuts: [...layers, ...slants.map((x) => x.s)],
    within: Object.fromEntries(slants.map(({ i }, k) => [6 + k, (sides: readonly Side[]) => sides[i] > 0 && sides[plain(i)] < 0 && sides[plain(i) + 1] < 0])),
    grips: [
      ...SIDES.map((name, i): Grip => ({ name, label: `the ${name} layer`, group: 'Layers', axis: CUBE[i], region: [[layers[i], 1]], degrees: 90, rank: 1 })),
      ...SIDES.map((name, i): Grip => ({ name: `${name}h`, label: `the ${name} layer by 45°`, group: 'Eighth turns', axis: CUBE[i], region: [[layers[i], 1]], degrees: 45 })),
    ],
    name: 'Pitcher Octo-Star Cube',
    kind: 'Octo-Star Cube',
    meta: "David Pitcher · Calvin's Puzzle · changes shape",
    about: 'A 3x3x3 whose faces also stop half-way, after 45°. The lines of an eight-pointed star cut every centre, and each edge on one of its two sides. A layer that has turned by 45° sets the four beside it free only if all four of its edges show their cut side. Then corners trade places with parts of edges, and the cube grows points.',
    body: solid(CUBE, SIX),
    colors: [green, blue, '#f0641e', red, yellow, white],
    look: { ...TILES, border, corner: 0.02, round: 0.018 },
    scramble: 60,
    recipe: { group: rotations(true), stages: [1, 2, 3].flatMap((): Stage[] => [{ groups: ['Layers'], turns: 10 }, { groups: [], turns: 0, first: openStars }]), walk: 40 },
    example: "U Rh F2 Uh'",
    legend: '<code>U</code> turns a layer by a quarter, <code>Uh</code> by half as much.',
    fine: true,
  };
};

const pentacle = (): Rest => {
  const { r, border } = FIT.pentacle;
  // The five lines of a star with its points on the circle; the layers are cut where one of them lies.
  const near = r * Math.cos((72 * Math.PI) / 180);
  const discs = CUBE.map((n) => disc(n, r, 0.72));
  const layers = CUBE.map((n) => plane(n, near));
  const ups = [Y, Y, neg(Z), Z, Y, Y];
  const stars = CUBE.flatMap((n, i) => Array.from({ length: 5 }, (_, k) => {
    const m = axisAngleMat3(n, (k * 72 * Math.PI) / 180);
    const u = ups[i];
    return { i, s: plane([m[0] * u[0] + m[1] * u[1] + m[2] * u[2], m[3] * u[0] + m[4] * u[1] + m[5] * u[2], m[6] * u[0] + m[7] * u[1] + m[8] * u[2]], near) };
  }));
  return {
    ...base,
    cuts: [...discs, ...layers, ...stars.map((x) => x.s)],
    within: {
      ...Object.fromEntries(layers.map((_, i) => [6 + i, (sides: readonly Side[]) => SIX.every((j) => sides[j] < 0)])),
      ...Object.fromEntries(stars.map(({ i }, k) => [12 + k, (sides: readonly Side[]) => sides[i] > 0])),
    },
    grips: [
      ...SIDES.map((name, i): Grip => ({ name, label: `the ${name} layer`, group: 'Layers', axis: CUBE[i], region: [[layers[i], 1]], degrees: 90 })),
      ...SIDES.map((name, i): Grip => ({ name: `${name}o`, label: `the ${name} disc`, group: 'Discs', axis: CUBE[i], region: [[discs[i], 1]], degrees: 18, rank: 1 })),
    ],
    name: 'QiYi Pentacle Cube',
    kind: 'Pentacle Cube',
    meta: 'QiYi · MoFangGe · Yukang Wu',
    about: 'A 3x3x3 with a five-pointed star in a disc on every face. The discs turn freely. A layer turns only when each of the four discs beside it has one of its star’s lines on the cut, and then it takes the parts of the stars beyond that line along.',
    body: solid(CUBE, SIX),
    colors: [blue, green, orange, '#d8232a', white, yellow],
    look: { ...TILES, border, corner: 0.025, round: 0.018 },
    scramble: 60,
    recipe: { group: rotations(true), stages: [{ groups: ['Layers'], turns: 36, align: 'Discs' }, { groups: ['Discs'], turns: 6 }] },
    example: "U Fo2 U' Fo",
    legend: '<code>U</code> turns a layer by a quarter, <code>Uo</code> the disc in it by 18°, a quarter of the way from one line of the star to the next.',
    fine: true,
  };
};

/** The corners that move on the 4-Corner cubes, and for each the three balls round it: one towards every face it lies on. */
const MOVING = ['UFL', 'UBR', 'DFR', 'DBL'];
function balls(c: number, r: number): { cuts: Surf[]; grips: Grip[] } {
  const cuts: Surf[] = [];
  const grips: Grip[] = [];
  for (const corner of MOVING) {
    for (const k of [0, 1, 2]) {
      const main = corner[k];
      const name = main + corner.replace(main, '');
      const v = add(at(corner), scale(at(main), 2));
      cuts.push(ball(scale(v, c), r));
      grips.push({ name, label: `the ${name} layer`, group: 'Layers', axis: normalize(v), region: [[cuts[cuts.length - 1], -1]], degrees: 0 });
    }
  }
  return { cuts, grips };
}

const fourCorner = (): Rest => {
  const { c, r, border } = FIT.fourCorner;
  return {
    ...base, ...balls(c, r),
    name: 'LanLan Pitcher 4-Corner Cube',
    kind: '4-Corner Cube',
    meta: 'LanLan · David Pitcher · changes shape',
    about: 'Only every other corner of this cube can move; the four between them belong to the core. Each moving corner lies in three layers that lean towards its three faces. Their turns are no simple parts of a circle: a layer stops where its cuts meet those of another, and most stops leave the cube out of shape and other layers locked.',
    body: solid(CUBE, SIX),
    colors: ['#e8623a', orange, '#6a9fe0', green, yellow, white],
    look: { ...TILES, border, corner: 0.03, round: 0.025 },
    scramble: 110,
    recipe: {
      group: rotations(false),
      // Two turns make room, four cycle three pieces, two lead back: once three middles, once three edges with three corners.
      algorithms: { list: ['UFL2- DBL2- LUF- LDB- LUF+ LDB+ DBL2+ UFL2+', 'UFL2- RDF2+ UBR2- RUB+ UBR+ RUB2- RDF2- UFL2+'], rounds: 12 },
      walk: 30,
    },
    example: 'UFL+ FUL+ UFL- FUL-',
    legend: '<code>UFL</code>, <code>FUL</code> and <code>LUF</code> are the three layers of the UFL corner: the first letter is the face that a layer leans towards.',
    fine: true,
  };
};

const fourCorners = (): Rest => {
  const { c, r, c2, r2, border } = FIT.fourCorners;
  const twelve = balls(c, r);
  const four = corners(FOUR, (a) => ball(scale(a, c2 / S3), r2), 'Corners');
  return {
    ...base,
    cuts: [...twelve.cuts, ...four.cuts],
    grips: [...twelve.grips, ...four.grips.map((g) => ({ ...g, rank: 1 }))],
    name: 'LanLan 4-Corners Cube',
    kind: '4-Corner Cube',
    meta: 'LanLan · David Pitcher’s 4+4 Corners Cube · changes shape',
    about: 'The Pitcher 4-Corner Cube with four cuts more, so that the other four corners turn as well, by plain thirds. They swap parts of the edges and wings between faces, while the twelve leaning layers still jumble, stop at odd angles and lock each other.',
    body: solid(CUBE, SIX),
    colors: ['#2f9f57', blue, '#f0935a', red, '#f0e01f', white],
    look: { ...TILES, border, corner: 0.025, round: 0.022 },
    scramble: 120,
    recipe: {
      group: rotations(false),
      // As on the 4-Corner Cube, and two more in which a plain corner turns while a layer stands open.
      algorithms: { list: ['UFL2- DBL2- LUF- LDB- LUF+ LDB+ DBL2+ UFL2+', 'UFL2- RDF2+ UBR2- RUB+ UBR+ RUB2- RDF2- UFL2+', "UFL2- UBL' UBL' UFL2+ UBL UFL2- UBL UFL2+", "UFL2- UBL LDB2+ DFL LDB2- DFL' UBL' UFL2+"], rounds: 14 },
      stages: [{ groups: ['Corners'], turns: 6 }],
      walk: 30,
    },
    example: "UFR UFL+ FUL+ UFL- FUL- UFR'",
    legend: '<code>UFR</code> <code>UBL</code> <code>DFL</code> <code>DBR</code> turn corners by thirds; <code>UFL</code>, <code>FUL</code> and <code>LUF</code> are the three layers of the UFL corner: the first letter is the face that a layer leans towards.',
    fine: true,
  };
};

export const CUBES2 = {
  'mf8-unicorn-cube': unicorn,
  'aj-bubble-skewb': bubble,
  'mfjs-maple-leaf-skewb': maple,
  'mfjs-double-skewb': double,
  'ze-domino-skewb': domino,
  'ze-circle-compy': compy,
  'lanlan-4-corners': fourCorners,
  'pitcher-4-corner': fourCorner,
  'pitcher-octo-star': octoStar,
  'qiyi-pentacle': pentacle,
} satisfies Record<string, () => Rest>;
