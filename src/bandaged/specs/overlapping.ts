/**
 * The other puzzles of Tony Fisher's Overlapping Cube family, made by Calvin's Puzzle. All of them are a 5×5×5 that mixes three
 * sets of parts: the long edges and the corners of the Overlapping Cube (the frame, as on a 4×4×4), its flat centres, and the
 * parts of a 5×5×5 ball. A frame edge fills half the gap of a missing middle edge, hollow behind so that the middle layer passes.
 */

import { roundedBallCell } from '../ball';
import type { Mesher } from '../geom';
import { cornersOf } from '../geom';
import { CUBE_VIEWS, type Cell, FACES, type FaceId, NORMAL, gridPieces } from '../grids';
import type { Piece } from '../spec';
import type { Vec3 } from '../../puzzle/vec';
import { type Draft, SOLID } from './common';
import { OVERLAP_LINE as LINE, layersIn, hollowEdge, outsideOnly, overlapGrips } from './joinedShapes';

type Part = 'frame' | 'flat' | 'ball';

/** Radius of the ball, where the cube's faces lie at 2. Fitted on ten photos: tools/bandaged/layover_overlapping.py, docs/tony-overlapping.md. */
export const BALL = 2.05;
/** Wedges in the hollow of a frame edge; here it is open to view. */
const WEDGES = 8;
const LOOK = { ...SOLID, plastic: '#1c1d20', radius: 0.05, gap: 0.006 };

const [GREEN, WHITE, YELLOW, ORANGE, RED, BLUE] = ['#2fc648', '#f2f0ec', '#f7dc12', '#fb8a1e', '#e5333a', '#1f7fd6'];

function family(partOf: (c: Cell) => Part, ball: number, color?: (f: FaceId, c: Cell) => number): Pick<Draft, 'pieces' | 'grips' | 'look' | 'views' | 'kind'> {
  const pieces = gridPieces({ at: [LINE, LINE, LINE], color, without: (c) => partOf(c) === 'frame' && layersIn(c) === 2 && c.includes(2) }).map((p): Piece => {
    const c = p.own[0];
    const n = layersIn(c);
    const part = partOf(c);
    const kind = n === 2 && c.includes(2) ? 'middle edge' : ['inside', 'centre', 'edge', 'corner'][n];
    const cells = p.cells.map(outsideOnly);
    const plain = { kind, tiles: [], cells, hidden: !n };
    if (!n) return plain;
    if (part === 'ball') {
      // Past the ball the box goes on, so that only the ball bounds it there.
      const lo = c.map((x) => (x === 0 ? -3 : LINE[x])) as unknown as Vec3;
      const hi = c.map((x) => (x === 4 ? 3 : LINE[x + 1])) as unknown as Vec3;
      return { ...plain, kind: `ball ${kind}`, ghost: true, solid: (m: Mesher, look) => roundedBallCell(m, lo, hi, ball, look) };
    }
    if (n !== 2) return plain;
    return { ...plain, cells: hollowEdge(c, WEDGES).cells, hull: cornersOf(p.cells[0]) };
  });
  return { kind: 'Overlapping cube family', pieces, grips: overlapGrips(), look: LOOK, views: CUBE_VIEWS };
}

const radius = (size?: string | null) => (size ? Number(size) : BALL);

/** Ball-in-Cube: the frame of the Overlapping Cube round the centres of a ball. */
export const ballInCube = (size?: string | null): Draft => ({
  ...family((c) => (layersIn(c) > 1 ? 'frame' : 'ball'), radius(size)),
  name: 'Tony Ball-in-Cube', meta: '4×4×4 frame round a 5×5×5 ball',
  about: 'Tony Fisher\'s ball inside a cube, made by Calvin\'s Puzzle. The corners and edges of a 4×4×4 stand round the nine centres that every side of a 5×5×5 ball has. It turns like the Overlapping Cube: a 5×5×5 without middle edges, whose narrow middle layers move centres only.',
  colors: [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW], example: 'M2 E2 S2',
});

/** V-Dome: a ball on a base one layer high. */
export const vDome = (size?: string | null): Draft => ({
  ...family((c) => (c[1] > 0 ? 'ball' : layersIn(c) > 1 ? 'frame' : 'flat'), radius(size)),
  name: 'Tony V-Dome Cube', meta: '5×5×5 ball on a 4×4×4 base',
  about: 'Tony Fisher\'s dome, made by Calvin\'s Puzzle: four layers of a 5×5×5 ball on a square base with the corners and edges of a 4×4×4. The base has no middle edges, so gaps wander round as you turn, and the shape changes with every side turn.',
  colors: [BLUE, RED, WHITE, GREEN, ORANGE, YELLOW], example: "R U R' U'",
});

const SIDES: readonly FaceId[] = ['F', 'R', 'B', 'L'];
/** The middle layer of the V-Robot is sold a quarter turn on: each side shows a bar in the colour of the side to its left. */
const eyes = (f: FaceId, c: Cell) => FACES.indexOf(c[1] === 2 && NORMAL[f][1] === 0 ? SIDES[(SIDES.indexOf(f) + 3) % 4] : f);
/** V-Robot: a cube whose top layer is the cap of a ball. */
export const vRobot = (size?: string | null): Draft => ({
  ...family((c) => (c[1] === 4 ? 'ball' : layersIn(c) > 1 ? 'frame' : 'flat'), radius(size), eyes),
  name: 'Tony V-Robot Cube', meta: '5×5×5 with a ball for a head',
  about: 'Tony Fisher\'s robot, made by Calvin\'s Puzzle: the top layer of a 5×5×5 ball on a body with 5×5×5 centres and the corners and edges of a 4×4×4. It is sold with the middle layer a quarter turn on, as eyes, and that counts as solved here; E\' gives it plain sides. Side turns change the shape.',
  colors: [GREEN, ORANGE, WHITE, BLUE, RED, YELLOW], example: "R E R' E'",
});

/** Trophy Infinity: a ball held by a base and four pillars. */
export const trophyInfinity = (size?: string | null): Draft => ({
  ...family((c) => (c[1] === 4 ? 'ball' : layersIn(c) > 1 ? 'frame' : c[1] === 0 ? 'flat' : 'ball'), radius(size)),
  name: 'Tony Trophy Infinity Cube', meta: '5×5×5 ball in a 4×4×4 stand',
  about: 'Tony Fisher\'s trophy, made by Calvin\'s Puzzle: a 5×5×5 ball in a stand of 4×4×4 corners and edges, with four pillars. Underneath, the nine centres are flat; turned to another side they stand out of the ball. Side turns change the shape.',
  colors: [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW], example: 'M2 E2 S2',
});
