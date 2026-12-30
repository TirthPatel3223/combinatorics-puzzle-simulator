import type { LibraryCategoryId } from '../ui/puzzleLibrary';

/** Words and pictures of the landing page. The pictures come from tools/landing/capture.mjs. */

export interface Demo {
  readonly name: string;
  /** Page query of the puzzle, without the leading "?". */
  readonly query: string;
  /** public/landing/<picture>.webp */
  readonly picture: string;
}

/** Puzzles the visitor can try in the hero. The first one is loaded with the page. */
export const DEMOS: readonly Demo[] = [
  { name: 'Megaminx', query: 'puzzle=megaminx', picture: 'megaminx' },
  { name: 'Geared Mixup', query: 'puzzle=geared-mixup', picture: 'geared-mixup' },
  { name: 'Pyraminx', query: 'puzzle=pyraminx', picture: 'pyraminx' },
  { name: 'Curvy Copter Plus', query: 'puzzle=curvy-copter-plus', picture: 'curvy-copter-plus' },
  { name: 'Square-1', query: 'puzzle=square-1', picture: 'square-1' },
  { name: 'Mosaic Cube', query: 'puzzle=lanlan-mosaic-cube', picture: 'lanlan-mosaic-cube' },
];

export interface Family {
  readonly category: LibraryCategoryId;
  readonly name: string;
  readonly text: string;
  readonly picture: string;
}

export interface FamilyGroup {
  readonly title: string;
  readonly families: readonly Family[];
}

/** One tile per library category, in the order of the library. */
export const FAMILY_GROUPS: readonly FamilyGroup[] = [
  {
    title: 'Layers that turn',
    families: [
      {
        category: 'cubes',
        name: 'N×N×N cubes',
        text: 'From the 2×2×2 to the 21×21×21, all cut into equal layers.',
        picture: 'cube-5x5x5',
      },
      {
        category: 'cuboids',
        name: 'Cuboids and prisms',
        text: 'Bricks, towers and flat puzzles, from the 1×1×2 to the 3×3×17.',
        picture: 'cuboid-3x5x7',
      },
      {
        category: 'crazy',
        name: 'Crazy and super puzzles',
        text: 'Circles in the faces that stay behind while the rest of the face turns round them.',
        picture: 'crazy-3x3-plus',
      },
      {
        category: 'mirrors',
        name: 'Mirrors and ghosts',
        text: 'One colour all over. You solve them by the shape of the pieces.',
        picture: 'mirror-blocks',
      },
      {
        category: 'shapemods',
        name: 'Cube shape mods',
        text: 'Fisher, axis and windmill cubes, stars and houses: you turn them like a cube, but they change shape.',
        picture: 'diansheng-galaxy-squished-4x4',
      },
      {
        category: 'bandaged',
        name: 'Bandaged and constrained',
        text: 'Cubies glued together, latches, stops and buttons: half of the work is getting a face free.',
        picture: 'evgeniy-fence-4x4',
      },
    ],
  },
  {
    title: 'Turns around a corner',
    families: [
      {
        category: 'skewbs',
        name: 'Skewbs',
        text: 'Every cut goes through the middle, so each turn moves half of the puzzle.',
        picture: 'qiyi-skewb',
      },
      {
        category: 'corners',
        name: 'Dino, Redi, Rex and Ivy cubes',
        text: 'Cubes where only the corners turn, along flat or round cuts.',
        picture: 'lanlan-mosaic-cube',
      },
      {
        category: 'pyraminxes',
        name: 'Pyraminxes and tetrahedra',
        text: 'Four corners or four faces that turn by a third.',
        picture: 'pyraminx',
      },
    ],
  },
  {
    title: 'Many axes',
    families: [
      {
        category: 'megaminxes',
        name: 'Megaminxes and Kilominxes',
        text: 'Twelve faces that turn by a fifth, from two layers to seventeen.',
        picture: 'megaminx',
      },
      {
        category: 'octahedra',
        name: 'Octahedra and Gem Cubes',
        text: 'Octahedra that turn by their faces, corners or edges, and DaYan’s Gem Cubes.',
        picture: 'fto',
      },
      {
        category: 'solids',
        name: 'Dodecahedra and icosahedra',
        text: 'Big solids whose corners or edges turn, and icosahedra with turning faces.',
        picture: 'petal-icosahedron',
      },
      {
        category: 'balls',
        name: 'Tuttminxes and puzzle balls',
        text: 'Footballs with twenty axes or more, up to sixty-two.',
        picture: 'verypuzzle-classical-tuttminx',
      },
      {
        category: 'edges',
        name: 'Copters and Clover Cubes',
        text: 'Helicopters and Curvy Copters, whose edges flip along straight or curved cuts.',
        picture: 'curvy-copter-plus',
      },
    ],
  },
  {
    title: 'Mixed and in-between turns',
    families: [
      {
        category: 'hybrids',
        name: 'Hybrids',
        text: 'Two puzzles in one, such as a 3×3×3 whose corners also turn like a Skewb’s.',
        picture: 'limcube-3x3-dreidel',
      },
      {
        category: 'bermuda',
        name: 'Bermuda puzzles',
        text: 'Triangles in the faces block some turns until they stand right.',
        picture: 'bermuda-cube',
      },
      {
        category: 'mixups',
        name: 'Mixup cubes',
        text: 'Layers can stop between quarter turns, so pieces of different kinds trade places.',
        picture: 'mixup-3x3',
      },
      {
        category: 'tilted',
        name: 'Tilted axes',
        text: 'The axes don’t line up with the faces, corners or edges. These are hard to picture.',
        picture: 'lanlan-andromeda-cube',
      },
    ],
  },
  {
    title: 'Built differently',
    families: [
      {
        category: 'gears',
        name: 'Gear puzzles',
        text: 'The pieces have teeth that mesh, so turning one part drives another.',
        picture: 'davids-gear-cube',
      },
      {
        category: 'square1',
        name: 'Square-1s and cheeses',
        text: 'Layers of uneven wedges and one slice, so a scramble changes the outline too.',
        picture: 'square-1',
      },
      {
        category: 'clocks',
        name: 'Clocks',
        text: 'No layers at all: dials on both sides, joined by gears that you connect with pins.',
        picture: 'cube4you-4x4-clock',
      },
      {
        category: 'joined',
        name: 'Siamese puzzles',
        text: 'Two or three puzzles that share a few pieces, so turning one swings the other round.',
        picture: '3x3-double-cube-1',
      },
      {
        category: 'circles',
        name: 'Crossing circles and rings',
        text: 'Flat discs and rings that cross and swap the pieces where they meet.',
        picture: 'geranium',
      },
    ],
  },
];

