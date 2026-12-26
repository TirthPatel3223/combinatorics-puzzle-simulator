import { CLOCKS } from '../clocks/ids';
import { BANDAGED } from '../bandaged/ids';
import { CUBOID_CATALOG, CUBOID_FAMILIES, type CuboidFamilyId, getCuboidSpec } from '../cuboids/catalog';
import {
  GEAR3_FAMILIES,
  GEAR3_RELEASED_CATALOG,
  type Gear3FamilyId,
  getReleasedGear3Spec,
} from '../gear3/catalog';
import { ICOSA_PUZZLES } from '../icosa/ids';
import { GRID_MODS } from '../gridmods/ids';
import { SHAPE_MODS } from '../shapemods/ids';
import { REMOLDS } from '../remold/ids';
import {
  getMixupSpec,
  MIXUP_CATALOG,
  MIXUP_FAMILIES,
  type MixupFamily,
} from '../mixup/catalog';
import { PRISMS } from '../prisms/ids';
import { ASSORTED } from '../assorted/ids';
import { CUBEMODS } from '../cubemods/ids';
import { puzzleGroupOf } from './puzzleGroups';
import {
  type PuzzleTabId,
  cuboidFaviconHref,
  faviconHref,
  gear3FaviconHref,
  mixupFaviconHref,
  isPuzzleTabReleased,
  puzzleHref,
} from './puzzleTabs';

/**
 * Unified, scalable Puzzle Library & Switcher.
 *
 * Designed to scale cleanly to 100+ puzzles — both one-off puzzles and multi-puzzle families (Cuboids,
 * Gear Cubes, Mixup Cubes).
 *
 * Adding a new one-off puzzle later requires only adding ONE entry to `NON_CUBOID_ENTRIES` under the category
 * and sub-group it plays like (and a matching lazy import in `src/main.ts`) — zero layout changes.
 */

export type LibraryCategoryId =
  | 'face'
  | 'corner'
  | 'curvy'
  | 'hybrid'
  | 'mixup'
  | 'tilted'
  | 'gears'
  | 'cuboids'
  | 'bandaged'
  | 'joined'
  | 'shape'
  | 'clocks';

export interface LibraryEntry {
  /** Unique entry id across the entire site (matches `?puzzle=` or `cuboid:<id>`). */
  readonly id: string;
  readonly tabId: PuzzleTabId;
  /** Optional cuboid model id when `tabId === 'cuboids'`. */
  readonly cuboidId?: string;
  /** Optional 3×3 Gear Family model id when `tabId === 'gear-3x3'`. */
  readonly gear3Id?: string;
  /** Optional WitEden Mixup model id when `tabId === 'mixup'`. */
  readonly mixupId?: string;
  /** The models that share this entry (puzzleGroups.ts), the one it opens first. */
  readonly models?: readonly PuzzleTabId[];
  readonly title: string;
  readonly subtitle: string;
  readonly category: LibraryCategoryId;
  /** Optional sub-group label (e.g. cuboid or gear sub-family name). */
  readonly subGroup?: string;
  readonly subGroupId?: CuboidFamilyId | Gear3FamilyId | MixupFamily | 'eighth-turns' | 'standalone-gears';
  /** Short corner badge (e.g. '60°', 'Jumble', 'Geared', 'Ext', 'Shift', '90°'). */
  readonly badge?: string;
  /** Compact visual tile text (for cuboids, e.g. '3×5×7') or favicon path. */
  readonly tileLabel?: string;
  readonly href: string;
  /** Lowercased search haystack (name, designer, family, mechanics, aliases). */
  readonly searchText: string;
}

export interface CategoryMeta {
  readonly id: LibraryCategoryId;
  readonly label: string;
}

/**
 * Each puzzle is filed under what turns: one kind of part (faces, corners or edges), more than one kind, layers that
 * stop part-way, or tilted axes. Clocks have no pieces that change places, only hands and gears. Three groups go by build instead, because that is what decides how they play: gears,
 * brick shapes, and puzzles whose outline changes. A puzzle that fits one of those three goes there. The order here is
 * the order of the chips, and of the landing page's tiles (src/landing/content.ts).
 */
export const LIBRARY_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'face', label: 'Megaminx Family' },
  { id: 'corner', label: 'Corner-Turning' },
  { id: 'curvy', label: 'Edge-Turning' },
  { id: 'hybrid', label: 'Hybrids' },
  { id: 'mixup', label: 'Mixup & 45° Cubes' },
  { id: 'tilted', label: 'Tilted Axes' },
  { id: 'gears', label: 'Gear Cubes' },
  { id: 'cuboids', label: 'Cuboids' },
  { id: 'bandaged', label: 'Bandaged & Constrained' },
  { id: 'joined', label: 'Joined & Siamese' },
  { id: 'shape', label: 'Shape-Shifters' },
  { id: 'clocks', label: 'Clocks' },
];

