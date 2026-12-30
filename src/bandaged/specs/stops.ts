/** More 3×3×3s with stops: TomZ's mixed cubes, Evgeniy's road cubes and the Latch Cube with four latch faces. */

import { dot, mat3Vec } from '../../puzzle/vec';
import type { P2 } from '../geom';
import { type Cell, CUBE_VIEWS, FACES, type FaceId, type GridPiece, NORMAL, faceGrips } from '../grids';
import type { Art, Piece, Tile } from '../spec';
import { type Draft, STICKERS } from './common';
import { FREE, constrained, disc, latches, mean, three } from './rules';

/*
 * Scrambles: algorithms found by tools/bandaged/algs.gen.ts on this engine, none is published. Each brings every stop, sign and
 * arrow back to where one stood and moves the colours on, so they follow in any order (as in specs/scrambles.ts). The Hybrid
 * mixes by turns alone.
 */
const PLAN = {
  mix1: { rounds: 10, algorithms: ["U D2 L D2' U' L'", "R U D B2 R B2' D' U' R2'", "B2 D2 B2' D2'", "U F B2 U' B2' F'", "R2 D2 B2 R2' B2' D2'", "L F B2 L' B2' F'", "R F B R' B' F'"] },
  mix2: { rounds: 10, algorithms: ["U2 D L D' U2' L'", "U3 D F3 R F3' D' U3' R'", "F2 U2 F2' U2'", "R F2 B R' B' F2'", "L F2 B L' B' F2'", "F2 B D B' F2' D'", "F3 B U3 B' F3' U3'"] },
  mix3: { rounds: 10, algorithms: ["F2 B2 D3 B2' F2' D3'", "L U2 D3 F2 L' F2' D3' U2'", "R2 B2 R2' B2'", "F B2 U B2' F' U'", "R F2 B2 R' B2' F2'", "D F2 B3 D' B3' F2'"] },
  edge: { rounds: 8, algorithms: ['L2 U2 D2 L D2 L U2', 'U2 D2 L2 D2 U2 L2', "U2 R L' D2 F D2 L R' U2", "R2 U2 D2 R' D2 R' U2"] },
  corner: { rounds: 11, algorithms: ["R' L' B F' D U", 'D2 U2 L2 R2', "R' L' B F D U", "R' L F' B D' U", "R' L' F B' D U", "R' L F B' D U'"] },
  belt: { rounds: 6, algorithms: ['L2 U2 L2 R2 U2 R2', "R D' R2 B' R D R' B2 R", "L U' L U' R2 D' F2 D L2 U2 R2", "L' D L' D R2 U F2 U' L2 D2 R2"] },
  latch: { rounds: 7, algorithms: ["R2 U3' R U3' R' D3 R D3", "F2 R2 L2 F2' L2' R2'", "F3 R2 L2' U2' D2 B3 L2' R2'", "L U2' B2' L R' B2 D2 L' R2'", "R' U2' D2 F2 R2 L2' F2' L R2'", "R2 L2 B U' D2 U' L2' R2 F"] },
};

/*
 * The colours of TomZ's cubes are U blue, R red, F white, D green, L orange, B yellow. The mixes stop the three faces round the
 * white-orange-blue corner (F, L, U) at one angle and the three round the yellow-red-green corner (B, R, D) at another.
 */
const mixed = (near: number, far: number): Record<FaceId, number> => ({ U: near, F: near, L: near, R: far, B: far, D: far });
const corners = (near: string, far: string) => `the faces round the white, orange and blue corner stop after ${near}, those round the yellow, red and green corner after ${far}`;

export const mix1 = (): Draft => ({ ...constrained('Mix I', mixed(90, 180), `TomZ's 3×3×3 with two kinds of stops: ${corners('a quarter turn', 'half a turn')}. The groove in each centre is as long as its face can go.`), scramble: PLAN.mix1 });
export const mix2 = (): Draft => ({ ...constrained('Mix II', mixed(270, 90), `TomZ's 3×3×3 with two kinds of stops: ${corners('three quarters of a turn', 'a quarter turn')}. The groove in each centre is as long as its face can go.`), scramble: PLAN.mix2 });
export const mix3 = (): Draft => ({ ...constrained('Mix III', mixed(180, 270), `TomZ's 3×3×3 with two kinds of stops: ${corners('half a turn', 'three quarters of a turn')}. The groove in each centre is as long as its face can go.`), scramble: PLAN.mix3 });
export const hybrid180 = (): Draft => constrained('180 & 333 Hybrid', { U: 180, D: 180, R: FREE, F: FREE, L: FREE, B: FREE }, 'TomZ\'s cube that is half a plain 3×3×3: the blue and green faces stop after half a turn, as the grooves in their centres show, and the other four turn all the way round.');

