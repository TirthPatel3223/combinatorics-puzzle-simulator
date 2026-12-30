/**
 * VeryPuzzle's balls with the axes of a cube: the Stingray (corners and edges), CORD (faces, corners and edges) and the two Crazy
 * Choppers (faces and edges). Every cut is a cone with its tip in the middle of the ball, so its size is one angle, and the maker
 * prints it on the puzzle's card. Where the numbers come from: docs/verypuzzle-cube-balls.md.
 */

import { CHOPPER_ALGORITHMS, CHOPPER_F1_ALGORITHMS } from '../algorithms';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../puzzle/vec';
import { type Draft, type Family, BLACK, CORNERS, CUBE_GROUP, CUBE_VIEWS, D, EDGES, FACES, at, cutsOf, grip, word } from '../kit';
import type { Cut, Grip, InkCell, Look, Side } from '../spec';
import { type Surf, ball, cone, plane } from '../surface';

/** Degrees from the axis to the cut: what the cards say ("C37.5O28RD22"), and the photos agree to a quarter of a degree. */
export const ANGLES = {
  stingray: { corner: 28, edge: 22 },
  cord: { face: 37.5, corner: 28, edge: 22 },
  chopper: { face: 39, edge: 39 },
} as const;
/** The pieces are hollow below this. */
const DEPTH = 0.55;

const out = (name: string): Vec3 => normalize(at(name));
const FACE_CUTS = (half: number) => FACES.map(({ n }) => cone(n, half));
const CORNER_CUTS = (half: number) => CORNERS.map((c) => cone(out(c), half));
const EDGE_CUTS = (half: number) => EDGES.map((e) => cone(out(e), half));

const faces = (cuts: readonly Surf[]): Grip[] => FACES.map(({ name, label, n }, i) => grip(name, `${label} face`, 'Faces', n, [[cuts[i], -1]], 90, 2));
const corners = (cuts: readonly Surf[]): Grip[] => CORNERS.map((c, i) => grip(c, `${word(c)} corner`, 'Corners', at(c), [[cuts[i], -1]], 120, 1));
const edges = (cuts: readonly Surf[]): Grip[] => EDGES.map((e, i) => grip(e, `${word(e)} edge`, 'Edges', at(e), [[cuts[i], -1]], 180, 1));

const BALL = { body: [{ s: ball([0, 0, 0], 1), color: 0 }], holes: [ball([0, 0, 0], DEPTH)], group: CUBE_GROUP, views: CUBE_VIEWS } as const;
const LOOK: Look = { plastic: BLACK, border: 0.027, corner: 0.02, round: 0.016, ridge: 0.016 };
type Sides = ReadonlyArray<readonly [s: Surf, side: Side]>;
/** Nearer to a than to b. */
const nearer = (a: Vec3, b: Vec3) => [plane(sub(a, b), 0), 1] as const;
/** Printed shapes: degrees from a point of the ball, y towards `up` and x to the right of it seen from outside. */
const drawnAt = (o: Vec3, up: Vec3, points: ReadonlyArray<readonly [number, number]>): Vec3[] => {
  const v = normalize(sub(up, scale(o, dot(up, o))));
  const u = cross(v, o);
  return points.map(([x, y]) => {
    const r = Math.hypot(x, y) * D;
    return r ? add(scale(o, Math.cos(r)), scale(add(scale(u, x), scale(v, y)), Math.sin(r) / Math.hypot(x, y))) : o;
  });
};

// --- Stingray: every face, corner by corner, is one of 24 fish. ---