const NON_CUBOID_ENTRIES: readonly Omit<LibraryEntry, 'href' | 'searchText'>[] = [
  {
    id: 'kilominx',
    tabId: 'kilominx',
    title: 'Kilominx',
    subtitle: 'David Litwin · corners-only Megaminx, 12 faces turning in fifths, 20 corners, 60 stickers · ShengShou speed version',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'master-kilominx',
    tabId: 'master-kilominx',
    title: 'Master Kilominx',
    subtitle: 'David Gugl · 4-layer Kilominx on the Gigaminx mechanism, 12 faces, 240 stickers · face and slice turns · ShengShou build',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'elite-kilominx',
    tabId: 'elite-kilominx',
    title: 'Elite Kilominx',
    subtitle: 'Grégoire Pfennig · 6-layer Kilominx on the Teraminx mechanism, 12 faces, 540 stickers · face and slice turns · ShengShou build',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'kilominx-8x8',
    tabId: 'kilominx-8x8',
    title: '8×8 Kilominx',
    subtitle: 'ShengShou · 8x8 Royal Kilominx, 8 layers on the Petaminx mechanism, 12 faces, 972 stickers · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'megaminx',
    tabId: 'megaminx',
    title: 'Megaminx',
    subtitle: 'Uwe Meffert · dodecahedron, 12 faces turning in fifths, 62 pieces, 132 stickers · face turns only',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'gigaminx',
    tabId: 'gigaminx',
    title: 'Gigaminx',
    subtitle: 'Tyler Fox · 5-layer Megaminx, 12 faces turning in fifths, 242 pieces, 372 stickers · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'teraminx',
    tabId: 'teraminx',
    title: 'Teraminx',
    subtitle: 'Andrew Cormier · 7-layer Megaminx, 12 faces turning in fifths, 542 pieces, 732 stickers · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'petaminx',
    tabId: 'petaminx',
    title: 'Petaminx',
    subtitle: 'Andrew Cormier · 9-layer Megaminx, 12 faces turning in fifths, 962 pieces, 1212 stickers · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: '1x1-megaminx',
    tabId: '1x1-megaminx',
    title: '1×1 Megaminx',
    subtitle: 'TheCubicle · one solid dodecahedron with 12 stickers, always solved · 1 piece',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'No turns',
  },
  {
    id: 'shengshou-examinx',
    tabId: 'shengshou-examinx',
    title: 'ShengShou Examinx',
    subtitle: 'ShengShou · 11-layer Megaminx, 12 faces turning in fifths, 1502 pieces, stickerless · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-zettaminx',
    tabId: 'shengshou-zettaminx',
    title: 'ShengShou Zettaminx',
    subtitle: 'ShengShou · 13-layer Megaminx, 12 faces turning in fifths, 2162 pieces, stickerless · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-yottaminx',
    tabId: 'shengshou-yottaminx',
    title: 'ShengShou Yottaminx',
    subtitle: 'ShengShou · 15-layer Megaminx, 12 faces turning in fifths, 2942 pieces, stickerless · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-ronnaminx',
    tabId: 'shengshou-ronnaminx',
    title: 'ShengShou Ronnaminx',
    subtitle: 'ShengShou · 17-layer Megaminx, 12 faces turning in fifths, 3842 pieces, stickerless · face and slice turns',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'hanoiminx',
    tabId: 'hanoiminx',
    title: 'Hanoiminx',
    subtitle: 'Mai Phu Son · truncated tetrahedron, 4 domed hexagons and 4 triangles turn · 38 pieces',
    category: 'face',
    subGroup: 'Truncated Tetrahedra',
    badge: '120° turns',
  },
  {
    id: 'void-hanoiminx',
    tabId: 'void-hanoiminx',
    title: 'Void Hanoiminx',
    subtitle: 'Mai Phu Son · the Hanoiminx without its four triangle centres, open to the inside · 34 pieces',
    category: 'face',
    subGroup: 'Truncated Tetrahedra',
    badge: '120° turns',
  },
  {
    id: 'mf8-constrained-megaminx',
    tabId: 'mf8-constrained-megaminx',
    title: 'MF8 Constrained Megaminx',
    subtitle: 'MF8 · Megaminx whose faces each stop one step either side of home · 62 pieces',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Limited 72° turns',
  },
  {
    id: 'aj-split-megaminx',
    tabId: 'aj-split-megaminx',
    title: 'AJ Split Megaminx',
    subtitle: 'AJ · Megaminx with every corner and edge split in two, half layers come free when they line up · 112 pieces',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: '72° turns',
  },
  {
    id: 'mf8-multi-dodecahedron',
    tabId: 'mf8-multi-dodecahedron',
    title: 'MF8 Multi Dodecahedron',
    subtitle: 'MF8 · Master Pentultimate with windows and a Megaminx ball inside · 184 pieces',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: '72° turns',
  },
  {
    id: 'mf8-skewby-multi-dodecahedron',
    tabId: 'mf8-skewby-multi-dodecahedron',
    title: 'MF8 Skewby Multi Dodecahedron',
    subtitle: 'MF8 · Pentultimate with windows and a Pyraminx Crystal ball inside, six cuts through the middle · 82 pieces',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: '72° turns',
  },
  {
    id: 'pyraminx-crystal',
    tabId: 'pyraminx-crystal',
    title: 'QJ Pyraminx Crystal',
    subtitle: 'Aleh Hladzilin, Uwe Meffert · QJ · deep-cut Megaminx without centres, 12 faces turning in fifths · 50 pieces, 120 stickers',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Fifth turns',
  },
  {
    id: 'mf8-starminx-2',
    tabId: 'mf8-starminx-2',
    title: 'MF8 Starminx II',
    subtitle: 'MF8 · Aleh Hladzilin\'s Starminx, 12 faces turning in fifths past the star\'s inner lines · 102 pieces, 132 stickers',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Star cuts',
  },
  {
    id: 'mf8-curvy-starminx',
    tabId: 'mf8-curvy-starminx',
    title: 'MF8 Curvy Starminx',
    subtitle: 'MF8 · Starminx with bowl-shaped cuts, 12 faces turning in fifths · 122 pieces, 192 stickers',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Curved cuts',
  },
  {
    id: 'evgeniy-curvy-megaminx',
    tabId: 'evgeniy-curvy-megaminx',
    title: 'Evgeniy Curvy Megaminx',
    subtitle: 'Evgeniy Grigoriev · Calvin\'s Puzzle · Megaminx with rounded cuts, 12 faces turning in fifths · 62 pieces',
    category: 'face',
    subGroup: 'Dodecahedra',
    badge: 'Curved cuts',
  },
  {
    id: 'mf8-sunminx',
    tabId: 'mf8-sunminx',
    title: 'MF8 Sunminx',
    subtitle: 'MF8 · Mr. Fok · jumbling face-turning dodecahedron, curved cuts, 302 pieces, 372 stickers · 36° turns',
    category: 'face',
    subGroup: 'Jumbling Dodecahedra',
    badge: '36° Jumble',
  },
  {
    id: 'mefferts-4d8',
    tabId: 'mefferts-4d8',
    title: "Meffert's 4D8",
    subtitle: 'Heinz Molidor · eight-pointed star, 2×2×2 inside, 8 tips that also turn on their own, 32 stickers in 4 colours',
    category: 'face',
    subGroup: '2×2×2 Mods',
    badge: '2×2×2 + tips',
  },
  {
    id: 'mf8-heavens-eyes',
    tabId: 'mf8-heavens-eyes',
    title: "MF8 Heaven's Eyes",
    subtitle: "mf8 · Mr. Fok · the Sunminx's pieces on a rhombic dodecahedron, 36° turns, jumbling",
    category: 'face',
    subGroup: 'Sun Dodecahedra',
    badge: '36° Jumble',
  },
  {
    id: 'mf8-big-dipper',
    tabId: 'mf8-big-dipper',
    title: 'MF8 Big Dipper',
    subtitle: "mf8 · Mr. Fok · Heaven's Eyes with one half twisted: a trapezo-rhombic dodecahedron, 36° turns, jumbling",
    category: 'face',
    subGroup: 'Sun Dodecahedra',
    badge: '36° Jumble',
  },
  {
    id: 'mf8-cullinan-cube',
    tabId: 'mf8-cullinan-cube',
    title: 'MF8 Cullinan Cube',
    subtitle: 'mf8 · Mr. Fok · Sunminx pieces on a cut-off pentagonal dipyramid with twelve turning faces, 36° turns, jumbling',
    category: 'face',
    subGroup: 'Sun Dodecahedra',
    badge: '36° Jumble',
  },
  {
    id: 'xj-tutt-starminx',
    tabId: 'xj-tutt-starminx',
    title: 'XJ Tutt-Starminx',
    subtitle: 'XJ · paper_yuan · truncated icosahedron, 20 turning hexagons, star-cut pentagons',
    category: 'face',
    subGroup: 'Truncated Icosahedra',
    badge: '44.5° Jumble',
  },
  {
    id: 'mf8-void-megaminx-pentultimate',
    tabId: 'mf8-void-megaminx-pentultimate',
    title: 'MF8 Void Megaminx Pentultimate',
    subtitle: 'mf8 · hollow dodecahedron cut through its middle, a pentagonal hole in every face',
    category: 'face',
    subGroup: 'Pentultimates',
    badge: 'Void',
  },
  {
    id: 'mf8-void-master-pentultimate',
    tabId: 'mf8-void-master-pentultimate',
    title: 'MF8 Void Master Pentultimate',
    subtitle: 'mf8 · Mr. Fok · hollow Master Pentultimate, two deep cuts per axis',
    category: 'face',
    subGroup: 'Pentultimates',
    badge: 'Void',
  },
  {
    id: 'pyraminx',
    tabId: 'pyraminx',
    title: 'Pyraminx',
    subtitle: 'Uwe Meffert · tetrahedron, 4 corners turning in thirds plus 4 tips, 36 stickers · WCA scrambles',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'WCA',
  },
  {
    id: 'master-pyraminx',
    tabId: 'master-pyraminx',
    title: 'Master Pyraminx',
    subtitle: 'ShengShou, QiYi · four-layer tetrahedron, 4 corners turning in thirds, 64 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '4 layers',
  },
  {
    id: 'mefferts-vulcano',
    tabId: 'mefferts-vulcano',
    title: "Meffert's Vulcano",
    subtitle: 'Timur Evbatyrov · Trignis · four fused Pyraminxes, 4 axes with four layers, 120° turns · 36 pieces, 96 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Fused',
  },
  {
    id: 'qiyi-duomo-cube',
    tabId: 'qiyi-duomo-cube',
    title: 'QiYi DuoMo Cube',
    subtitle: 'Justin Eplett · tetrahedron with round cuts, 4 corner cups turning in thirds · 14 pieces, 28 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Round Cuts',
  },
  {
    id: 'shengshou-q-platypus-3',
    tabId: 'shengshou-q-platypus-3',
    title: 'ShengShou Q-Platypus V3',
    subtitle: 'ShengShou · four columns that turn by 60° and four face layers by 120° · 56 pieces, stickerless',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Columns',
  },
  {
    id: 'heshu-gear-pyraminx',
    tabId: 'heshu-gear-pyraminx',
    title: 'HeShu Gear Pyraminx',
    subtitle: 'Timur Evbatyrov · HeShu, Meffert\'s · Pyraminx with 9-tooth corners and 6-tooth edges that roll as a layer turns · 24 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Gears',
  },
  {
    id: 'yuxin-5x5-pyraminx',
    tabId: 'yuxin-5x5-pyraminx',
    title: 'YuXin 5×5 Pyraminx',
    subtitle: 'YuXin · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 tiles',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '5 layers',
  },
  {
    id: 'mefferts-professor-pyraminx',
    tabId: 'mefferts-professor-pyraminx',
    title: "Meffert's Professor Pyraminx",
    subtitle: 'Timur Evbatyrov · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '5 layers',
  },
  {
    id: 'shengshou-6x6-pyraminx',
    tabId: 'shengshou-6x6-pyraminx',
    title: 'ShengShou 6×6 Pyraminx',
    subtitle: 'ShengShou · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 tiles',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '6 layers',
  },
  {
    id: 'timur-royal-pyraminx',
    tabId: 'timur-royal-pyraminx',
    title: "Calvin's Royal Pyraminx",
    subtitle: 'Timur Evbatyrov · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '6 layers',
  },
  {
    id: 'mefferts-tetraminx-mod',
    tabId: 'mefferts-tetraminx-mod',
    title: "Meffert's Tetraminx (Mod)",
    subtitle: "Meffert's · Pyraminx without tips, raised tiles on the cut-off corners · 10 pieces, 28 stickers",
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'No Tips',
  },
  {
    id: 'qiyi-dna-pyraminx',
    tabId: 'qiyi-dna-pyraminx',
    title: 'QiYi DNA Pyraminx',
    subtitle: 'QiYi · Pyraminx of see-through bars, tips grown onto the corners · 10 pieces, stickerless',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Lattice',
  },
  {
    id: 'qiyi-dimension-pyraminx',
    tabId: 'qiyi-dimension-pyraminx',
    title: 'QiYi Dimension Pyraminx',
    subtitle: 'QiYi · Pyraminx in smoky clear plastic with outlined triangles · 14 pieces, 36 tiles',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: 'Clear',
  },
  {
    id: 'qiyi-volcano-pyraminx',
    tabId: 'qiyi-volcano-pyraminx',
    title: 'QiYi Volcano Pyraminx',
    subtitle: 'QiYi · Pyraminx coloured as a mountain, three sides alike · 14 pieces, 36 stickers',
    category: 'corner',
    subGroup: 'Pyraminxes',
    badge: '3 colours',
  },
  {
    id: 'mefferts-flat-jing-pyraminx',
    tabId: 'mefferts-flat-jing-pyraminx',
    title: "Flat Jing's Pyraminx",
    subtitle: "Meffert's · Halpern-Meier tetrahedron, one deep cut on each of 4 axes, 120° turns · 14 pieces, 28 stickers",
    category: 'corner',
    subGroup: 'Halpern-Meier Tetrahedra',
    badge: 'Deep Cut',
  },
  {
    id: 'qj-jing-pyraminx',
    tabId: 'qj-jing-pyraminx',
    title: "QJ Jing's Pyraminx",
    subtitle: 'Adam G. Cowan · Halpern-Meier tetrahedron with puffed-up faces, a Skewb inside · 14 pieces, 28 stickers',
    category: 'corner',
    subGroup: 'Halpern-Meier Tetrahedra',
    badge: 'Skewb',
  },
  {
    id: 'shengshou-void-pyraminx',
    tabId: 'shengshou-void-pyraminx',
    title: 'ShengShou Void Pyraminx',
    subtitle: 'ShengShou · Halpern-Meier tetrahedron with open middles · 10 pieces, 24 stickers',
    category: 'corner',
    subGroup: 'Halpern-Meier Tetrahedra',
    badge: 'Void',
  },
  {
    id: 'qiyi-tori-pyraminx',
    tabId: 'qiyi-tori-pyraminx',
    title: 'QiYi Tori Pyraminx',
    subtitle: 'QiYi · four holed plates and six strips round 4 corner axes, 120° turns · 10 pieces, stickerless',
    category: 'corner',
    subGroup: 'Halpern-Meier Tetrahedra',
    badge: 'Void',
  },
  {
    id: 'kanyon-fot-face-obstructed-tetrahedron',
    tabId: 'kanyon-fot-face-obstructed-tetrahedron',
    title: 'Kanyon Face Obstructed Tetrahedron',
    subtitle: 'Kanyon · FOT · faces turn while their circles stay, two edges get in the way · 24 pieces, stickerless',
    category: 'corner',
    subGroup: 'Halpern-Meier Tetrahedra',
    badge: 'Bandaged',
  },
  {
    id: 'moyu-pyraminx-duo',
    tabId: 'moyu-pyraminx-duo',
    title: 'MoYu Pyraminx Duo',
    subtitle: 'Rob Stegmann & Oskar van Deventer · 4 corners and 4 centres, 120° turns · 8 pieces, 16 stickers',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Oskar',
  },
  {
    id: 'moyu-corner-twist-pyraminx',
    tabId: 'moyu-corner-twist-pyraminx',
    title: 'MoYu Corner Twist Pyraminx',
    subtitle: 'MoYu · four corners and nothing else, 120° turns · 4 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'moyu-bead-pyraminx',
    tabId: 'moyu-bead-pyraminx',
    title: 'MoYu Bead Pyraminx',
    subtitle: 'MoYu · four corners and a round bead on every face, 120° turns · 8 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'moyu-boomerang-pyraminx',
    tabId: 'moyu-boomerang-pyraminx',
    title: 'MoYu Boomerang Pyraminx',
    subtitle: 'MoYu · nothing but six edges, turning round the corners by 120° · 6 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'moyu-windmill-pyraminx',
    tabId: 'moyu-windmill-pyraminx',
    title: 'MoYu Windmill Pyraminx',
    subtitle: 'MoYu · six edges and four triangles, turning round the corners by 120° · 10 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'moyu-triangle-pyraminx',
    tabId: 'moyu-triangle-pyraminx',
    title: 'MoYu Triangle Pyraminx',
    subtitle: 'MoYu · corners, edges and four triangles, 120° turns · 14 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'moyu-maple-leaf-pyraminx',
    tabId: 'moyu-maple-leaf-pyraminx',
    title: 'MoYu Maple Leaf Pyraminx',
    subtitle: 'MoYu · corners with three leaves and six edges, 120° turns · 10 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Beginner',
  },
  {
    id: 'qiyi-coin-pyraminx',
    tabId: 'qiyi-coin-pyraminx',
    title: 'QiYi Coin Pyraminx',
    subtitle: 'QiYi · corners and round coins turn by 120° · 20 pieces, 28 stickers',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Discs',
  },
  {
    id: 'yj-petal-pyraminx',
    tabId: 'yj-petal-pyraminx',
    title: 'YJ Petal Pyraminx',
    subtitle: 'YJ · Crazy Pyraminx · Pyraminx with a turning disc on every face · 34 pieces, stickerless',
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Discs',
  },
  {
    id: 'calvins-time-wheel-pyraminx',
    tabId: 'calvins-time-wheel-pyraminx',
    title: "Calvin's Time Wheel Pyraminx",
    subtitle: "Calvin's Puzzle · Pyraminx with a turning disc numbered 1 to 6 on every face · 34 pieces, 48 stickers",
    category: 'corner',
    subGroup: 'Round-Cut Pyraminxes',
    badge: 'Discs',
  },
  {
    id: 'mf8-starminx-1',
    tabId: 'mf8-starminx-1',
    title: 'MF8 Starminx I',
    subtitle: 'MF8 · Dino Dodecahedron, 20 corners turning in thirds, edges meet at star points · 62 pieces, 120 stickers',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: 'Third turns',
  },
  {
    id: 'meilong-rediminx',
    tabId: 'meilong-rediminx',
    title: 'MFJS MeiLong Rediminx',
    subtitle: 'MoFangJiaoShi · 20 corners turning in thirds with round cuts, stickerless · 62 pieces',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: 'Third turns',
  },
  {
    id: 'mf8-bauhinia-rex-dodecahedron',
    tabId: 'mf8-bauhinia-rex-dodecahedron',
    title: 'MF8 Bauhinia Rex Dodecahedron',
    subtitle: 'MF8 · 20 corners turning in thirds and jumbling, round cuts that cross in flowers · 162 pieces, 192 stickers',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: 'Round cuts',
  },
  {
    id: 'mf8-bauhinia-ball',
    tabId: 'mf8-bauhinia-ball',
    title: 'MF8 Bauhinia Ball',
    subtitle: 'MF8 · Bauhinia Dodecahedron as a ball, 20 corners turning in thirds and jumbling · 182 pieces',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: 'Ball',
  },
  {
    id: 'mf8-elite-skewb-cube',
    tabId: 'mf8-elite-skewb-cube',
    title: 'MF8 Elite Skewb Cube',
    subtitle: 'MF8 · Andrew Cormier · corner-turning cube, three cuts on each of 4 axes, 150 stickers · Elite Cube',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Corner-turning',
  },
  {
    id: 'dayan-7x7-skewb',
    tabId: 'dayan-7x7-skewb',
    title: 'DaYan 7x7 Skewb',
    subtitle: 'DaYan · Daqing Bao · Compy Skewb with freed tips, five cuts on each of 4 axes, 150 stickers · Seven Cube',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Corner-turning',
  },
  {
    id: 'yuxin-multi-skewb-cube',
    tabId: 'yuxin-multi-skewb-cube',
    title: 'YuXin Multi-Skewb Cube',
    subtitle: 'YuXin · Master Skewb shell with windows onto a ball that turns with it · Multi Cube by Grégoire Pfennig',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Corner-turning',
  },
  {
    id: 'mfjs-meilong-polaris',
    tabId: 'mfjs-meilong-polaris',
    title: 'MFJS MeiLong Polaris Cube',
    subtitle: 'MoYu MFJS · 60° corner twists lock/unlock 120° Skewb turns, 4-pointed star centers, 24 edge triangles',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Corner-turning',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-1',
    tabId: 'mfjs-meilong-skewb-mixup-1',
    title: 'MFJS MeiLong Skewb Mixup I',
    subtitle: 'MoYu MFJS · 60° Skewb turns align pairs of semicircular center inserts for 180° mixup flips · HunYuan Oblique V1',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Jumbling',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-2',
    tabId: 'mfjs-meilong-skewb-mixup-2',
    title: 'MFJS MeiLong Skewb Mixup II',
    subtitle: 'MoYu MFJS · quarter-circle center inserts allow 90° shape-shifting wing turns after 60° Skewb cuts · HunYuan Oblique V2',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Shape-shifting',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-3',
    tabId: 'mfjs-meilong-skewb-mixup-3',
    title: 'MFJS MeiLong Skewb Mixup III',
    subtitle: 'MoYu MFJS · centers split into thirds for 60°/120°/180° shape-shifting circle turns · HunYuan Oblique V3',
    category: 'corner',
    subGroup: 'Skewb Mods',
    badge: 'Shape-shifting',
  },
  {
    id: 'lanlan-mosaic-cube',
    tabId: 'lanlan-mosaic-cube',
    title: 'LanLan Mosaic Cube',
    subtitle: 'LanLan · corner-turning cube, two spherical cut depths per corner, 52 moving pieces · Curvy Mosaic Cube',
    category: 'corner',
    subGroup: 'Spherical-Cut Corner-Turners',
    badge: 'Corner-turning',
  },
  {
    id: 'carls-bubbloid-5x5x4',
    tabId: 'carls-bubbloid-5x5x4',
    title: "Carl's Bubbloid 5×5×4",
    subtitle: "Calvin's · Carl Hoff · corner-turning cuboid, 8 spherical cuts, 60 moving pieces · Bubbleoid",
    category: 'corner',
    subGroup: 'Spherical-Cut Corner-Turners',
    badge: 'Corner-turning',
  },
  {
    id: 'carls-bubbloid-4x4x5',
    tabId: 'carls-bubbloid-4x4x5',
    title: "Carl's Bubbloid 4×4×5",
    subtitle: "Calvin's · Carl Hoff · corner-turning cuboid, 8 spherical cuts, 52 moving pieces · Bubbloid 122",
    category: 'corner',
    subGroup: 'Spherical-Cut Corner-Turners',
    badge: 'Corner-turning',
  },
  {
    id: 'aj-bauhinia-dodecahedron-ii',
    tabId: 'aj-bauhinia-dodecahedron-ii',
    title: 'AJ Bauhinia Dodecahedron II',
    subtitle: 'AJ · Jason Smith · corner-turning dodecahedron, 20 spherical cuts, 182 pieces, 252 stickers · Radiolarian 3, jumbling',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: 'Jumble',
  },
  {
    id: 'dayan-gem-4',
    tabId: 'dayan-gem-4',
    title: 'DaYan Gem Cube IV',
    subtitle: 'DaYan · 8 hexagons turning 120° in four layers, one cut through the centre · truncated octahedron, 80 pieces, 128 stickers · Gem 4',
    category: 'corner',
    subGroup: 'DaYan Gem Cubes',
    badge: '4-Layer',
  },
  {
    id: 'dayan-gem-5',
    tabId: 'dayan-gem-5',
    title: 'DaYan Gem Cube V',
    subtitle: 'DaYan · 4 axes, shallow and deep hexagons turning 120° · truncated octahedron, 32 pieces, 56 stickers · Gem 5',
    category: 'corner',
    subGroup: 'DaYan Gem Cubes',
    badge: 'Off-Centre',
  },
  {
    id: 'dayan-gem-8',
    tabId: 'dayan-gem-8',
    title: 'DaYan Gem Cube VIII',
    subtitle: 'DaYan · 4 axes with three layers, all turns 120° · truncated tetrahedron, 38 pieces, 68 stickers · Gem 8',
    category: 'corner',
    subGroup: 'DaYan Gem Cubes',
    badge: 'Tetrahedron',
  },
  {
    id: 'diansheng-dual-octahedron',
    tabId: 'diansheng-dual-octahedron',
    title: 'DianSheng Galaxy Dual Octahedron',
    subtitle: 'DianSheng · Trajber octahedron, a 3x3x3 in an octahedron: six corners turning 90°',
    category: 'corner',
    subGroup: 'Corner-Turning Octahedra',
    badge: '3×3×3 Octahedron',
  },
  {
    id: 'lanlan-4x4-octahedron',
    tabId: 'lanlan-4x4-octahedron',
    title: 'LanLan 4×4 Octahedron',
    subtitle: 'LanLan · 4x4x4 in the shape of an octahedron: six corners turning 90° in two layers each',
    category: 'corner',
    subGroup: 'Corner-Turning Octahedra',
    badge: '4×4×4 Octahedron',
  },
  {
    id: 'mf8-vergo-pentagram',
    tabId: 'mf8-vergo-pentagram',
    title: 'MF8 & Vergo Pentagram',
    subtitle: 'mf8 · Eric Vergo · deep-cut corner-turning dodecahedron with a pentagram on every face, jumbling',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: '20 axes',
  },
  {
    id: 'aj-4x4-curvy-dinominx',
    tabId: 'aj-4x4-curvy-dinominx',
    title: 'AJ 4x4 Curvy Dinominx',
    subtitle: 'AJ, 2020 · corner-turning dodecahedron, outer and inner layer at every corner',
    category: 'corner',
    subGroup: 'Corner-Turning Dodecahedra',
    badge: '20 axes',
  },
  {
    id: 'curvy-copter-plus',
    tabId: 'curvy-copter-plus',
    title: 'Curvy Copter Plus',
    subtitle: "Meffert's · Split X-pieces, jumbling & real bandaging",
    category: 'curvy',
    subGroup: 'Curvy Copter',
    badge: 'Jumble',
  },
  {
    id: 'curvy-copter',
    tabId: 'curvy-copter',
    title: 'Curvy Copter',
    subtitle: "Meffert's · Tom van der Zanden · Curved edge-turning & jumbling",
    category: 'curvy',
    subGroup: 'Curvy Copter',
    badge: 'Jumble',
  },
  {
    id: 'lanlan-master-clover-cube',
    tabId: 'lanlan-master-clover-cube',
    title: 'LanLan Master Clover Cube',
    subtitle: 'LanLan · Runchuan Lan · Two-layer clover edge-turner with jumbling · 120 stickers',
    category: 'curvy',
    subGroup: 'Edge-Turning Cubes',
    badge: 'Jumble',
  },
  {
    id: 'aj-clover-mastermorphix-plus',
    tabId: 'aj-clover-mastermorphix-plus',
    title: 'AJ Clover Mastermorphix Plus',
    subtitle: 'AJ · Clover tetrahedron, 12 triakis-tetrahedron axes (±67.1° & ±146.4°), 88 stickers · jumbling & shape-shifting',
    category: 'curvy',
    subGroup: 'Edge-Turning Cubes',
    badge: 'Jumble',
  },
  {
    id: 'mf8-deceth-cube',
    tabId: 'mf8-deceth-cube',
    title: 'MF8 DeCETH Cube',
    subtitle: 'MF8 · Grégoire Pfennig · deeper cut edge-turning hexahedron, 98 pieces, jumbling · Toru cube',
    category: 'curvy',
    subGroup: 'Edge-Turning Cubes',
    badge: 'Deep Edge-Turning',
  },
  {
    id: 'lanlan-sunflower-cube',
    tabId: 'lanlan-sunflower-cube',
    title: 'LanLan Sunflower Cube',
    subtitle: 'LanLan · Runchuan Lan · 24 triakis-octahedron axes (±62.8° & ±148.6°), 102 stickers · jumbling',
    category: 'curvy',
    subGroup: 'Edge-Turning Cubes',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'clover-octahedron-fragmentation',
    tabId: 'clover-octahedron-fragmentation',
    title: 'VeryPuzzle Clover Octahedron Fragmentation',
    subtitle: 'VeryPuzzle · edge-turning octahedron, 24 conical cuts, 290 pieces, 416 stickers · shape-shifting & jumbling',
    category: 'curvy',
    subGroup: 'Edge-Turning Octahedra',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'dayan-gem-1',
    tabId: 'dayan-gem-1',
    title: 'DaYan Gem Cube I',
    subtitle: 'DaYan · 12 edges turning 180°, jumbles · truncated octahedron, 36 pieces, 72 stickers · Gem 1',
    category: 'curvy',
    subGroup: 'DaYan Gem Cubes',
    badge: 'Jumble',
  },
  {
    id: 'dayan-gem-9',
    tabId: 'dayan-gem-9',
    title: 'DaYan Gem 9 Cube',
    subtitle: 'DaYan · Master Little Chop · 6 axes with two deep cuts, all turns 180° · truncated octahedron, 122 pieces, 206 stickers · Gem IX',
    category: 'curvy',
    subGroup: 'DaYan Gem Cubes',
    badge: 'Deep cut',
  },
  {
    id: 'verypuzzle-clover-octahedron',
    tabId: 'verypuzzle-clover-octahedron',
    title: 'VeryPuzzle Clover Octahedron',
    subtitle: 'VeryPuzzle · Leslie Le · 2017 · two discs on every edge, 98 pieces, 176 stickers · jumbling',
    category: 'curvy',
    subGroup: 'Edge-Turning Octahedra',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'lanlan-edge-turning-octahedron',
    tabId: 'lanlan-edge-turning-octahedron',
    title: 'Eitan & LanLan Edge Turning Octahedron',
    subtitle: 'Eitan Cher · LanLan · ETO, the octahedral Curvy Copter II: twelve edges turning 180° · shape-shifting & jumbling',
    category: 'curvy',
    subGroup: 'Edge-Turning Octahedra',
    badge: 'Jumble',
  },
  {
    id: 'mf8-helicopter-ball',
    tabId: 'mf8-helicopter-ball',
    title: 'MF8 Helicopter Ball',
    subtitle: 'MF8 · Helicopter Cube as a ball, 12 edges turning by half and jumbling · 74 pieces',
    category: 'curvy',
    subGroup: 'Edge-Turning Cubes',
    badge: 'Ball',
  },
  {
    id: 'mf8-helicopter-dodecahedron',
    tabId: 'mf8-helicopter-dodecahedron',
    title: 'MF8 Helicopter Dodecahedron',
    subtitle: 'MF8 · 30 edges turning by half and jumbling at 63.4° and 116.6° · 122 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: 'Edge turns',
  },
  {
    id: 'yuxin-petal-dodecahedron',
    tabId: 'yuxin-petal-dodecahedron',
    title: 'YuXin Petal Dodecahedron',
    subtitle: 'YuXin · Flower Dodecahedron, 30 edges turning by half and jumbling at four more angles, stickerless · 122 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: 'Edge turns',
  },
  {
    id: 'verypuzzle-clover-dodecahedron',
    tabId: 'verypuzzle-clover-dodecahedron',
    title: 'VeryPuzzle Clover Dodecahedron',
    subtitle: 'VeryPuzzle · 60 round cuts, two at each edge, jumbling at 61° and 149.5° · 182 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: '60 circles',
  },
  {
    id: 'andromeda-dodecahedron',
    tabId: 'andromeda-dodecahedron',
    title: 'Andromeda Dodecahedron',
    subtitle: 'GalaxyPuzzle · 60 round cuts, five on each face, set in a whirl · 302 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: '60 circles',
  },
  {
    id: 'andromeda-dodecahedron-plus',
    tabId: 'andromeda-dodecahedron-plus',
    title: 'Andromeda Dodecahedron Plus',
    subtitle: 'GalaxyPuzzle · Andromeda Dodecahedron with an extra cut across every petal · 362 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: '60 circles',
  },
  {
    id: 'lanlan-12-axis-dodecahedron',
    tabId: 'lanlan-12-axis-dodecahedron',
    title: 'LanLan 12-Axis Dodecahedron',
    subtitle: 'LanLan · Oskar van Deventer\'s Crazy Comet: rhombic dodecahedron with six flat corners, 12 jumbling faces · 68 pieces',
    category: 'curvy',
    subGroup: 'Jumbling Dodecahedra',
    badge: '12 axes',
  },
  {
    id: 'tangram-cube-extreme',
    tabId: 'tangram-cube-extreme',
    title: 'Tangram Cube Extreme',
    subtitle: 'DaYan · Daqing Bao · 60° shape-shifting corners & edge flips',
    category: 'hybrid',
    subGroup: 'Corner + Edge Turns',
    badge: '60°',
  },
  {
    id: 'tangram-cube',
    tabId: 'tangram-cube',
    title: 'Tangram Cube',
    subtitle: 'DaYan · Daqing Bao · 120° corner turns & edge flips',
    category: 'hybrid',
    subGroup: 'Corner + Edge Turns',
    badge: '120°',
  },
  {
    id: 'lanlan-flower-copter',
    tabId: 'lanlan-flower-copter',
    title: 'LanLan Flower Copter',
    subtitle: 'LanLan · Minh Sanghsu · 20-axis edge+corner jumbler · 92 pieces, 120 stickers',
    category: 'hybrid',
    subGroup: 'Corner + Edge Turns',
    badge: '20-Axis Hybrid',
  },
  {
    id: 'lanlan-butterflower-cube',
    tabId: 'lanlan-butterflower-cube',
    title: 'LanLan Butterflower Cube',
    subtitle: 'LanLan · 20-axis hybrid Curvy Copter + 120° shallow corner turns · 84 stickered pieces',
    category: 'hybrid',
    subGroup: 'Corner + Edge Turns',
    badge: '20-Axis Hybrid',
  },
  {
    id: 'mf8-twins-skewb',
    tabId: 'mf8-twins-skewb',
    title: 'MF8 Twins Skewb',
    subtitle: 'MF8 · Mr. Fok · jumbling edges and skewb halves, split twin edge pieces, shape-shifting · Twins Cube (Skewb version)',
    category: 'hybrid',
    subGroup: 'Skewb + Edge Turns',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-skewby-copter-plus',
    tabId: 'mf8-skewby-copter-plus',
    title: 'MF8 Skewby Copter Plus',
    subtitle: 'MF8 · Diogo Sousa · Curvy Copter Plus edges and skewb halves, half-turn skewb stops, shape-shifting',
    category: 'hybrid',
    subGroup: 'Skewb + Edge Turns',
    badge: 'Jumbling',
  },
  {
    id: 'limcube-skewby-copter-extreme',
    tabId: 'limcube-skewby-copter-extreme',
    title: 'LimCube Skewby Copter Extreme',
    subtitle: 'LimCube · Guan Yang · shallow curvy-copter edges and skewb halves, centre squares, split twin edge pieces · Morpho Aureola',
    category: 'hybrid',
    subGroup: 'Skewb + Edge Turns',
    badge: 'Jumbling',
  },
  {
    id: 'limcube-3x3-dreidel',
    tabId: 'limcube-3x3-dreidel',
    title: 'LimCube 3x3 Dreidel',
    subtitle: 'LimCube · Guan Yang · 3×3×3 with a cone-cut turn on every corner, 60° steps, shape-shifting · 174 stickers',
    category: 'hybrid',
    subGroup: 'Face + Corner Turns',
    badge: '60°',
  },
  {
    id: 'mf8-grilles-2',
    tabId: 'mf8-grilles-2',
    title: 'MF8 Grilles II',
    subtitle: 'MF8 · Mr. Fok · 3×3 face turns plus corner turns at two depths, 98 pieces · Window Grilles II',
    category: 'hybrid',
    subGroup: 'Face + Corner Turns',
    badge: 'Face + corner',
  },
  {
    id: 'time-machine',
    tabId: 'time-machine',
    title: '2×2 Time Machine',
    subtitle: 'Li Chung Man · SMAZ · stickered 2×2 with a dial of 12 numbers on every face, half-dials travel with the layers',
    category: 'hybrid',
    subGroup: 'Layers + Dials',
    badge: 'Dials',
  },
  {
    id: 'dayan-gem-2',
    tabId: 'dayan-gem-2',
    title: 'DaYan Gem Cube II',
    subtitle: 'DaYan · 6 squares 90° + 12 edges 180°, jumbles · truncated octahedron, 66 pieces, 126 stickers · Gem 2',
    category: 'hybrid',
    subGroup: 'DaYan Gem Cubes',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-3',
    tabId: 'dayan-gem-3',
    title: 'DaYan Gem Cube III',
    subtitle: 'DaYan · Scott Bedard · 6 squares 90° + 8 hexagons 120° · truncated octahedron, 68 pieces, 128 stickers · Gem 3',
    category: 'hybrid',
    subGroup: 'DaYan Gem Cubes',
    badge: '14-Axis',
  },
  {
    id: 'dayan-gem-7',
    tabId: 'dayan-gem-7',
    title: 'DaYan Gem Cube VII',
    subtitle: 'DaYan · 6 squares 90° + 12 hexagons 180°, jumbles · chamfered cube, 92 pieces, 180 stickers · Gem 7',
    category: 'hybrid',
    subGroup: 'DaYan Gem Cubes',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-10',
    tabId: 'dayan-gem-10',
    title: 'DaYan Gem 10 Cube',
    subtitle: 'DaYan · 6 squares 90° + 12 edges 180°, jumbles · truncated octahedron, 36 pieces, 72 stickers · Gem X',
    category: 'hybrid',
    subGroup: 'DaYan Gem Cubes',
    badge: '18-Axis Jumble',
  },
  {
    id: 'limcube-hexagram-octahedron',
    tabId: 'limcube-hexagram-octahedron',
    title: 'LimCube Hexagram Octahedron',
    subtitle: 'LimCube · 3x3x3 and Skewb in one octahedron: six corners turning 90° and eight faces turning 120°',
    category: 'hybrid',
    subGroup: 'Corner + Face Turns',
    badge: '3×3×3 + Skewb',
  },
  {
    id: 'mf8-sun-cube',
    tabId: 'mf8-sun-cube',
    title: 'MF8 Sun Cube',
    subtitle: 'MF8 · 122-piece 45°-jumbling 6-axis cube (25 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '45° Jumble',
  },
  {
    id: 'mf8-sun-cube-bandaged',
    tabId: 'mf8-sun-cube-bandaged',
    title: 'MF8 Bandaged Sun Cube',
    subtitle: 'MF8 · 98-piece partially bandaged 45° Sun Cube (21 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: 'Bandaged 45°',
  },
  {
    id: 'dayan-bagua-cube',
    tabId: 'dayan-bagua-cube',
    title: 'DaYan Bagua Cube',
    subtitle: 'DaYan · Daqing Bao · 146-piece 45°-jumbling 6-axis cube',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '45° Jumble',
  },
  {
    id: 'mf8-quantum-cube-v1',
    tabId: 'mf8-quantum-cube-v1',
    title: 'MF8 Quantum Cube V1',
    subtitle: 'MF8 · 233-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, one diagonal per face, 23 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v2',
    tabId: 'mf8-quantum-cube-v2',
    title: 'MF8 Quantum Cube V2',
    subtitle: 'MF8 · 233-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, no Central X, 25 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v3',
    tabId: 'mf8-quantum-cube-v3',
    title: 'MF8 Quantum Cube V3',
    subtitle: 'MF8 · 263-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, one diagonal and Central X, 26 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v4',
    tabId: 'mf8-quantum-cube-v4',
    title: 'MF8 Quantum Cube V4',
    subtitle: 'MF8 · 263-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, 28 shapes/face)',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-6',
    tabId: 'dayan-gem-6',
    title: 'DaYan Gem Cube VI',
    subtitle: 'DaYan · 6 shallow wheels turning 45° over deep 90° layers · 30-sided, 194 pieces, 390 stickers · Gem 6',
    category: 'mixup',
    subGroup: '45° Face Turns',
    subGroupId: 'eighth-turns',
    badge: '45° Wheels',
  },
  {
    id: 'pitcher-insanity-cube',
    tabId: 'pitcher-insanity-cube',
    title: 'Pitcher Insanity Cube',
    subtitle: "Calvin's Puzzle · David Pitcher · 6 tilted D₃ axes, 17 pieces + core, 7 stickers/face",
    category: 'tilted',
    subGroup: 'Many-Axis Jumblers',
    badge: 'Tilted Jumble',
  },
  {
    id: 'galaxy-hexastar-prism',
    tabId: 'galaxy-hexastar-prism',
    title: 'Galaxy Hexastar Prism',
    subtitle: 'Galaxy Puzzle · Wei-Chen Guo · hexagonal dipyramid, 12 tilted halves + 6 slices, 194 pieces',
    category: 'tilted',
    subGroup: 'Many-Axis Jumblers',
    badge: 'Prism Jumble',
  },
  {
    id: 'lanlan-andromeda-cube',
    tabId: 'lanlan-andromeda-cube',
    title: 'LanLan Andromeda Cube',
    subtitle: 'LanLan · David Pitcher · 24 snub-cube axes, 116 moving pieces, jumbling only',
    category: 'tilted',
    subGroup: 'Many-Axis Jumblers',
    badge: '24-Axis Jumble',
  },
  {
    id: 'dayan-shuangfeiyan',
    tabId: 'dayan-shuangfeiyan',
    title: 'DaYan ShuangFeiYan',
    subtitle: 'DaYan · Daqing Bao · 16 tetrahedral axes (60° H + jumbling P), 86 moving pieces',
    category: 'tilted',
    subGroup: 'Tetrahedral Axes',
    badge: '16-Axis Jumble',
  },
  {
    id: 'dayan-biyiniao',
    tabId: 'dayan-biyiniao',
    title: 'DaYan BiYiNiao',
    subtitle: 'DaYan · Daqing Bao · 12 tetrahedral P axes (4 fixed corners), 34 moving pieces · Bi Yi Niao',
    category: 'tilted',
    subGroup: 'Tetrahedral Axes',
    badge: '12-Axis Jumble',
  },
  {
    id: 'maltese-gear-cube',
    tabId: 'maltese-gear-cube',
    title: 'Maltese Gear Cube',
    subtitle: "Meffert's · Oskar van Deventer · 90° geared faces & 24 tilting gears",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: 'Geared',
  },
  {
    id: 'davids-gear-cube',
    tabId: 'davids-gear-cube',
    title: "David's Gear Cube",
    subtitle: "Meffert's · David Tzur & Oskar van Deventer · 9:12 corner-to-centre gears",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: 'Geared',
  },
  {
    id: 'geared-mixup',
    tabId: 'geared-mixup',
    title: 'Geared Mixup',
    subtitle: "Meffert's · Oskar van Deventer · 16:4 geared corners, 18 four-tooth gears & 78 stickers",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: '45° Mixup',
  },
  {
    id: 'gear-shift',
    tabId: 'gear-shift',
    title: 'Gear Shift',
    subtitle: "Meffert's · Oskar van Deventer (Bram Cohen) · Pull-apart 8-tooth & 5-tooth corner gears",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: 'Pull-Apart',
  },
  {
    id: 'brams-gear-2x2',
    tabId: 'brams-gear-2x2',
    title: 'Bram & Oskar Gear 2×2',
    subtitle: "Calvin's Puzzle · Bram Cohen & Oskar van Deventer · 2×2 + 8 seven-tooth equatorial gears",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: '7-Tooth 2×2',
  },
  {
    id: 'brams-gear-2x2-plus',
    tabId: 'brams-gear-2x2-plus',
    title: 'Bram & Oskar Gear 2×2 Plus',
    subtitle: "Calvin's Puzzle · Bram Cohen & Oskar van Deventer · 6-tooth gears + 8 exposed stickered sliders",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: '6T + Sliders',
  },
  {
    id: 'gear-5x5',
    tabId: 'gear-5x5',
    title: 'Gear 5×5×5',
    subtitle: 'CubeTwist · Oskar van Deventer · 4:40 geared wing layers turning at half speed',
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: '5×5 Geared',
  },
  {
    id: 'timur-gear-octahedron',
    tabId: 'timur-gear-octahedron',
    title: 'Timur Corner-Turning Gear Octahedron',
    subtitle: "Timur Evbatyrov · Meffert's / Calvin's Puzzle, 2013 · corner turns that roll eighteen 8-tooth gears",
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: 'Geared',
  },
  {
    id: 'lanlan-gear-megaminx',
    tabId: 'lanlan-gear-megaminx',
    title: 'LanLan Gear Megaminx',
    subtitle: 'LanLan · Runchuan Lan · Gear Cube in the shape of a dodecahedron',
    category: 'gears',
    subGroup: 'Standalone Gear Engines',
    subGroupId: 'standalone-gears',
    badge: '12 Gears',
  },
  {
    id: 'square-1',
    tabId: 'square-1',
    title: 'Square-1',
    subtitle: 'Karel Hršel & Vojtěch Kopský · shape-shifting 30° and 60° pieces, WCA scrambles · Back to Square One, Cube 21',
    category: 'shape',
    subGroup: 'Square-1',
    badge: 'Shape-shifting',
  },
  {
    id: 'ji-2x2x6-sq2',
    tabId: 'ji-2x2x6-sq2',
    title: 'Ji Camouflage 2×2×6 SQ2',
    subtitle: 'Ji · TheCubicle Camouflage · 2×2×2 whose corners carry 64 wedges, four Square-2 rings in 22.5° steps, shape-shifting',
    category: 'shape',
    subGroup: 'Square-1',
    badge: 'Shape-shifting',
  },
  {
    id: 'limcube-discrete-pyraminx',
    tabId: 'limcube-discrete-pyraminx',
    title: 'LimCube Discrete Pyraminx',
    subtitle: 'LimCube · Guan Yang · 2×2×2 core under a pyraminx, six turning edge bars, shape-shifting',
    category: 'shape',
    subGroup: 'Shape Mods',
    badge: 'Shape',
  },
  {
    id: 'lee-pyraminx-2',
    tabId: 'lee-pyraminx-2',
    title: 'Lee Pyraminx II',
    subtitle: 'Lee · Skewb inside a tetrahedron, solved with its halves twisted by 30° · 14 pieces, 28 stickers',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Skewb',
  },
  {
    id: 'limcube-trefoil-1',
    tabId: 'limcube-trefoil-1',
    title: 'LimCube Trefoil Tetrahedron V1',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, twelve colours · 52 pieces, shape-shifting',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Shape-Shift',
  },
  {
    id: 'limcube-trefoil-2',
    tabId: 'limcube-trefoil-2',
    title: 'LimCube Trefoil Tetrahedron V2',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, one colour per face · 52 pieces, shape-shifting',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Shape-Shift',
  },
  {
    id: 'limcube-trefoil-3',
    tabId: 'limcube-trefoil-3',
    title: 'LimCube Trefoil Tetrahedron V3',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, one colour per corner · 52 pieces, shape-shifting',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Shape-Shift',
  },
  {
    id: 'diansheng-carnation-tetrahedron',
    tabId: 'diansheng-carnation-tetrahedron',
    title: 'DianSheng Galaxy Carnation Tetrahedron',
    subtitle: 'DianSheng · corners turn by 60°; three turned corners unlock a face layer · 20 pieces, stickerless',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Hidden Cuts',
  },
  {
    id: 'qiyi-clover-pyraminx',
    tabId: 'qiyi-clover-pyraminx',
    title: 'QiYi Clover Pyraminx',
    subtitle: 'QiYi · 3×3×3 with round cuts, 6 edges turning by 90° · 22 pieces, 28 stickers',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Round Cuts',
  },
  {
    id: 'zepuzzles-tricky-pyraminx',
    tabId: 'zepuzzles-tricky-pyraminx',
    title: 'ZePuzzles Tricky Pyraminx',
    subtitle: 'ZePuzzles · 3×3×3 dressed as a Pyraminx, 6 edges turning by 90° · 22 pieces, shape-shifting',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: '3×3×3',
  },
  {
    id: 'lefun-gemini-pyraminx',
    tabId: 'lefun-gemini-pyraminx',
    title: 'LeFun Gemini Pyraminx',
    subtitle: 'A. J. Lu · 1×3×3 tilted inside a tetrahedron, 4 half turns · 9 pieces, one colour, shape-shifting',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: '1×3×3',
  },
  {
    id: 'lee-3-axis-mutabilis-pyraminx',
    tabId: 'lee-3-axis-mutabilis-pyraminx',
    title: 'Lee 3-Axis Mutabilis Pyraminx',
    subtitle: "Lee · Rubik's Cheese in a tetrahedron, three planes through one line, half turns · 6 pieces, 16 stickers",
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Cheese',
  },
  {
    id: 'lanlan-star-pyraminx',
    tabId: 'lanlan-star-pyraminx',
    title: 'LanLan Star Pyraminx',
    subtitle: 'LanLan · Curvy Hexagram Pyraminx · 12 axes, each a corner with one edge · every turn jumbles',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-oskar-more-madness-pyraminx',
    tabId: 'mf8-oskar-more-madness-pyraminx',
    title: 'MF8 More Madness Pyraminx',
    subtitle: 'Oskar van Deventer · triangular dipyramid with 6 turning faces · 26 pieces, 48 stickers · every turn jumbles',
    category: 'shape',
    subGroup: 'Shape-Shifting Tetrahedra',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-duo-axis-cube',
    tabId: 'mf8-duo-axis-cube',
    title: 'MF8 Duo Axis Cube',
    subtitle: 'MF8 · AJ Lu · Axis Cube frame over a 3×3×5, every corner and edge split in two',
    category: 'shape',
    subGroup: 'Shape Mods',
    // Shown in the selector chip in place of the group's own name.
    badge: 'Shape Mod',
  },
  {
    id: 'moyu-puppet-cube-1',
    tabId: 'moyu-puppet-cube-1',
    title: 'MoYu Puppet Cube I',
    subtitle: 'MoYu MeiLong · Offset 3×3 core, fused 2×2×2 Antipodal Block & dynamic bandaging',
    category: 'shape',
    subGroup: 'Off-Centre Cores',
    badge: 'Bandaged',
  },
  {
    id: 'moyu-puppet-cube-2',
    tabId: 'moyu-puppet-cube-2',
    title: 'MoYu Puppet Cube II',
    subtitle: 'MoYu MeiLong · Offset 3×3 core, 26 pieces, exposed 3×3 subgrid & M/E/S slices',
    category: 'shape',
    subGroup: 'Off-Centre Cores',
    badge: '2×2 / 3×3',
  },
  ...ICOSA_PUZZLES.map((p) => ({ ...p, tabId: p.id })),
  // Each joins the sub-group it names (buildAllEntries).
  ...PRISMS.map((p) => ({ ...p, tabId: p.id })),
  ...CLOCKS.map((c) => ({ ...c, tabId: c.id })),
  ...BANDAGED.map((p) => ({ ...p, tabId: p.id })),
  ...SHAPE_MODS.map((p) => ({ ...p, tabId: p.id })),
  ...GRID_MODS.map((p) => ({ ...p, tabId: p.id })),
  ...REMOLDS.map((p) => ({ ...p, tabId: p.id })),
  ...CUBEMODS.map((p) => ({ ...p, tabId: p.id })),
  ...ASSORTED.map((p) => ({ ...p, tabId: p.id })),
];

