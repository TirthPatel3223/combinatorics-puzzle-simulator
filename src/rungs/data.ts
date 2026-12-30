import { cubeOutline, cubeShape, drawnCoord } from '../cuboids/proportions';
import { ICOSA_PUZZLES } from '../icosa/ids';
import { PRISMS } from '../prisms/ids';
import { CLOCKS } from '../clocks/ids';
import { GEARWORKS } from '../gearworks/ids';
import { BANDAGED } from '../bandaged/ids';
import { GRID_MODS } from '../gridmods/ids';
import { SHAPE_MODS } from '../shapemods/ids';
import { REMOLD_IDS } from '../remold/ids';
import { ASSORTED } from '../assorted/ids';
import { ROUNDS } from '../rounds/ids';
import { CUBEMODS } from '../cubemods/ids';
import type { LibraryEntry } from '../ui/puzzleLibrary';
import type { PuzzleTabId } from '../ui/puzzleTabs';

/** Centre, outward normal and colour number of one sticker in the solved puzzle. */
export type StickerSpot = readonly [number, number, number, number, number, number, number];
/** A rigid motion: quaternion x y z w, then a shift. Motion 0 is "at home". */
export type Motion = readonly [number, number, number, number, number, number, number];

/** Pieces that can take each other's places. */
export interface PieceKind {
  /** What one of them is called, such as "edge". */
  readonly name: string;
  /** How many there are. */
  readonly n: number;
  /** Ways it can sit in one place. */
  readonly turns: number;
}

export interface Rung {
  /** For the cubes and the minxes: the rung of the shared ladder this is, such as "centre-x-0". Equal ones use one network. */
  readonly type?: string;
  /** The inner layers it is about, counted from the outside (the face itself is 1). The order matters. */
  readonly layers?: readonly number[];
  /** [kind, how many of its pieces this rung solves]. */
  readonly parts: readonly (readonly [number, number])[];
  readonly pieces: readonly number[];
  /** Pieces of later rungs that some move of this rung disturbs. */
  readonly touched: readonly number[];
  readonly method: 'table' | 'learned';
  /** log10 of the number of positions the rung has to tell apart. */
  readonly log10: number;
  /** Average turns, as estimated when the ladder was designed. */
  readonly moves: number;
  /** How many moves (single turns or sequences) the rung may use. */
  readonly actions: number;
  /** Where every piece is before the rung, as motion numbers. After it is the next rung's `before`. */
  readonly before: readonly number[];
  /** One of its moves, played on the solved puzzle. */
  readonly example: { readonly turns: number; readonly moved: number; readonly at: readonly number[] };
}

/** public/rungs/<puzzle>.json, written by tools/rungs/export_rungs.py. */
export interface Ladder {
  readonly format: 'rungs/1';
  readonly puzzle: string;
  readonly title: string;
  readonly moves: number;
  /** The rungs start from the solved shape; a scramble that changes the outline is brought back to it first. */
  readonly changesShape: boolean;
  readonly certified: boolean;
  readonly log10: number;
  /** The cubes, and the minxes, have one ladder for all their sizes: so many rungs, each used again for every layer. */
  readonly series?: { readonly shape: 'cube' | 'minx'; readonly order: number; readonly rungs: number };
  readonly kinds: readonly PieceKind[];
  readonly stickers: readonly (readonly StickerSpot[])[];
  /** Stickers that never move. */
  readonly fixed: readonly StickerSpot[];
  readonly kindOf: readonly number[];
  readonly motions: readonly Motion[];
  readonly rungs: readonly Rung[];
}

/** Puzzles that the solving pipeline knows by another name. */
const TAB_LADDERS: Partial<Record<PuzzleTabId, string>> = {
  'tangram-cube-extreme': 'tangram_extreme',
  'tangram-cube': 'tangram_original',
  'curvy-copter': 'curvy_copter_home',
  'curvy-copter-plus': 'curvy_copter_plus_home',
  'maltese-gear-cube': 'maltese',
  'davids-gear-cube': 'davids_gear',
  'mf8-skewby-copter-plus': 'skewby_copter_plus_home',
  'mf8-elite-skewb-cube': 'elite-skewb',
  'crazybad-4x4x5': 'cuboid-4x4x5-crazybad',
  megaminx: 'megaminx-faces',
};
const MIXUP_LADDERS: Readonly<Record<string, string>> = {
  '3x3-son-mum-v1': 'mf8-son-mum-cube-v1',
  'son-mum-v2': 'mf8-son-mum-v2',
  '4x4-son-mum-v1': 'mf8-son-mum-4x4-v1',
  '4x4-son-mum-v2': 'mf8-son-mum-4x4-v2',
  '4x4-son-mum-v3': 'mf8-son-mum-4x4-v3',
};