/** Traced off a photo by tools/cubeballs/trace.py, from the corner towards the middle of the face: the fish with its tail, and the mark beside it. */
const FISH: ReadonlyArray<readonly [number, number]> = [
  [-8.1, 29.7], [-6.9, 29.7], [-4.1, 30.2], [-0.5, 30.4], [3.1, 30.1], [6.7, 29.5], [7.5, 29.6], [8.1, 30], [9.6, 32.7], [12.2, 36], [14.1, 37.9], [14.2, 38.4], [13.7, 38.8], [11.5, 40.4], [8.3, 42.5], [5.5, 44], [1.7, 45.5], [1.4, 46.7], [2.1, 49.7], [2.8, 51.6], [2.7, 51.9], [2.2, 52.4], [1.7, 52.3], [1.3, 52], [-0.3, 49.9], [-1.4, 48.1], [-2.2, 45.6], [-2.6, 45.3],
  [-5.1, 44.5], [-9.5, 42.4], [-13, 40.4], [-14.4, 39.4], [-14.7, 38.9], [-14.4, 38.1], [-12.9, 36.6], [-11.4, 34.6], [-8.9, 30.3],
];
const HALF_MARK: ReadonlyArray<readonly [number, number]> = [[0, 13.4], [2.6, 13.8], [3.4, 13.6], [3.5, 13.2], [3.1, 11.1], [3.2, 9.8], [3.6, 9], [4.3, 8.7], [4.9, 9], [5.1, 9.7], [4.6, 10.8], [4.5, 11.4], [4.8, 12.9], [4.7, 14], [4.1, 14.7], [3.1, 15], [0, 14.7]];
const MARK = [...HALF_MARK, ...HALF_MARK.slice(1, -1).reverse().map(([x, y]) => [-x, y] as const)];
/** How much the stickers beside a face narrow towards its middle. */
const TAPER = 0.055;

/** The fish of every face, by corner and face. Seen on the photos, but for those in `STINGRAY_GUESSED`. */
export const STINGRAY_COLORS: Record<string, string> = {
  'UFR U': '#ff8ecf', 'UFR F': '#1ba2e6', 'UFR R': '#b58acc', 'UFL U': '#ecb600', 'UFL F': '#17a090', 'UFL L': '#a99ba3', 'UBR U': '#5b42c4', 'UBR R': '#1f8a55', 'UBR B': '#c6ccd2',
  'UBL U': '#149ab8', 'UBL B': '#ea7a12', 'UBL L': '#e6e2cd', 'DFR F': '#e8de12', 'DFR R': '#e03a35', 'DFL F': '#d4552d',
  'DFR D': '#8fd12a', 'DFL D': '#d4149a', 'DFL L': '#7a4a2a', 'DBR D': '#8a1538', 'DBR B': '#1f2f7a', 'DBR R': '#f7b58a', 'DBL D': '#a8c8f5', 'DBL B': '#7b7a1c', 'DBL L': '#7fe0c8',
};
/** On the side no photo shows. */
export const STINGRAY_GUESSED: readonly string[] = ['DFR D', 'DFL D', 'DFL L', 'DBR D', 'DBR B', 'DBR R', 'DBL D', 'DBL B', 'DBL L'];

const stingray = (): Draft => {
  const { corner, edge } = ANGLES.stingray;
  const [cornerCuts, edgeCuts] = [CORNER_CUTS(corner), EDGE_CUTS(edge)];
  const names = CORNERS.flatMap((c) => [...c].map((f) => ({ c, f, key: `${c} ${f}` })));
  const ink = names.flatMap(({ c, f }, color): InkCell[] => {
    const [n, others] = [at(f), [...c].filter((x) => x !== f).map(at)];
    const kite: Sides = others.flatMap((o) => [[plane(o, 0), 1] as const, nearer(n, o)]);
    const [inCorner, notInCorner] = [[cornerCuts[CORNERS.indexOf(c)], -1] as const, [cornerCuts[CORNERS.indexOf(c)], 1] as const];
    const mine = EDGES.flatMap((e, i) => ([...e].every((x) => c.includes(x)) && e.includes(f) ? [{ i, g: at([...e].find((x) => x !== f)!) }] : []));
    const clear: Sides = mine.map(({ i }) => [edgeCuts[i], 1] as const);
    return [
      { face: 0, color, sides: [...kite, inCorner], drawn: kite },
      // The half of an edge piece beside the corner narrows towards the face.
      ...mine.map(({ i, g }): InkCell => {
        const along = others.find((o) => dot(o, g) === 0)!;
        return { face: 0, color, sides: [...kite, notInCorner, [edgeCuts[i], -1]], drawn: [...kite.filter(([s]) => s.kind === 'plane' && Math.abs(dot(s.n, along)) < 1e-9), [plane(sub(along, scale(sub(n, g), TAPER / Math.SQRT2)), 0), 1]] };
      }),
      { face: 0, color, sides: [...kite, notInCorner, ...clear], traced: drawnAt(out(c), n, FISH) },
      { face: 0, color: names.length, sides: [...kite, inCorner, ...clear], traced: drawnAt(out(c), n, MARK), level: 1 },
    ];
  });
  return {
    ...BALL, name: 'VeryPuzzle Stingray', kind: 'Ball', meta: 'VeryPuzzle · 2020', example: "UFR UF UFL' UF",
    about: 'A ball that turns round the eight corners and the twelve edges of a cube. The six black middles never move; round each of them swim four stingrays, 24 in all and each in its own colour.',
    colors: [...names.map(({ key }) => STINGRAY_COLORS[key]), BLACK], ink,
    // The last six cut nothing: they tell apart the six middles, which no other cut does.
    cuts: [...cutsOf(...cornerCuts, ...edgeCuts), ...FACES.map(({ n }): Cut => ({ s: cone(n, 45), within: [...cornerCuts, ...edgeCuts].map((_, i) => [i, 1] as const) }))],
    grips: [...corners(cornerCuts), ...edges(edgeCuts)], look: LOOK, scramble: 50,
  };
};