const FAMILY_LABEL = new Map<CuboidFamilyId, string>(CUBOID_FAMILIES.map((f) => [f.id, f.label]));
const GEAR3_FAMILY_LABEL = new Map<Gear3FamilyId, string>(GEAR3_FAMILIES.map((f) => [f.id, f.label]));

const MIXUP_FAMILY_LABEL = new Map<MixupFamily, string>(
  MIXUP_FAMILIES.map((f) => [f.id, f.label]),
);

const categoryName = (id: LibraryCategoryId): string => LIBRARY_CATEGORIES.find((c) => c.id === id)?.label ?? id;

function buildAllEntries(): readonly LibraryEntry[] {
  const entries: LibraryEntry[] = [];

  for (const item of NON_CUBOID_ENTRIES) {
    if (!isPuzzleTabReleased(item.tabId)) continue;
    const href = puzzleHref(item.tabId);
    const group = puzzleGroupOf(item.id);
    // The library opens the first model of a group; the others are found by their names.
    if (group && group.models[0].id !== item.id) continue;
    const others = NON_CUBOID_ENTRIES.filter((e) => e !== item && group?.models.some((m) => m.id === e.id) && isPuzzleTabReleased(e.tabId));
    entries.push({
      ...item,
      ...(group && { title: group.title, subtitle: group.subtitle, models: [item, ...others].map((e) => e.tabId) }),
      href,
      searchText: `${item.title} ${item.subtitle} ${others.map((e) => `${e.title} ${e.subtitle}`).join(' ')} ${group?.title ?? ''} ${categoryName(item.category)} ${item.subGroup ?? ''} ${item.badge ?? ''}`
        .toLowerCase()
        .replace(/×/g, 'x'),
    });
  }

  for (const spec of GEAR3_RELEASED_CATALOG) {
    const subGroup = GEAR3_FAMILY_LABEL.get(spec.family) ?? 'Gear Cubes';
    const href = `?puzzle=gear-3x3&gear=${encodeURIComponent(spec.id)}`;
    entries.push({
      id: `gear3:${spec.id}`,
      tabId: 'gear-3x3',
      gear3Id: spec.id,
      title: spec.name,
      subtitle: `${spec.producer} · ${spec.designer} · ${spec.dimsLabel}`,
      category: 'gears',
      subGroup,
      subGroupId: spec.family,
      badge: spec.badge,
      href,
      searchText: `${spec.name} ${spec.shortName} ${spec.designer} ${spec.producer} ${spec.dimsLabel} ${spec.summary} ${subGroup} gear 3x3`
        .toLowerCase()
        .replace(/×/g, 'x'),
    });
  }

  for (const spec of CUBOID_CATALOG) {
    // Route CrazyBad 4×4×5 straight to its dedicated high-detail app so there is zero duplication!
    const isCrazyBadDedicated = spec.id === '4x4x5-crazybad';
    const tabId: PuzzleTabId = isCrazyBadDedicated ? 'crazybad-4x4x5' : 'cuboids';
    const href = isCrazyBadDedicated
      ? puzzleHref('crazybad-4x4x5')
      : `?puzzle=cuboids&cuboid=${encodeURIComponent(spec.id)}`;
    const subGroup = FAMILY_LABEL.get(spec.family) ?? 'Cuboids';
    const badge =
      spec.capFaces
        ? `${spec.capFaces.length}-Cap`
        : spec.splitStyle === 'roadblock-v1' || spec.splitStyle === 'roadblock-v2'
          ? 'RB'
          : spec.splitStyle === 'rotated-mid-3' || spec.splitStyle === 'split-centers-9'
            ? 'Type II'
            : spec.rule === 'extended'
              ? 'Ext'
              : spec.shiftY
                ? 'Shift'
                : spec.rule !== 'domino' || spec.family === 'cubes'
                  ? '90°'
                  : '180°';
    const tileLabel = spec.dimsLabel.split(' · ')[0];
    const dimsAscii = spec.dimsLabel.replace(/×/g, 'x');
    const nameAscii = spec.name.replace(/×/g, 'x');

    entries.push({
      id: isCrazyBadDedicated ? 'crazybad-4x4x5' : `cuboid:${spec.id}`,
      tabId,
      cuboidId: isCrazyBadDedicated ? undefined : spec.id,
      title: isCrazyBadDedicated ? 'CrazyBad 4×4×5 Cuboid' : spec.name,
      subtitle: `${spec.designer} · ${spec.dimsLabel}`,
      category: 'cuboids',
      subGroup,
      subGroupId: spec.family,
      badge,
      tileLabel,
      href,
      searchText: `${spec.name} ${nameAscii} ${spec.shortName} ${spec.dimsLabel} ${dimsAscii} ${spec.designer} ${subGroup} ${spec.rule} ${spec.summary} cuboid`.toLowerCase(),
    });
  }

  for (const spec of MIXUP_CATALOG) {
    const subGroup = MIXUP_FAMILY_LABEL.get(spec.family) ?? 'Mixup Cubes';
    const href = `?puzzle=mixup&mixup=${encodeURIComponent(spec.id)}`;
    const badge =
      spec.middleStepDeg === 30
        ? '30°'
        : spec.family === 'edge-split'
          ? 'Split'
          : spec.family === 'plus'
            ? 'Plus'
            : spec.family.startsWith('sonmum')
              ? 'Son'
              : '45°';
    const nameAscii = spec.name.replace(/×/g, 'x');
    const brandSearch =
      spec.family === 'limcube4v4'
        ? `limcube fangshi master mixup ${spec.id === 'limcube-4x4-mixup-i' ? 'i 1' : spec.id === 'limcube-4x4-mixup-ii' ? 'ii 2' : 'iv 4'}`
        : spec.family === 'limcube-master'
        ? `limcube fangshi guan yang master mixup ${spec.id.split('-').pop()}`
        : spec.family.startsWith('sonmum')
          ? `mf8 son mum son-mum${spec.credit?.includes('Armbrust') ? ' armbrust ambrust' : ''}${spec.family === 'sonmum' ? ' shallow' : ''}`
          : `witeden oskar${spec.octa ? ' octahedral octahedron you yuchun' : ''}`;
    entries.push({
      id: `mixup:${spec.id}`,
      tabId: 'mixup',
      mixupId: spec.id,
      title: spec.name,
      subtitle: `${spec.credit ?? 'WitEden · Oskar'} · ${spec.expectedPieces} pieces · ${spec.expectedStickers} stickers`,
      category: 'mixup',
      subGroup,
      subGroupId: spec.family === 'sonmum4-v2' ? 'sonmum' : spec.family,
      badge,
      href,
      searchText: `${spec.name} ${nameAscii} ${spec.shortName} ${spec.summary} ${subGroup} ${brandSearch} mixup ${spec.layers.join('x')}`.toLowerCase(),
    });
  }

  // Category chips in their own order; inside a category the order above (sub-group by sub-group) stays.
  const rank = (e: LibraryEntry) => LIBRARY_CATEGORIES.findIndex((c) => c.id === e.category);
  // Puzzles listed later (`...PRISMS`, `...BANDAGED` and so on) join the sub-group they belong to.
  const groupOf = (e: LibraryEntry) => `${e.category} ${e.subGroupId ?? e.subGroup}`;
  const place = new Map([...new Set(entries.map(groupOf))].map((g, i) => [g, i]));
  return entries.sort((a, b) => rank(a) - rank(b) || place.get(groupOf(a))! - place.get(groupOf(b))!);
}

