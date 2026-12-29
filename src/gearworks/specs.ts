import { type Mat3, type Vec3, axisAngleMat3 } from '../puzzle/vec';
import { gearCube } from './gearcube';
import { JOINS, PATTERN, bandagedOrbit } from './halves';
import { GEARWORKS, type GearworkId } from './ids';
import type { Machine } from './machine';
import type { OutlineId } from './outlines';
import { orbit } from './orbit';
import { gearShift } from './shift';
import { timurCube } from './timur';

/** Lengths are in units of half a cube edge, or of the ball's radius for the ball. */
export interface Look {
  /** Sticker colours by the direction they face on the solved puzzle. */
  readonly colours: readonly (readonly [Vec3, number])[];
  /** Black between a sticker and the wall of its piece. */
  readonly rim: number;
  /** Black between a sticker and the edge of the cube. */
  readonly edge: number;
  /** Gears end at this distance from the middle; the dark core fills what is below. */
  readonly inner: number;
  /** Radius of the rounded edges. */
  readonly round: number;
  /** Units of the scene for one unit of the puzzle, so that it fills the view. */
  readonly scale: number;
}
export interface GearworkSpec {
  readonly id: GearworkId;
  readonly title: string;
  readonly maker: string;
  readonly mm: number;
  readonly meta: string;
  readonly about: string;
  readonly hint: string;
  readonly example: string;
  readonly machine: () => Machine;
  readonly look: Look;
  /** What the pieces are cut from. */
  readonly body:
    | { readonly kind: 'cones'; readonly corner: OutlineId; readonly edge: OutlineId; readonly centre: OutlineId; readonly bracket?: OutlineId; readonly middle?: OutlineId; readonly core?: Mat3; readonly plainStickers?: boolean }
    | { readonly kind: 'shift'; readonly large: OutlineId; readonly small: OutlineId; readonly ball?: boolean }
    | { readonly kind: 'timur' }
    | { readonly kind: 'geary' }
    | { readonly kind: 'orbit'; readonly towers: boolean; readonly halves?: boolean; readonly pattern?: number };
}

const C = { white: 0xf3f5f7, yellow: 0xf7d31c, red: 0xd0202c, orange: 0xf4711f, green: 0x13a04c, blue: 0x1758c9, sky: 0x1b9be3, lime: 0x4fae1a, rose: 0xe2324c };
type Name = keyof typeof C;
/** Front, back, up, down, right, left. */
const cube = (...n: readonly [Name, Name, Name, Name, Name, Name]): Look['colours'] =>
  ([[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]] as const).map((d, i) => [d, C[n[i]]] as const);

/** The mechanism of the Crazy Gear Cube against its cube. */
export const CRAZY_CORE: Mat3 = axisAngleMat3([1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)], Math.PI / 3);
const CLICK = 'Click a face to turn it clockwise, Shift-click or right-click to turn it back.';
const LOOK = { rim: 0.034, edge: 0.05, inner: 0.62, round: 0.02, scale: 1.1 };