// --- CORD: faces, corners and edges all turn. ---

/** Traced the same way from the middle of an edge, y towards one of its faces: a quarter of the black bone in the middle. */
const HALF_BONE: ReadonlyArray<readonly [number, number]> = [[0, 1.68], [0.5, 1.72], [0.9, 1.95], [1.15, 2.35], [1.35, 2.8], [1.65, 3.08], [2, 3.16], [2.5, 2.95], [2.85, 2.6], [2.99, 2.2], [2.99, 0]];
const FAR_HALF = [...HALF_BONE].reverse();
const BONE = [...FAR_HALF, ...HALF_BONE.slice(1).map(([x, y]) => [-x, y] as const), ...FAR_HALF.slice(1).map(([x, y]) => [-x, -y] as const), ...HALF_BONE.slice(1, -1).map(([x, y]) => [x, -y] as const)];
/** By edge. Seen on the photos, but for those in `CORD_GUESSED`. */
export const CORD_COLORS: Record<string, string> = {
  UF: '#ff8c10', FR: '#8f1f46', DF: '#7b3fb5', FL: '#ab923a', UB: '#f3b0dc', UL: '#bdb6b8', UR: '#77879a', BL: '#4a801c', BR: '#1f459c', DB: '#f2c21a',
  DL: '#7a5540', DR: '#17a5b5',
};
/** One shows as a brown sliver on the rim of a photo, the other on none. */
export const CORD_GUESSED: readonly string[] = ['DL', 'DR'];
/** How wide the coloured frames round the black middles are. */
const FRAME = { face: 0.052, lens: 0.046 };
/** The black line where two colours meet: how much farther from it than from a groove a face's frame stays, and how much nearer the others come. */
const LINE = { face: 0.018, rest: -0.012 };

const cord = (): Draft => {
  const { face, corner, edge } = ANGLES.cord;
  const [faceCuts, cornerCuts, edgeCuts] = [FACE_CUTS(face), CORNER_CUTS(corner), EDGE_CUTS(edge)];
  const ink = EDGES.flatMap((e, color): InkCell[] => {
    const [f, g] = [...e].map(at);
    const h = cross(f, g);
    const partBy = (by: number): Sides => [f, g].flatMap((n) => [h, scale(h, -1)].map((o) => [plane(sub(n, o), by), 1] as const));
    const part = partBy(0);
    const own = edgeCuts[color];
    const ends = CORNERS.flatMap((c, i) => ([...e].every((x) => c.includes(x)) ? [cornerCuts[i]] : []));
    const sides = [...e].map((x) => faceCuts[FACES.findIndex(({ name }) => name === x)]);
    const cells: InkCell[] = [];
    // Within one of the faces or neither, within one of the corners or neither, within the edge or not.
    for (const inFace of [0, 1, -1]) {
      for (const inCorner of [0, 1, -1]) {
        for (const inEdge of [true, false]) {
          if (inFace < 0 && inCorner < 0 && !inEdge) continue;
          cells.push({
            face: 0, color, drawn: partBy(inFace >= 0 && inCorner < 0 && !inEdge ? LINE.face : LINE.rest),
            sides: [...part, ...sides.map((s, i) => [s, i === inFace ? -1 : 1] as const), ...ends.map((s, i) => [s, i === inCorner ? -1 : 1] as const), [own, inEdge ? -1 : 1]],
            ...(inFace >= 0 && inCorner < 0 ? { ring: inEdge ? FRAME.lens : FRAME.face } : {}),
          });
        }
      }
    }
    return [...cells, { face: 0, color: EDGES.length, sides: [...part, [own, -1], ...[...sides, ...ends].map((s) => [s, 1] as const)], traced: drawnAt(out(e), f, BONE), level: 1 }];
  });
  return {
    ...BALL, name: 'VeryPuzzle CORD V1.0', kind: 'Ball', meta: 'VeryPuzzle · 2020', example: "U UFR' UF R",
    about: 'A ball that turns round every axis of a cube: six faces, eight corners and twelve edges. The three kinds of layer overlap one another everywhere, so a single turn carries off parts of eight others. Each edge has a colour of its own.',
    colors: [...EDGES.map((e) => CORD_COLORS[e]), BLACK], ink,
    cuts: cutsOf(...faceCuts, ...cornerCuts, ...edgeCuts), grips: [...faces(faceCuts), ...corners(cornerCuts), ...edges(edgeCuts)],
    look: { ...LOOK, border: 0.02, corner: 0.012, round: 0.013, ridge: 0.013 }, scramble: 70,
  };
};