/** The name of a library puzzle's ladder file. */
export function ladderId(entry: Pick<LibraryEntry, 'tabId' | 'cuboidId' | 'gear3Id' | 'mixupId'>): string {
  if (entry.cuboidId) return `cuboid-${entry.cuboidId}`;
  if (entry.gear3Id) return entry.gear3Id;
  if (entry.mixupId) return MIXUP_LADDERS[entry.mixupId] ?? entry.mixupId;
  return TAB_LADDERS[entry.tabId] ?? entry.tabId;
}

/** Puzzles the solving pipeline has no ladder for yet, the models that share an entry of the library among them. Take a name off when its file is exported. */
export const WITHOUT_LADDER: ReadonlySet<string> = new Set<string>([
  'clover-octahedron-fragmentation',
  'dayan-gem-1',
  'dayan-gem-2',
  'dayan-gem-3',
  'dayan-gem-4',
  'dayan-gem-5',
  'dayan-gem-6',
  'dayan-gem-7',
  'dayan-gem-8',
  'dayan-gem-9',
  'dayan-gem-10',
  'masterball',
  'ji-2x2x6-sq2',
  'os-cube',
  ...[
    '1x1x4',
    '3x3x4-cubic',
    '4x4x6-super',
    '2x2x4-super',
    '3x3x3-super',
    '3x3x4-super',
    '3x3x4-super-01',
    '3x3x5-super-i',
    '3x3x5-super-ii',
    '3x3x5-super-00',
    '3x3x5-super-01',
    '3x3x6-super',
    '3x3x5-super-cuboid',
    '3x3x4-super-icube',
    '3x3x5-super-semi',
    '3x3x5-super-l-cube',
    '3x3x5-super-t-cube',
    '3x3x5-super-trio',
    '3x3x5-super-crossoid',
    '3x3x5-super-temple',
  ].map((id) => `cuboid-${id}`),
  'limcube-4x4-mixup-i',
  'limcube-4x4-mixup-ii',
  'limcube-3x3-mixup-ultimate',
  'limcube-master-mixup-0',
  'limcube-master-mixup-i',
  'limcube-master-mixup-ii',
  'limcube-master-mixup-iii',
  'limcube-master-mixup-vii',
  'witeden-wormhole-i',
  'son-mum-hybrid',
  'mefferts-4d8',
  ...[
    'octahedral-mixup-1',
    'octahedral-mixup-1-plus',
    'octahedral-mixup-2',
    'mike-armbrust-octahedral-mixup',
    'octahedral-mixup-3',
    'octahedral-mixup-4',
    'octahedral-mixup-30deg',
  ],
  ...ICOSA_PUZZLES.map((p) => p.id),
  'icosahedral-mixup',
  'lee-pyraminx-2',
  'limcube-trefoil-1',
  'limcube-trefoil-2',
  'limcube-trefoil-3',
  'mefferts-vulcano',
  'qiyi-duomo-cube',
  'shengshou-q-platypus-3',
  'diansheng-carnation-tetrahedron',
  'heshu-gear-pyraminx',
  'yuxin-5x5-pyraminx',
  'mefferts-professor-pyraminx',
  'shengshou-6x6-pyraminx',
  'timur-royal-pyraminx',
  'mefferts-tetraminx-mod',
  'qiyi-dna-pyraminx',
  'qiyi-dimension-pyraminx',
  'qiyi-volcano-pyraminx',
  'mefferts-flat-jing-pyraminx',
  'qj-jing-pyraminx',
  'shengshou-void-pyraminx',
  'qiyi-tori-pyraminx',
  'kanyon-fot-face-obstructed-tetrahedron',
  'moyu-pyraminx-duo',
  'moyu-corner-twist-pyraminx',
  'moyu-bead-pyraminx',
  'moyu-boomerang-pyraminx',
  'moyu-windmill-pyraminx',
  'moyu-triangle-pyraminx',
  'moyu-maple-leaf-pyraminx',
  'qiyi-coin-pyraminx',
  'yj-petal-pyraminx',
  'calvins-crazy-pyraminx',
  'calvins-time-wheel-pyraminx',
  'qiyi-clover-pyraminx',
  'zepuzzles-tricky-pyraminx',
  'lefun-gemini-pyraminx',
  'lee-3-axis-mutabilis-pyraminx',
  'lanlan-star-pyraminx',
  'mf8-oskar-more-madness-pyraminx',
  'diansheng-dual-octahedron',
  'lanlan-4x4-octahedron',
  'verypuzzle-clover-octahedron',
  'lanlan-edge-turning-octahedron',
  'limcube-hexagram-octahedron',
  'timur-gear-octahedron',
  'timur-gear-skewb',
  'mf8-heavens-eyes',
  'mf8-big-dipper',
  'mf8-cullinan-cube',
  'xj-tutt-starminx',
  'mf8-void-megaminx-pentultimate',
  'mf8-void-master-pentultimate',
  'mf8-vergo-pentagram',
  'aj-4x4-curvy-dinominx',
  'lanlan-gear-megaminx',
  '1x1-megaminx',
  'shengshou-examinx',
  'shengshou-zettaminx',
  'shengshou-yottaminx',
  'shengshou-ronnaminx',
  'hanoiminx',
  'void-hanoiminx',
  'mf8-constrained-megaminx',
  'aj-split-megaminx',
  'mf8-multi-dodecahedron',
  'mf8-skewby-multi-dodecahedron',
  'dayan-crazy-megaminx-mercury',
  'dayan-crazy-megaminx-venus',
  'dayan-crazy-megaminx-earth',
  'dayan-crazy-megaminx-mars',
  'dayan-crazy-megaminx-jupiter',
  'dayan-crazy-megaminx-saturn',
  'dayan-crazy-megaminx-uranus',
  'dayan-crazy-megaminx-neptune',
  'shengshou-crazy-megaminx',
  'calvins-crazy-megaminx',
  'aj-double-crazy-megaminx',
  'mf8-triple-crazy-megaminx',
  'mf8-crazy-curvy-megaminx',
  'pyraminx-crystal',
  'mf8-starminx-1',
  'mf8-starminx-2',
  'mf8-curvy-starminx',
  'evgeniy-curvy-megaminx',
  'meilong-rediminx',
  'mf8-bauhinia-rex-dodecahedron',
  'mf8-bauhinia-ball',
  'verypuzzle-megaminx-ball-c1',
  'mf8-helicopter-dodecahedron',
  'mf8-helicopter-ball',
  'yuxin-petal-dodecahedron',
  'verypuzzle-clover-dodecahedron',
  'andromeda-dodecahedron',
  'andromeda-dodecahedron-plus',
  'lanlan-12-axis-dodecahedron',
  'lanlan-gear-octahedron',
  'lanlan-gear-rhombic-dodecahedron',
  'lanlan-gear-hexadecahedron',
  'lanlan-gear-tetrakaidecahedron',
  'lanlan-gear-hexagonal-prism',
  'lanlan-gear-hexagonal-dipyramid',
  'lanlan-gear-tetra-pyramid',
  ...PRISMS.map((p) => p.id),
  ...CLOCKS.map((c) => c.id),
  ...GEARWORKS.map((c) => c.id),
  ...BANDAGED.map((p) => p.id),
  ...SHAPE_MODS.map((p) => p.id),
  ...GRID_MODS.map((p) => p.id),
  ...REMOLD_IDS,
  ...CUBEMODS.map((p) => p.id),
  ...ASSORTED.map((p) => p.id),
  ...ROUNDS.map((p) => p.id),
]);