const SPECS: Record<GearworkId, Omit<GearworkSpec, 'id' | 'title'>> = {
  'qiyi-speed-gear-cube': {
    maker: 'QiYi · Gear Cube by Oskar van Deventer', mm: 60, meta: '8 corners, 12 edge gears, 6 centres',
    about: 'Turn a face by half a turn and the middle layer next to it follows by a quarter, while its four edge gears roll on the corners of both sides by five of their six teeth. So after one turn those gears stand out of the cube, and only an even number of quarter turns of their layer can lay them flat again. 41,472 positions.',
    hint: CLICK, example: "R4 U2 R4' U2'",
    machine: () => gearCube({ teeth: 5 }),
    look: { ...LOOK, colours: cube('white', 'yellow', 'blue', 'green', 'red', 'orange') },
    body: { kind: 'cones', corner: 'speed.corner', edge: 'speed.edge', centre: 'speed.centre' },
  },
  'hellocube-gear-cube-extreme': {
    maker: 'HelloCube · Gear Cube Extreme by Oskar van Deventer', mm: 60, meta: '8 corners, 8 edge gears, 4 plain edges, 6 centres',
    about: 'A Gear Cube whose four middle edges have no gears. Top and bottom therefore turn alone and by 90°, which mixes far deeper; the four sides still turn by 180° and take the middle layer beside them along by 90°.',
    hint: CLICK, example: "R2 U R2' U'",
    machine: () => gearCube({ teeth: 5, plainMiddle: true, brackets: true }),
    look: { ...LOOK, colours: cube('red', 'orange', 'yellow', 'white', 'blue', 'green') },
    body: { kind: 'cones', corner: 'extreme.corner', edge: 'extreme.edge', centre: 'extreme.centre', bracket: 'extreme.bracket', middle: 'extreme.middle', plainStickers: true },
  },
  'qiyi-crazy-gear-cube': {
    maker: 'QiYi · MoFangGe', mm: 60, meta: '8 corners, 12 edge gears, 6 centres',
    about: 'The works of a Gear Cube, turned by 60° about a body diagonal and then cut to a cube again. All six faces show the same picture and no layer is parallel to a face. Its corners have fewer teeth than those of the Gear Cube: half a turn runs the edge gears by four teeth instead of five.',
    hint: 'The six turning axes lean out of the faces: switch on the names in the View card to see them. Click near one to turn its layer.', example: "R2 U2 R2' U2'",
    machine: () => gearCube({ teeth: 4, core: CRAZY_CORE, pointedCentres: true }),
    look: { ...LOOK, rim: 0.03, colours: cube('white', 'yellow', 'lime', 'blue', 'orange', 'rose') },
    body: { kind: 'cones', corner: 'crazy.corner', edge: 'crazy.edge', centre: 'crazy.centre', core: CRAZY_CORE },
  },
  'lanlan-geary-cube': {
    maker: 'LanLan · Oskar van Deventer', mm: 57, meta: '8 corners, 12 edges, 6 centres',
    about: 'It looks like a plain 3×3×3, but a gear train inside joins the layers: hold a middle layer and the two faces beside it always turn opposite ways. Seen from one face, the far face makes half a turn while the layer between makes a quarter. The gears themselves never show; the ring of teeth is printed on. 6,144 positions.',
    hint: CLICK, example: "R2 U2 F2'",
    machine: () => gearCube({ teeth: 0 }),
    look: { ...LOOK, rim: 0.045, colours: cube('white', 'yellow', 'green', 'blue', 'orange', 'red') },
    body: { kind: 'geary' },
  },
  'timur-gear-cube-extreme': {
    maker: "Timur Evbatyrov · Calvin's Puzzle", mm: 57, meta: '8 corner gears, 12 edge gears, 8 corner and 12 edge carriers',
    about: 'Eight corners turn by 120°. The three edge gears of a turning corner roll on the rest of the cube by seven of their eight teeth and drive the corner gear, which has nine, by seven teeth more than the turn itself. So one turn leaves the edges a tooth askew and the corner 40° out of place, and a corner is home only after nine turns. 708,478,846,604,293,402,578,124,800 positions.',
    hint: 'Click near a corner to turn it clockwise, Shift-click or right-click to turn it back. Keys 1 to 8 are the corners in the order of the buttons.', example: "UFR UFL' [UBR, DFR]",
    machine: timurCube,
    look: { ...LOOK, rim: 0.02, edge: 0.026, round: 0.014, scale: 0.92, colours: cube('white', 'yellow', 'orange', 'red', 'sky', 'green') },
    body: { kind: 'timur' },
  },
  'qiyi-2x2-gear-cube': {
    maker: 'QiYi · MoFangGe', mm: 57, meta: '4 large gears of 9 teeth, 4 small gears of 6',
    about: 'Eight corners that never leave their places. Closed, they all mesh and run together. Pull the cube apart along one of three axes and the four gears of one half turn alone. Large and small gears come home after nine and six teeth, so eighteen teeth bring any one turn back. 52,488 positions.',
    hint: 'Click a gear to run all eight, that one clockwise; Shift-click or right-click runs them back. The face buttons pull the cube apart.', example: "U3 R2' G4",
    machine: () => gearShift({ pull: 0.3 }),
    look: { ...LOOK, rim: 0.032, inner: 0.6, colours: cube('white', 'yellow', 'green', 'blue', 'orange', 'red') },
    body: { kind: 'shift', large: 'twocube.large', small: 'twocube.small' },
  },
  'qiyi-gear-ball': {
    maker: 'QiYi · MoFangGe', mm: 68, meta: '4 large gears of 9 teeth, 4 small gears of 6',
    about: 'The 2×2 of gears as a ball with four colours. Each small gear is of one colour and stands in the middle of that colour; each large one carries the three colours around it. The small gears look the same at every tooth, so only the large ones have to come home: 6,561 positions.',
    hint: 'Click a gear to run all eight, that one clockwise; Shift-click or right-click runs them back. The face buttons pull the ball apart.', example: "U3 R2' G4",
    machine: () => gearShift({ pull: 0.22, plainSmall: true }),
    look: { ...LOOK, rim: 0.03, inner: 0.48, round: 0.016, scale: 1.5, colours: [[[-1, 1, 1], C.yellow], [[1, 1, -1], 0x1f7fe0], [[1, -1, 1], 0x25b04a], [[-1, -1, -1], 0xe5452f]] },
    body: { kind: 'shift', large: 'ball.large', small: 'ball.small', ball: true },
  },
  'sam-gear-orbit-cube': {
    maker: "Sam · Calvin's Puzzle", mm: 57, meta: '26 pieces of a 3×3×3 and 96 quarters of discs',
    about: 'A 3×3×3 with four discs on every face, where the cuts cross. When a face turns by 90°, its four discs turn by another 90° in it, so each disc passes its quarters on and all 96 quarters travel over the cube.',
    hint: CLICK, example: "R U R' U'",
    machine: () => orbit(),
    look: { ...LOOK, rim: 0.053, edge: 0.052, inner: 0.4, colours: cube('white', 'yellow', 'orange', 'red', 'blue', 'green') },
    body: { kind: 'orbit', towers: false },
  },
  'sam-gear-orbit-city-cube': {
    maker: "Sam · Calvin's Puzzle", mm: 57, meta: '26 pieces of a 3×3×3, 80 quarters of discs, 8 halves of towers',
    about: 'The Gear Orbit with four towers in place of the discs of one face. A tower is split only once, so a half that stands across a cut blocks that turn. The slits always stay in line with the right and left faces, which therefore never lock; the other four lock while a tower stands on a face beside them.',
    hint: `${CLICK} Turns that a tower blocks are greyed out.`, example: "R2 U R2' U'",
    machine: () => orbit({ towers: 'U' }),
    look: { ...LOOK, rim: 0.053, edge: 0.052, inner: 0.4, scale: 0.98, colours: cube('white', 'yellow', 'orange', 'red', 'blue', 'green') },
    body: { kind: 'orbit', towers: true },
  },
  'sam-gear-orbit-bandaged-2': {
    maker: "Sam Jiang · Calvin's Puzzle", mm: 57, meta: '26 pieces of a 3×3×3, 64 quarters and 16 halves of discs',
    about: 'The Gear Orbit with the discs of the orange and the red face in halves instead of quarters. Halves always lie across the cuts of the white and the yellow face, so these two never turn. Blue and green lock everything else after a quarter turn and set it free after a half turn; orange and red turn by 90°.',
    hint: `${CLICK} Turns that a half disc blocks are greyed out; the white and the yellow face (F and B) never turn.`, example: "R2 U R2' U'",
    machine: () => bandagedOrbit(JOINS.two),
    look: { ...LOOK, rim: 0.053, edge: 0.05, inner: 0.4, colours: cube('white', 'yellow', 'orange', 'red', 'blue', 'green') },
    body: { kind: 'orbit', towers: false, halves: true, pattern: PATTERN },
  },
  'sam-gear-orbit-bandaged-4': {
    maker: "Sam Jiang · Calvin's Puzzle", mm: 57, meta: '26 pieces of a 3×3×3, 32 quarters and 32 halves of discs',
    about: 'The Gear Orbit with the discs of the white, green, yellow and blue face in halves instead of quarters. Halves always lie across the cuts of the orange and the red face, so these two never turn. Each of the other four locks its neighbours after a quarter turn and sets them free after a half turn.',
    hint: `${CLICK} Turns that a half disc blocks are greyed out; the orange and the red face (U and D) never turn.`, example: "R2 F2 R2' F2'",
    machine: () => bandagedOrbit(JOINS.four),
    look: { ...LOOK, rim: 0.053, edge: 0.05, inner: 0.4, colours: cube('white', 'yellow', 'orange', 'red', 'blue', 'green') },
    body: { kind: 'orbit', towers: false, halves: true, pattern: PATTERN },
  },
};

export const specOf = (id: GearworkId): GearworkSpec => ({ id, title: GEARWORKS.find((g) => g.id === id)!.title, ...SPECS[id] });
export const colourOf = (look: Look, n: Vec3): number => look.colours.reduce((a, b) => (dot(b[0], n) > dot(a[0], n) + 1e-9 ? b : a))[1];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const TIMING = { moveMs: 900, fastMoveMs: 480, scrambleMoveMs: 260 };