// --- Crazy Choppers: faces and edges, and the edges jumble. ---

/** By corner; the photos of the two show all eight. */
export const CHOPPER_COLORS: Record<string, string> = { UFR: '#d01f26', UFL: '#7a45c4', UBL: '#f6d40c', UBR: '#f29cc6', DFR: '#f78a10', DFL: '#62c41c', DBL: '#24438f', DBR: '#6b4238' };

/**
 * The two extra cuts of the F1 where two edges overlap. An edge turned by 70.53 degrees leaves the cut of its other neighbour, and
 * that of a face, lying across the overlap; from either edge they come out at the same place. Both show inside the face only.
 */
const extraCuts = (): Cut[] => {
  const { face, edge } = ANGLES.chopper;
  const cuts: Cut[] = [];
  EDGES.forEach((a, i) => EDGES.slice(0, i).forEach((b, j) => {
    const shared = FACES.findIndex(({ name }) => a.includes(name) && b.includes(name));
    if (shared < 0 || Math.abs(dot(at(a), at(b)) - 1) > 1e-9) return;
    const f = FACES[shared].n;
    const both = sub(add(at(a), at(b)), scale(f, 2));
    const within = [[6 + i, -1], [6 + j, -1], [shared, -1]] as const;
    cuts.push({ s: cone(normalize(sub(scale(f, 4), both)), edge), within }, { s: cone(normalize(add(f, scale(both, 2))), face), within });
  }));
  return cuts;
};

const chopper = (extra: readonly Cut[], d: Pick<Draft, 'name' | 'about' | 'algorithms' | 'rounds'>) => (): Draft => {
  const { face, edge } = ANGLES.chopper;
  const [faceCuts, edgeCuts] = [FACE_CUTS(face), EDGE_CUTS(edge)];
  return {
    ...BALL, kind: 'Ball', meta: 'VeryPuzzle · 2020', example: "U UF R UR'",
    colors: CORNERS.map((c) => CHOPPER_COLORS[c]),
    ink: CORNERS.map((c, color) => ({ face: 0, color, sides: [...c].map((x) => [plane(at(x), 0), 1] as const) })),
    cuts: [...cutsOf(...faceCuts, ...edgeCuts), ...extra], grips: [...faces(faceCuts), ...edges(edgeCuts)],
    look: { ...LOOK, border: 0.021, corner: 0.012 }, jumbles: true, scramble: 24, walk: 16, ...d,
  };
};

export const AXIS_BALLS: Family = {
  'verypuzzle-stingray': stingray,
  'verypuzzle-cord': cord,
  'verypuzzle-crazy-chopper': chopper([], {
    name: 'VeryPuzzle Crazy Chopper', algorithms: CHOPPER_ALGORITHMS, rounds: 8,
    about: 'A ball whose six faces and twelve edges turn, all cut equally deep. An edge also stops where its cuts line up with only some of the others, 70.5° round, and from there the shape of the pieces mixes. Each corner has a colour, and the small middles of the faces show four.',
  }),
  'verypuzzle-crazy-chopper-f1': chopper(extraCuts(), {
    name: 'VeryPuzzle Crazy Chopper F1', algorithms: CHOPPER_F1_ALGORITHMS, rounds: 7,
    about: 'The Crazy Chopper with two more cuts wherever two edges overlap on a face. They lie where an edge that stopped at 70.5° leaves the cuts of its neighbours, so fewer turns are blocked, and 48 more pieces come loose.',
  }),
};