export const hasLadder = (entry: Parameters<typeof ladderId>[0]): boolean => !WITHOUT_LADDER.has(ladderId(entry));

/** The solver has the layers of a cube equally thick, and the model does not: puts the solver's stickers where they are drawn. */
export function asDrawn(ladder: Ladder): Ladder {
  if (ladder.series?.shape !== 'cube') return ladder;
  const n = ladder.series.order;
  const { outer, pillow } = cubeShape(n);
  if (outer === 1) return ladder;
  // The solver's cube goes from -1 to 1.
  const at = (c: number) => drawnCoord(c * n, n, outer) / drawnCoord(n, n, outer);
  const outline = cubeOutline(1, (n - 2) / drawnCoord(n, n, outer), pillow);
  const place = ([x, y, z, nx, ny, nz, colour]: StickerSpot): StickerSpot => {
    const flat = [at(x), at(y), at(z)] as const;
    return [...outline.at(flat), ...outline.normal(flat, [nx, ny, nz]), colour];
  };
  return { ...ladder, stickers: ladder.stickers.map((s) => s.map(place)), fixed: ladder.fixed.map(place) };
}

export async function loadLadder(id: string, base: string): Promise<Ladder> {
  const res = await fetch(`${base}rungs/${id}.json`);
  if (!res.ok) throw new Error(`no ladder for ${id} (${res.status})`);
  return asDrawn((await res.json()) as Ladder);
}