export interface PageNote {
  readonly title: string;
  readonly html: string;
  /** Where the letter sits on the picture of a puzzle page, in percent. */
  readonly x: number;
  readonly y: number;
}

/** Lettered notes on the picture of a puzzle page. */
export const PAGE_NOTES: readonly PageNote[] = [
  { title: 'The puzzle', html: 'Drag it to look around it, and click a piece to turn that part.', x: 22, y: 42 },
  {
    title: 'The library',
    html: 'The puzzle’s name opens the list of all the others. You can search it by name, size, maker or mechanism.',
    x: 21,
    y: 4.3,
  },
  {
    title: 'Turn buttons',
    html: 'Buttons for the moves, named in the puzzle’s own notation. The panel also lists the keys.',
    x: 67.4,
    y: 28,
  },
  {
    title: 'Scramble and reset',
    html: 'Scramble plays a sequence of real moves from solved and writes it down. The arrows undo and redo your own turns.',
    x: 67.4,
    y: 61.5,
  },
  {
    title: 'Algorithm',
    html: 'Type or paste moves and press Apply to watch them play. Your move list, three camera views and the turning speed are further down.',
    x: 67.4,
    y: 90,
  },
];

export interface ControlRow {
  readonly action: string;
  readonly mouse: string;
  readonly touch: string;
}

export const CONTROLS: readonly ControlRow[] = [
  { action: 'Look around', mouse: 'Drag, or swipe with two fingers on a trackpad', touch: 'Drag with one finger' },
  { action: 'Turn a part', mouse: 'Click a piece', touch: 'Tap a piece' },
  { action: 'Turn it the other way', mouse: '<kbd>Shift</kbd>-click or right-click', touch: 'Use the buttons marked ′' },
  { action: 'Zoom', mouse: '<kbd>Ctrl</kbd> and scroll, or pinch on a trackpad', touch: 'Pinch' },
  { action: 'Undo and redo', mouse: '<kbd>Ctrl</kbd> <kbd>Z</kbd> and <kbd>Ctrl</kbd> <kbd>Y</kbd>', touch: 'Use the arrow buttons' },
  { action: 'Open the library', mouse: '<kbd>/</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd>', touch: 'Tap the puzzle’s name' },
];

export const REPO_URL = 'https://github.com/TirthPatel3223/combinatorics-puzzle-simulator';
/** A new GitHub issue with the questions already in it. */
export const NEW_PUZZLE_URL = `${REPO_URL}/issues/new?${new URLSearchParams({
  title: 'Puzzle request: ',
  body: 'Name of the puzzle:\nMaker and version:\nLinks to photos or videos:\n',
}).toString().replaceAll('&', '&amp;')}`;
export const PLAYBOOK_URL = `${REPO_URL}/blob/main/docs/puzzle-webapp-playbook.md`;
export const SOLVER_URL = 'https://github.com/TirthPatel3223/deeprubik-ladder';
export const SCANNER_URL = 'https://puzzle-lens.vercel.app/';
export const SCANNER_REPO_URL = 'https://github.com/TirthPatel3223/puzzle-lens';