export const PUZZLE_LIBRARY: readonly LibraryEntry[] = buildAllEntries();

export type GearSubFamilyId = Gear3FamilyId | 'standalone-gears';
/** Sub-families of the Mixup & 45° category: the mixup families, plus the face-turning 45° cubes. */
export type MixupSubFamilyId = MixupFamily | 'eighth-turns';

/** Filter the puzzle library by optional search text, category, and cuboid/gear/mixup sub-family. */
export function filterPuzzleLibrary(
  query: string,
  category: LibraryCategoryId | 'all',
  subFamily: CuboidFamilyId | GearSubFamilyId | MixupSubFamilyId | 'all' = 'all',
): LibraryEntry[] {
  const terms = query
    .trim()
    .toLowerCase()
    .replace(/×/g, 'x')
    .split(/\s+/)
    .filter(Boolean);

  return PUZZLE_LIBRARY.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (
      (category === 'cuboids' || category === 'gears' || category === 'mixup') &&
      subFamily !== 'all' &&
      entry.subGroupId !== subFamily
    ) {
      return false;
    }
    for (const term of terms) {
      if (!entry.searchText.includes(term)) return false;
    }
    return true;
  });
}

/** Resolve the currently active library entry from URL tab + params. */
export function activeLibraryEntry(tabId: PuzzleTabId, params: URLSearchParams): LibraryEntry {
  if (tabId === 'cuboids') {
    const spec = getCuboidSpec(params.get('cuboid'));
    if (spec.id === '4x4x5-crazybad') {
      return PUZZLE_LIBRARY.find((e) => e.id === 'crazybad-4x4x5')!;
    }
    return PUZZLE_LIBRARY.find((e) => e.cuboidId === spec.id) ?? PUZZLE_LIBRARY[0];
  }
  if (tabId === 'gear-3x3') {
    const spec = getReleasedGear3Spec(params.get('gear'));
    return PUZZLE_LIBRARY.find((e) => e.gear3Id === spec.id) ?? PUZZLE_LIBRARY[0];
  }
  if (tabId === 'mixup') {
    const spec = getMixupSpec(params.get('mixup') ?? params.get('model'));
    return PUZZLE_LIBRARY.find((e) => e.mixupId === spec.id) ?? PUZZLE_LIBRARY[0];
  }
  const shared = PUZZLE_LIBRARY.find((e) => e.models?.includes(tabId));
  if (shared) return { ...shared, tabId };
  return PUZZLE_LIBRARY.find((e) => e.tabId === tabId) ?? PUZZLE_LIBRARY[0];
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const ICON_SEARCH =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const ICON_CHEVRON =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const ICON_CLOSE =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const ICON_GRID =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

export interface PuzzleSwitcherHandle {
  /** Open the library, showing one category if given (otherwise whatever was last shown). */
  open(category?: LibraryCategoryId | 'all'): void;
  close(): void;
  setActiveEntry(entry: LibraryEntry): void;
}

/**
 * Mount the permanent, uncluttered top Switcher Pill into `navEl` and attach the searchable
 * Glassmorphism Puzzle Library modal to `document.body`. `initialTab` is null on the landing page,
 * where no puzzle is open.
 */
export function mountPuzzleSwitcher(
  navEl: HTMLElement,
  initialTab: PuzzleTabId | null,
  params: URLSearchParams,
  base = './',
): PuzzleSwitcherHandle {
  let current: LibraryEntry | null = initialTab ? activeLibraryEntry(initialTab, params) : null;
  let activeCat: LibraryCategoryId | 'all' = 'all';
  let activeSubFam: CuboidFamilyId | GearSubFamilyId | MixupSubFamilyId | 'all' = 'all';
  let query = '';
  let isOpen = false;
  let returnFocus: HTMLElement | null = null;

  // 1. Sleek floating trigger pill replacing the overflowing horizontal tab bar.
  navEl.className = 'puzzles puzzles--switcher';
  navEl.innerHTML = /* html */ `
    <button type="button" class="switcher__trigger" data-ref="trigger" aria-haspopup="dialog" aria-expanded="false" title="Browse all ${PUZZLE_LIBRARY.length} puzzles (Ctrl+K or /)">
      <span class="switcher__icon" data-ref="icon">${ICON_GRID}</span>
      <span class="switcher__text">
        <span class="switcher__name" data-ref="name"></span>
        <span class="switcher__cat" data-ref="cat"></span>
      </span>
      <span class="switcher__count">${PUZZLE_LIBRARY.length}</span>
      <kbd class="switcher__kbd">/</kbd>
      <span class="switcher__chev">${ICON_CHEVRON}</span>
    </button>
  `;

  const triggerBtn = navEl.querySelector<HTMLButtonElement>('[data-ref="trigger"]')!;
  const iconEl = navEl.querySelector<HTMLElement>('[data-ref="icon"]')!;
  const nameEl = navEl.querySelector<HTMLElement>('[data-ref="name"]')!;
  const catEl = navEl.querySelector<HTMLElement>('[data-ref="cat"]')!;

  // 2. Full searchable Puzzle Library modal/drawer (only categories with >= 1 puzzle render chips).
  const activeCategories = LIBRARY_CATEGORIES.filter((c) =>
    PUZZLE_LIBRARY.some((e) => e.category === c.id),
  );

  const modal = document.createElement('div');
  modal.className = 'plib-backdrop';
  modal.id = 'puzzle-library';
  modal.hidden = true;
  modal.innerHTML = /* html */ `
    <div class="plib" role="dialog" aria-modal="true" aria-labelledby="plib-title">
      <div class="plib__top">
        <div class="plib__head">
          <h2 id="plib-title" class="plib__title">Puzzle Library</h2>
          <span class="plib__meta" data-ref="matchCount"></span>
          <button type="button" class="plib__close" data-ref="close" aria-label="Close puzzle library">${ICON_CLOSE}</button>
        </div>
        <div class="plib__search-wrap">
          <span class="plib__search-icon">${ICON_SEARCH}</span>
          <input type="search" class="plib__search" data-ref="search" placeholder="Search ${PUZZLE_LIBRARY.length} puzzles (e.g. 3x5x7, gear, floppy, shifted, Oskar…)" autocomplete="off" spellcheck="false" />
        </div>
        <div class="plib__cats" role="tablist" aria-label="Puzzle categories">
          <button type="button" class="plib__chip is-on" data-cat="all" role="tab" aria-selected="true">All (${PUZZLE_LIBRARY.length})</button>
          ${activeCategories
            .map((c) => {
              const n = PUZZLE_LIBRARY.filter((e) => e.category === c.id).length;
              return `<button type="button" class="plib__chip" data-cat="${c.id}" role="tab" aria-selected="false">${esc(c.label)} (${n})</button>`;
            })
            .join('')}
        </div>
        <div class="plib__subcats" data-ref="subcats" hidden>
          <button type="button" class="plib__subchip is-on" data-sub="all">All cuboids</button>
          ${CUBOID_FAMILIES.map(
            (f) =>
              `<button type="button" class="plib__subchip" data-sub="${f.id}">${esc(f.shortLabel)}</button>`,
          ).join('')}
        </div>
        <div class="plib__subcats" data-ref="gearSubcats" hidden>
          <button type="button" class="plib__subchip is-on" data-gsub="all">All gear puzzles</button>
          ${GEAR3_FAMILIES.map(
            (f) =>
              `<button type="button" class="plib__subchip" data-gsub="${f.id}">${esc(f.shortLabel)}</button>`,
          ).join('')}
          <button type="button" class="plib__subchip" data-gsub="standalone-gears">Standalone</button>
        </div>
        <div class="plib__subcats" data-ref="mixupSubcats" hidden>
          <button type="button" class="plib__subchip is-on" data-msub="all">All</button>
          <button type="button" class="plib__subchip" data-msub="eighth-turns">45° face turns</button>
          ${MIXUP_FAMILIES.map(
            (f) =>
              `<button type="button" class="plib__subchip" data-msub="${f.id}">${esc(f.label)}</button>`,
          ).join('')}
        </div>
      </div>
      <div class="plib__body" data-ref="body"></div>
    </div>
  `;
  document.body.appendChild(modal);

  const searchInput = modal.querySelector<HTMLInputElement>('[data-ref="search"]')!;
  const matchCountEl = modal.querySelector<HTMLElement>('[data-ref="matchCount"]')!;
  const subcatsEl = modal.querySelector<HTMLElement>('[data-ref="subcats"]')!;
  const gearSubcatsEl = modal.querySelector<HTMLElement>('[data-ref="gearSubcats"]')!;
  const mixupSubcatsEl = modal.querySelector<HTMLElement>('[data-ref="mixupSubcats"]')!;
  const bodyEl = modal.querySelector<HTMLElement>('[data-ref="body"]')!;
  const closeBtn = modal.querySelector<HTMLButtonElement>('[data-ref="close"]')!;

  function categoryLabel(id: LibraryCategoryId): string {
    return LIBRARY_CATEGORIES.find((c) => c.id === id)?.label ?? id;
  }

  function entryIconHref(entry: LibraryEntry): string {
    if (entry.cuboidId) return cuboidFaviconHref(entry.cuboidId, base);
    if (entry.gear3Id) return gear3FaviconHref(entry.gear3Id, base);
    if (entry.mixupId) return mixupFaviconHref(entry.mixupId, base);
    return faviconHref(entry.tabId, base);
  }

  function updateTrigger(): void {
    if (!current) return;
    nameEl.textContent = current.title;
    catEl.textContent = current.subGroup ?? categoryLabel(current.category);
    const fav = entryIconHref(current);
    iconEl.innerHTML = `<img src="${esc(fav)}" alt="" width="20" height="20" class="switcher__fav" />`;
  }

  function renderList(): void {
    const items = filterPuzzleLibrary(query, activeCat, activeSubFam);
    matchCountEl.textContent =
      items.length === PUZZLE_LIBRARY.length
        ? `${items.length} puzzles`
        : `${items.length} of ${PUZZLE_LIBRARY.length}`;
    subcatsEl.hidden = activeCat !== 'cuboids';
    gearSubcatsEl.hidden = activeCat !== 'gears';
    mixupSubcatsEl.hidden = activeCat !== 'mixup';

    if (items.length === 0) {
      bodyEl.innerHTML = `<p class="plib__empty">No puzzles match “${esc(query)}”. Try searching by dimensions (like <code>3x5x7</code> or <code>2x2x4</code>), mechanic (<code>shifted</code>, <code>gear</code>), or designer.</p>`;
      return;
    }

    // Group items cleanly by section label (preserving catalog order).
    const sections = new Map<string, LibraryEntry[]>();
    for (const item of items) {
      const heading = !item.subGroup
        ? categoryLabel(item.category)
        : activeCat === item.category
          ? item.subGroup
          : `${categoryLabel(item.category)} · ${item.subGroup}`;
      let list = sections.get(heading);
      if (!list) {
        list = [];
        sections.set(heading, list);
      }
      list.push(item);
    }

    const html: string[] = [];
    for (const [heading, group] of sections) {
      const isCompact = group.every((g) => g.category === 'cuboids');
      html.push(`
        <section class="plib__section">
          <h3 class="plib__section-head"><span>${esc(heading)}</span><span class="plib__section-n">${group.length}</span></h3>
          <div class="plib__grid${isCompact ? ' plib__grid--cuboids' : ''}">
            ${group
              .map((item) => {
                const isActive = item.id === current?.id;
                const visual = `<img class="plib__thumb" src="${esc(entryIconHref(item))}" alt="" width="34" height="34" loading="lazy" />`;
                return `<a class="plib__card${isActive ? ' is-current' : ''}" href="${esc(item.href)}" data-entry="${esc(item.id)}"${item.cuboidId ? ` data-cuboid="${esc(item.cuboidId)}"` : ''}${item.gear3Id ? ` data-gear3="${esc(item.gear3Id)}"` : ''}${item.mixupId ? ` data-mixup="${esc(item.mixupId)}"` : ''}${isActive ? ' aria-current="page"' : ''}>
                  ${visual}
                  <span class="plib__card-info">
                    <span class="plib__card-title">${esc(item.title)}</span>
                    <span class="plib__card-sub">${esc(item.subtitle)}</span>
                  </span>
                  ${item.badge ? `<span class="plib__badge">${esc(item.badge)}</span>` : ''}
                </a>`;
              })
              .join('')}
          </div>
        </section>
      `);
    }
    bodyEl.innerHTML = html.join('');

    // Fast in-place cuboid switch when already inside the Cuboids tab (normal left-click only;
    // middle-click / Ctrl-click still opens a new browser tab natively!).
    bodyEl.querySelectorAll<HTMLAnchorElement>('a.plib__card[data-cuboid]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const win = window as unknown as { cuboids?: { select?: (id: string) => void } };
        if (initialTab === 'cuboids' && win.cuboids?.select) {
          e.preventDefault();
          win.cuboids.select(a.dataset.cuboid!);
          close();
        }
      });
    });

    bodyEl.querySelectorAll<HTMLAnchorElement>('a.plib__card[data-gear3]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const win = window as unknown as { gear3?: { select?: (id: string) => void } };
        if (initialTab === 'gear-3x3' && win.gear3?.select) {
          e.preventDefault();
          win.gear3.select(a.dataset.gear3!);
          close();
        }
      });
    });

    bodyEl.querySelectorAll<HTMLAnchorElement>('a.plib__card[data-mixup]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const win = window as unknown as { mixup?: { select?: (id: string) => void } };
        if (initialTab === 'mixup' && win.mixup?.select) {
          e.preventDefault();
          win.mixup.select(a.dataset.mixup!);
          close();
        }
      });
    });
  }

  function open(category?: LibraryCategoryId | 'all'): void {
    if (category) selectCategory(category);
    if (isOpen) return;
    isOpen = true;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    triggerBtn.setAttribute('aria-expanded', 'true');
    renderList();
    searchInput.focus();
    searchInput.select();
  }

  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    modal.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
    (returnFocus && returnFocus !== document.body ? returnFocus : triggerBtn).focus();
  }

  triggerBtn.addEventListener('click', () => (isOpen ? close() : open()));
  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderList();
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = bodyEl.querySelector<HTMLAnchorElement>('a.plib__card');
      if (first) {
        e.preventDefault();
        first.click();
      }
    }
  });

  function selectCategory(category: LibraryCategoryId | 'all'): void {
    activeCat = category;
    activeSubFam = 'all';
    modal.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((x) => {
      const on = x.dataset.cat === activeCat;
      x.classList.toggle('is-on', on);
      x.setAttribute('aria-selected', String(on));
    });
    modal.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((x) =>
      x.classList.toggle('is-on', x.dataset.sub === 'all'),
    );
    modal.querySelectorAll<HTMLButtonElement>('[data-gsub]').forEach((x) =>
      x.classList.toggle('is-on', x.dataset.gsub === 'all'),
    );
    modal.querySelectorAll<HTMLButtonElement>('[data-msub]').forEach((x) =>
      x.classList.toggle('is-on', x.dataset.msub === 'all'),
    );
    renderList();
  }

  modal.querySelectorAll<HTMLButtonElement>('[data-cat]').forEach((b) => {
    b.addEventListener('click', () => selectCategory(b.dataset.cat as LibraryCategoryId | 'all'));
  });

  modal.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((b) => {
    b.addEventListener('click', () => {
      activeSubFam = b.dataset.sub as CuboidFamilyId | 'all';
      modal.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((x) =>
        x.classList.toggle('is-on', x.dataset.sub === activeSubFam),
      );
      renderList();
    });
  });

  modal.querySelectorAll<HTMLButtonElement>('[data-gsub]').forEach((b) => {
    b.addEventListener('click', () => {
      activeSubFam = b.dataset.gsub as GearSubFamilyId | 'all';
      modal.querySelectorAll<HTMLButtonElement>('[data-gsub]').forEach((x) =>
        x.classList.toggle('is-on', x.dataset.gsub === activeSubFam),
      );
      renderList();
    });
  });

  modal.querySelectorAll<HTMLButtonElement>('[data-msub]').forEach((b) => {
    b.addEventListener('click', () => {
      activeSubFam = b.dataset.msub as MixupSubFamilyId | 'all';
      modal.querySelectorAll<HTMLButtonElement>('[data-msub]').forEach((x) =>
        x.classList.toggle('is-on', x.dataset.msub === activeSubFam),
      );
      renderList();
    });
  });

  // Global keyboard shortcut: Ctrl+K / Cmd+K or `/` opens the library; Escape closes it.
  window.addEventListener('keydown', (e) => {
    if (isOpen && e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isOpen) close();
      else open();
      return;
    }
    const target = e.target as HTMLElement | null;
    const typing =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
      e.preventDefault();
      open();
    }
  });

  // Keep the trigger pill synchronized whenever the Cuboids or 3×3 Gear Family app switches models in-place.
  window.addEventListener('cuboid-selected', (e: Event) => {
    const id = (e as CustomEvent<{ id?: string }>).detail?.id;
    if (!id) return;
    const next =
      id === '4x4x5-crazybad'
        ? PUZZLE_LIBRARY.find((entry) => entry.id === 'crazybad-4x4x5')
        : PUZZLE_LIBRARY.find((entry) => entry.cuboidId === id);
    if (next) {
      current = next;
      updateTrigger();
      if (isOpen) renderList();
    }
  });
  window.addEventListener('gear3-selected', (e: Event) => {
    const id = (e as CustomEvent<{ id?: string }>).detail?.id;
    if (!id) return;
    const next = PUZZLE_LIBRARY.find((entry) => entry.gear3Id === id);
    if (next) {
      current = next;
      updateTrigger();
      if (isOpen) renderList();
    }
  });
  window.addEventListener('mixup-model-changed', (e: Event) => {
    const id = (e as CustomEvent<{ id?: string }>).detail?.id;
    if (!id) return;
    const next = PUZZLE_LIBRARY.find((entry) => entry.mixupId === id);
    if (next) {
      current = next;
      updateTrigger();
      if (isOpen) renderList();
    }
  });

  updateTrigger();

  return {
    open,
    close,
    setActiveEntry(entry: LibraryEntry) {
      current = entry;
      updateTrigger();
      if (isOpen) renderList();
    },
  };
}
