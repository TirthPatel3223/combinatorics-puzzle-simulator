import { drawnCoord, outerLayer } from '../cuboids/proportions';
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

/** Puzzles the solving pipeline has no ladder for yet. Take a name off when its file is exported. */
export const WITHOUT_LADDER: ReadonlySet<string> = new Set([
  'lee-pyraminx-2',
  'limcube-trefoil-1',
  'limcube-trefoil-2',
  'limcube-trefoil-3',
  'mefferts-vulcano',
  'z-magic-volcano',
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
  'calvins-time-wheel-pyraminx',
  'qiyi-clover-pyraminx',
  'zepuzzles-tricky-pyraminx',
  'lefun-gemini-pyraminx',
  'lee-3-axis-mutabilis-pyraminx',
  'lanlan-star-pyraminx',
  'mf8-oskar-more-madness-pyraminx',
]);

export const hasLadder = (entry: Parameters<typeof ladderId>[0]): boolean => !WITHOUT_LADDER.has(ladderId(entry));

/** The solver has the layers of a cube equally thick, and the model does not: puts the solver's stickers where they are drawn. */
export function asDrawn(ladder: Ladder): Ladder {
  if (ladder.series?.shape !== 'cube') return ladder;
  const n = ladder.series.order;
  const outer = outerLayer(n);
  if (outer === 1) return ladder;
  // The solver's cube goes from -1 to 1.
  const at = (c: number) => drawnCoord(c * n, n, outer) / drawnCoord(n, n, outer);
  const place = ([x, y, z, ...rest]: StickerSpot): StickerSpot => [at(x), at(y), at(z), ...rest];
  return { ...ladder, stickers: ladder.stickers.map((s) => s.map(place)), fixed: ladder.fixed.map(place) };
}

export async function loadLadder(id: string, base: string): Promise<Ladder> {
  const res = await fetch(`${base}rungs/${id}.json`);
  if (!res.ok) throw new Error(`no ladder for ${id} (${res.status})`);
  return asDrawn((await res.json()) as Ladder);
}
