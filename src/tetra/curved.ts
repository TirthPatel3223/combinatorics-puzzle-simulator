import { type Vec3, add, axisAngleMat3, dot, length, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { CURVED } from './config';
import { type Constraint, type Region, type RoundDef, columnsDistance, places, radial } from './round';
import { FACE_NORMALS, V } from './directions';

const FOUR = [0, 1, 2, 3] as const;
const inside = (region: Region): Constraint => ({ region, inside: true });
const outside = (region: Region): Constraint => ({ region, inside: false });
/** The face a point lies nearest to. */
const nearestFace = (p: Vec3): number => FOUR.reduce<number>((a, b) => (dot(FACE_NORMALS[b], p) > dot(FACE_NORMALS[a], p) + 1e-9 ? b : a), 0);

// ---------------------------------------------------------------- QiYi DuoMo Cube

/**
 * Every corner turns a cup round its axis: a flat floor and an upright round wall. A piece is known by the cups
 * it lies in: corners in one, edges in two (two petals joined inside), face centres in three.
 */
export function duomo(colours: readonly number[]): RoundDef {
  const { floor, wall } = CURVED.duomo;
  const cups = V.map((n): Region => ({ type: 'cup', n, r: wall, lo: floor }));
  const tetra = FACE_NORMALS.map((n): Constraint => ({ region: { type: 'half', n, d: 1 }, inside: true, outer: true }));
  const shell = (p: Vec3) => Math.max(...FACE_NORMALS.map((n) => dot(n, p) - 1));
  // Just outside all cups, at the middle of an edge, the two corners meet half way.
  const nearer = [1, 2, 3].map((j) => inside({ type: 'half', n: normalize(add(V[j], scale(V[0], -1))), d: 0 }));
  const F = FACE_NORMALS[3];
  return {
    axes: V,
    shell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => ({ type: 'lathe', n: V[['U', 'L', 'R', 'B'].indexOf(grip)], profile: [[0, floor], [wall - 0.004, floor], [wall, 0.93], [4, 0.93 + (4 - wall) / Math.SQRT2]] }),
    kinds: [
      { name: 'corner', parts: [...tetra, outside(cups[1]), outside(cups[2]), outside(cups[3]), ...nearer], at: places(V[0]), tiles: [1, 2, 3].map((f) => add(scale(FACE_NORMALS[f], 1), scale(V[0], 1.4))) },
      {
        name: 'edge', parts: [...tetra, inside(cups[0]), inside(cups[1]), outside(cups[2]), outside(cups[3])], at: places(normalize(add(V[0], V[1]))),
        // A petal on each of the two faces beside the edge.
        tiles: [2, 3].map((f) => add(FACE_NORMALS[f], scale(add(V[0], V[1]), 0.45))),
      },
      { name: 'centre', parts: [...tetra, inside(cups[0]), inside(cups[1]), inside(cups[2]), outside(cups[3])], at: places(F), tiles: [F] },
    ],
    core: 0.12,
    across: 2 * Math.sqrt(6),
  };
}


// ---------------------------------------------------------------- DianSheng Galaxy Carnation Tetrahedron

/**
 * A cone round every corner takes off a cap. Turned by 60 degrees round its corner, each of the three face cones
 * cuts a leaf out of it; after a turn by 60 degrees that leaf lies where the face cone is, and once all three
 * corners of a face have done so, the star in its middle turns together with three leaves.
 */
export function carnation(colours: readonly number[]): RoundDef {
  const { ball, discDeg, tip } = CURVED.carnation;
  const cap = Math.atan(Math.SQRT2);
  const balls = FACE_NORMALS.map((n) => ({ c: scale(n, 1 - ball), r: ball }));
  const shell = (p: Vec3) => Math.max(...balls.map((b) => length(sub(p, b.c)) - b.r));
  const outer = balls.map((b): Constraint => ({ region: { type: 'ball', ...b }, inside: true, outer: true }));
  // Deep inside, two face cones may not overlap: there the cut follows the cone they would touch along.
  const t = Math.tan((discDeg * Math.PI) / 180);
  const bend = -tip / (1 / t - Math.SQRT1_2);
  const profile: ReadonlyArray<readonly [number, number]> = [[0, 0], [bend, bend * Math.SQRT1_2], [4, 4 / t + tip]];
  const disc = (n: Vec3): Region => ({ type: 'lathe', n, profile });
  const caps = V.map((n): Region => ({ type: 'cone', n, angle: cap }));
  const click = axisAngleMat3(V[0], Math.PI / 3);
  const turned = [1, 2, 3].map((f) => mat3Vec(click, FACE_NORMALS[f]));
  const core = 0.42;
  const hollow = outside({ type: 'ball', c: [0, 0, 0], r: core });
  const leaf = turned[0];
  const F = FACE_NORMALS[3];
  // The two faces that share the edge a leaf lies on.
  const beside = [1, 2, 3].sort((a, b) => dot(FACE_NORMALS[b], leaf) - dot(FACE_NORMALS[a], leaf)).slice(0, 2);
  return {
    axes: V,
    shell,
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => {
      const k = ['U', 'L', 'R', 'B'].indexOf(grip[0]);
      return grip.endsWith('o') ? disc(FACE_NORMALS[k]) : caps[k];
    },
    kinds: [
      { name: 'corner', parts: [...outer, inside(caps[0]), ...turned.map((n) => outside(disc(n))), hollow], at: places(V[0]), tiles: [1, 2, 3].map((f) => add(FACE_NORMALS[f], scale(V[0], 1.4))) },
      { name: 'leaf', parts: [...outer, inside(caps[0]), inside(disc(leaf)), hollow], at: places(normalize(add(V[0], scale(leaf, 1.3)))), tiles: beside.map((f) => add(add(leaf, scale(V[0], 0.75)), scale(FACE_NORMALS[f], 0.4))) },
      { name: 'star', parts: [...outer, ...caps.map(outside), inside(disc(F)), hollow], at: places(F), tiles: [F] },
    ],
    core,
    across: 2 * Math.SQRT2 * 1.5,
  };
}

// ---------------------------------------------------------------- ShengShou Q-Platypus V3

/**
 * Four columns along the corner axes. A column turns by 60 degrees above the ring cut round it. A face layer is
 * everything beyond one lathed cut round the face's axis: the body side and a slice of three columns; the cut
 * crosses the end of a column in a straight line, and with its copies 60 degrees on they draw a hexagram there.
 */
export function platypus(sides: readonly number[], ends: readonly number[]): RoundDef {
  const { height: h, ring, blend, lift, button } = CURVED.platypus;
  const flow = (p: Vec3) => columnsDistance(p, V, 1, h, blend);
  // Two face cuts touch in the saddle between two columns.
  const saddle = normalize(add(V[0], V[1]));
  let [lo, hi] = [0.5, 3];
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (flow(scale(saddle, m)) < 0) lo = m;
    else hi = m;
  }
  const inner = lo * Math.sqrt(2 / 3);
  // At the end of a column the cut runs through two points of its rim, 120 degrees apart, and so stays at one height.
  const z = h / 3 + Math.SQRT2 / 3;
  const outerR = Math.sqrt(h * h + 1 - z * z);
  const cut = (n: Vec3, down = 0): Region => ({
    type: 'lathe', n,
    profile: [[0, -down], [inner, inner * Math.SQRT1_2 - down], [(inner + outerR) / 2, (inner * Math.SQRT1_2 + z) / 2 + lift - down], [outerR, z - down], [4, z - down]],
  });
  const click = axisAngleMat3(V[0], Math.PI / 3);
  // The six cuts across the top column: faces L, F, R and the same turned by 60 degrees, in order round the column.
  const around = [2, 3, 1].flatMap((f) => [FACE_NORMALS[f], mat3Vec(click, FACE_NORMALS[f])]);
  const column: Constraint[] = [
    { region: { type: 'cup', n: V[0], r: 1, lo: -5 }, inside: true, outer: true },
    { region: { type: 'half', n: V[0], d: h }, inside: true, outer: true },
    outside({ type: 'half', n: V[0], d: ring }),
  ];
  const six = [0, 1, 2, 3, 4, 5].map((i) => axisAngleMat3(V[0], (i * Math.PI) / 3));
  const flat = (n: Vec3) => normalize(add(n, scale(V[0], -dot(n, V[0]))));
  const F = FACE_NORMALS[3];
  const between = normalize(add(flat(around[0]), flat(around[1])));
  const end = (n: Vec3, r: number) => add(scale(V[0], h), scale(n, r));
  const core = 0.8;
  return {
    axes: V,
    shell: flow,
    colourAt: (p) => {
      const k = FOUR.reduce<number>((a, b) => (dot(V[b], p) > dot(V[a], p) ? b : a), 0);
      return h - dot(V[k], p) <= 1 - radial(p, V[k]) ? ends[k] : sides[nearestFace(p)];
    },
    // A slice of a column has the colour of its end, and that of its side round the rim.
    plastic: (tiles) => {
      const colours = tiles.map((t) => {
        const k = FOUR.reduce<number>((a, b) => (dot(V[b], t) > dot(V[a], t) ? b : a), 0);
        const end = dot(V[k], t) > h - 1e-6;
        return { k, end, colour: end ? ends[k] : sides[nearestFace(t)] };
      });
      const [{ k }] = colours;
      const depth = (p: Vec3) => h - dot(V[k], p) - (1 - radial(p, V[k]));
      const both = colours.length > 1;
      return { seams: both ? [depth] : [], colourAt: (p) => (both ? colours.find((c) => c.end === depth(p) <= 0)! : colours[0]).colour };
    },
    layer: (grip) => {
      const k = ['U', 'L', 'R', 'B'].indexOf(grip[0]);
      return grip.endsWith('o') ? cut(FACE_NORMALS[k]) : { type: 'cup', n: V[k], r: 3, lo: ring };
    },
    kinds: [
      { name: 'hub', parts: [...column, ...around.map((n) => outside(cut(n)))], at: places(V[0]), tiles: [scale(V[0], h)] },
      { name: 'tip', parts: [...column, inside(cut(around[0])), outside(cut(around[1])), outside(cut(around[5]))], at: places(end(flat(around[0]), 0.7), six), tiles: [end(flat(around[0]), 0.7)] },
      { name: 'rim', parts: [...column, inside(cut(around[0])), inside(cut(around[1]))], at: places(end(between, 0.8), six), tiles: [end(between, 0.8), add(scale(V[0], (h + ring) / 2), between)] },
      {
        name: 'body',
        parts: [
          { region: { type: 'columns', r: 1, h, blend }, inside: true, outer: true },
          ...V.map((n) => inside({ type: 'half', n, d: ring })),
          inside(cut(F, 0.03)),
          ...[0, 1, 2].map((j) => inside({ type: 'half', n: normalize(add(FACE_NORMALS[j], scale(F, -1))), d: 0 })),
          outside({ type: 'ball', c: [0, 0, 0], r: core }),
          outside({ type: 'tube', n: F, r: button, width: 0.002, lo: 0.95 }),
        ],
        at: places(F),
        tiles: [F],
      },
    ],
    core,
    across: 2 * Math.hypot(h, 1) * 0.95,
  };
}