/** The colours of the road cubes, U R F D L B, and the print on their signs. */
const ROAD = ['#ee6a2c', '#ecdd2f', '#0b84d6', '#c9202f', '#f3f3f0', '#1c9c66', '#26282c'];
/** A sign on the blue face: its place counted from the lower left, and whether its bar lies or stands. */
type Sign = readonly [x: 0 | 1 | 2, y: 0 | 1 | 2, bar: '—' | '|'];

function road(title: string, signs: readonly Sign[], about: string, scramble: Draft['scramble']): Draft {
  const pieces = three();
  const grips = faceGrips(0.5);
  const cell = ([x, y]: Sign): Cell => [x, y, 2];
  const sign = (p: GridPiece) => signs.find((s) => cell(s).join() === p.own[0].join());
  const where = pieces.flatMap((p, i) => (sign(p) ? [i] : []));
  return {
    name: title, kind: 'Constrained 3×3×3', meta: '3×3×3', about,
    colors: ROAD, look: { ...STICKERS, border: 0.09 }, grips,
    pieces: pieces.map((p): Piece => {
      const s = sign(p);
      const tiles: Tile[] = [];
      const arts: Art[] = [];
      for (const t of p.tiles) {
        if (!s || FACES[t.color] !== 'F') {
          tiles.push(t);
          continue;
        }
        const [x, y] = mean(t.outline);
        tiles.push({ ...t, exact: true, outline: disc(0.4).map(([a, b]): P2 => [a + x, b + y]) });
        const [w, h] = s[2] === '—' ? [0.29, 0.1] : [0.1, 0.29];
        arts.push({ plane: t.plane, outline: [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]): P2 => [x + a, y + b]), color: 6, layer: 1 });
      }
      return { ...p, tiles, arts };
    }),
    // A sign is printed on the face of the piece that points to the front when solved.
    trace: (i) => (where.includes(i) ? [NORMAL.F] : []),
    rule: (state, grip) => (where.some((i) => dot(mat3Vec(state.motion(i).r, NORMAL.F), grips[grip].axis) > 0.5) ? `${grips[grip].name} shows a no-entry sign` : null),
    example: "U B U' B'", views: CUBE_VIEWS, scramble,
  };
}

const CORNER_SIGNS: readonly Sign[] = [[0, 2, '—'], [2, 2, '|'], [0, 0, '|'], [2, 0, '—']];
const EDGE_SIGNS: readonly Sign[] = [[1, 2, '—'], [0, 1, '|'], [2, 1, '|'], [1, 0, '—']];
const BELT_SIGNS: readonly Sign[] = [...CORNER_SIGNS, ...EDGE_SIGNS].map(([x, y]): Sign => [x, y, '—']);

const ROADS = 'A face that shows a sign is locked, so the signs have to be led round the roads that are still open.';
export const edgeRoad = (): Draft => road('Evgeniy Edge-Road Bandage Cube', EDGE_SIGNS, `Evgeniy Grigoriev's cube with a no-entry sign on each of the four edges of the blue face. ${ROADS}`, PLAN.edge);
export const cornerRoad = (): Draft => road('Evgeniy Corner-Road Bandage Cube', CORNER_SIGNS, `Evgeniy Grigoriev's cube with a no-entry sign on each of the four corners of the blue face. ${ROADS}`, PLAN.corner);
export const beltRoad = (): Draft => road('Evgeniy Belt-Road Bandage Cube', BELT_SIGNS, `Evgeniy Grigoriev's cube with no-entry signs all round the centre of the blue face, eight of them. ${ROADS}`, PLAN.belt);

/** The arrows of the Latch Cube (specs/rules.ts) without the two on the blue face and the two on the green one. */
export const latchCube3 = (): Draft => ({
  ...latches([['U', 'F', -1], ['U', 'B', -1], ['B', 'L', -1], ['B', 'R', -1], ['F', 'L', 1], ['F', 'R', 1], ['D', 'F', 1], ['D', 'B', 1]], (f) => ('UB'.includes(f) ? 6 : 7), (f) => 8 + FACES.indexOf(f)),
  name: 'Okamoto Latch Cube III (4 Latch Faces)', kind: 'Constrained 3×3×3', meta: '3×3×3',
  about: 'The Latch Cube with latches on four faces: the green and blue faces carry no arrows. A face only turns the way the arrows on it point, turns freely without any, and is locked when they disagree. Undoing a turn means going on round.',
  colors: ['#e9e9e6', '#1f8fdc', '#d02a30', '#45484f', '#38a84a', '#f0d32a', '#17181b', '#f6f6f4', '#c9cacc', '#1a4f8c', '#b02026', '#202124', '#3b8632', '#c2ab30'],
  // Its body is blue.
  look: { ...STICKERS, plastic: '#1a2f8c' },
  example: "F3 L' U'", views: CUBE_VIEWS, scramble: PLAN.latch,
});