// ---------------------------------------------------------------- HeShu Gear Pyraminx

/**
 * A Pyraminx whose corners and edges are gears. When a corner layer turns by 120 degrees, its three edge gears roll
 * over the 15 teeth of everything below: 5 teeth, so 5/6 of a turn each, and they drive the corner gear on by 5 of
 * its own 9 teeth, 8 of 9 altogether.
 */
export function gearPyraminx(colours: readonly number[]): RoundDef {
  const { body, corner, edge } = CURVED.gear;
  // The cones of a corner and an edge touch, with sines as 9 to 6.
  const apart = Math.acos(1 / Math.sqrt(3));
  const small = Math.atan(Math.sin(apart) / (1.5 + Math.cos(apart)));
  const big = apart - small;
  const ring = apart + small;
  const m = Math.sin(small) / 3;
  const between = (i: number, j: number) => normalize(add(V[i], V[j]));
  const e = between(0, 1);
  const F = FACE_NORMALS[3];
  const shape = { square: body.square, slim: body.slim, height: m * 1.1 };
  const cornerGear: Region = { type: 'gear', n: V[0], to: F, teeth: 9, mean: big - 0.05 * m - body.gap, ...shape };
  const edgeGear: Region = { type: 'gear', n: e, to: V[0], teeth: 6, mean: small - 0.05 * m - body.gap, ...shape };
  /** The layer of corner k down to the teeth of the parts below it: a gap at every edge, a tooth in the middle of a face. */
  const below = (k: number): Region => ({ type: 'gear', n: V[k], to: V[(k + 1) % 4], teeth: 15, mean: ring + 0.15 * m, height: m * 1.1, square: body.square, slim: 0 });
  // What a turning gear sweeps, and what passes over the fixed teeth.
  const sweep = (n: Vec3, a: number) => outside({ type: 'cone', n, angle: a + 1.15 * m });
  const above = (k: number) => inside({ type: 'cone', n: V[k], angle: ring - 1.15 * m });
  const tetra = FACE_NORMALS.map((n): Constraint => ({ region: { type: 'half', n, d: 1 }, inside: true, outer: true }));
  const core = 0.62;
  const hollow = outside({ type: 'ball', c: [0, 0, 0], r: core });
  return {
    axes: [],
    shell: (p) => Math.max(...FACE_NORMALS.map((n) => dot(n, p) - 1)),
    colourAt: (p) => colours[nearestFace(p)],
    layer: (grip) => ({ type: 'cone', n: V[['U', 'L', 'R', 'B'].indexOf(grip)], angle: ring }),
    kinds: [
      {
        name: 'corner', parts: [...tetra, inside(cornerGear), hollow], at: places(V[0]), stands: [scale(V[0], 1.5)],
        tiles: [1, 2, 3].map((f) => add(FACE_NORMALS[f], scale(V[0], 1.6))),
        sticker: { parts: [...tetra, inside({ ...cornerGear, ...corner })], rim: corner.rim },
        gear: { along: 8 / 3, spin: 0, axis: V[0] },
      },
      {
        name: 'edge', parts: [...tetra, inside(edgeGear), hollow], at: places(e), stands: [e],
        tiles: [2, 3].map((f) => add(scale(e, 1.6), scale(FACE_NORMALS[f], 0.2))),
        sticker: { parts: [...tetra, inside({ ...edgeGear, ...edge })], rim: edge.rim },
        gear: { along: 1, spin: -5 / 2, axis: e },
      },
      // The two bare parts in the middle of a face: three lumps on a corner's axis, two on an edge's.
      { name: 'bone', parts: [...tetra, above(0), sweep(V[0], big), ...[1, 2, 3].flatMap((k) => [sweep(between(0, k), small), outside(below(k))]), hollow], at: places(V[0]), stands: [scale(V[0], 0.7)], tiles: [], within: 0.6 },
      { name: 'wedge', parts: [...tetra, above(0), above(1), sweep(e, small), sweep(V[0], big), sweep(V[1], big), outside(below(2)), outside(below(3)), hollow], at: places(e), stands: [scale(e, 0.7)], tiles: [], within: 0.6 },
    ],
    core,
    coreColour: 0xbfc0bb,
    across: 2 * Math.sqrt(6),
  };
}
