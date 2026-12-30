import { CLOCKS } from '../clocks/ids';
import { GEARWORKS } from '../gearworks/ids';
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
import { ROUNDS } from '../rounds/ids';
import { CUBEMODS } from '../cubemods/ids';
import { CLASSIFICATION, type LibraryCategoryId, PLACEMENTS } from './classification';
import {
  type PuzzleTabId,
  isPuzzleTabReleased,
  puzzleHref,
} from './puzzleTabs';
import { familyOf, mainOf } from './variants';

/**
 * The puzzle library: every puzzle once, with its texts and its place in the classification (classification.ts). Puzzles that
 * are another one with other stickers share its entry (variants.ts); the Variants tab beside the puzzle leads to them.
 *
 * A new one-off puzzle needs one entry in `NON_CUBOID_ENTRIES`, its place in classification.ts and a lazy import in
 * src/apps/loader.ts. The window that shows the library is puzzleSwitcher.ts.
 */

export type { LibraryCategoryId } from './classification';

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
  /** How many versions of the puzzle there are, on the entry that stands for all of them (variants.ts). */
  readonly versions?: number;
  readonly title: string;
  readonly subtitle: string;
  readonly category: LibraryCategoryId;
  /** The section of the category, such as "Dino Cubes". */
  readonly subGroup: string;
  /** Short note (e.g. '60°', 'Jumble', 'Geared', 'Ext', 'Shift', '90°'). */
  readonly badge?: string;
  readonly href: string;
  /** Lowercased search haystack (name, designer, family, mechanics, aliases). */
  readonly searchText: string;
}

/** What the lists of puzzles say; the classification adds the rest. */
type ListedEntry = Omit<LibraryEntry, 'href' | 'searchText' | 'category' | 'subGroup'>;

export interface CategoryMeta {
  readonly id: LibraryCategoryId;
  readonly label: string;
  readonly turns: string;
}

/** In the order of the library, and of the landing page's tiles (src/landing/content.ts). */
export const LIBRARY_CATEGORIES: readonly CategoryMeta[] = CLASSIFICATION;

const NON_CUBOID_ENTRIES: readonly ListedEntry[] = [
  {
    id: 'kilominx',
    tabId: 'kilominx',
    title: 'Kilominx',
    subtitle: 'David Litwin · corners-only Megaminx, 12 faces turning in fifths, 20 corners, 60 stickers · ShengShou speed version',
    badge: 'Fifth turns',
  },
  {
    id: 'master-kilominx',
    tabId: 'master-kilominx',
    title: 'Master Kilominx',
    subtitle: 'David Gugl · 4-layer Kilominx on the Gigaminx mechanism, 12 faces, 240 stickers · face and slice turns · ShengShou build',
    badge: 'Fifth turns',
  },
  {
    id: 'elite-kilominx',
    tabId: 'elite-kilominx',
    title: 'Elite Kilominx',
    subtitle: 'Grégoire Pfennig · 6-layer Kilominx on the Teraminx mechanism, 12 faces, 540 stickers · face and slice turns · ShengShou build',
    badge: 'Fifth turns',
  },
  {
    id: 'kilominx-8x8',
    tabId: 'kilominx-8x8',
    title: '8×8 Kilominx',
    subtitle: 'ShengShou · 8x8 Royal Kilominx, 8 layers on the Petaminx mechanism, 12 faces, 972 stickers · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'megaminx',
    tabId: 'megaminx',
    title: 'Megaminx',
    subtitle: 'Uwe Meffert · dodecahedron, 12 faces turning in fifths, 62 pieces, 132 stickers · face turns only',
    badge: 'Fifth turns',
  },
  {
    id: 'gigaminx',
    tabId: 'gigaminx',
    title: 'Gigaminx',
    subtitle: 'Tyler Fox · 5-layer Megaminx, 12 faces turning in fifths, 242 pieces, 372 stickers · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'teraminx',
    tabId: 'teraminx',
    title: 'Teraminx',
    subtitle: 'Andrew Cormier · 7-layer Megaminx, 12 faces turning in fifths, 542 pieces, 732 stickers · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'petaminx',
    tabId: 'petaminx',
    title: 'Petaminx',
    subtitle: 'Andrew Cormier · 9-layer Megaminx, 12 faces turning in fifths, 962 pieces, 1212 stickers · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: '1x1-megaminx',
    tabId: '1x1-megaminx',
    title: '1×1 Megaminx',
    subtitle: 'TheCubicle · one solid dodecahedron with 12 stickers, always solved · 1 piece',
    badge: 'No turns',
  },
  {
    id: 'shengshou-examinx',
    tabId: 'shengshou-examinx',
    title: 'ShengShou Examinx',
    subtitle: 'ShengShou · 11-layer Megaminx, 12 faces turning in fifths, 1502 pieces, stickerless · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-zettaminx',
    tabId: 'shengshou-zettaminx',
    title: 'ShengShou Zettaminx',
    subtitle: 'ShengShou · 13-layer Megaminx, 12 faces turning in fifths, 2162 pieces, stickerless · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-yottaminx',
    tabId: 'shengshou-yottaminx',
    title: 'ShengShou Yottaminx',
    subtitle: 'ShengShou · 15-layer Megaminx, 12 faces turning in fifths, 2942 pieces, stickerless · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'shengshou-ronnaminx',
    tabId: 'shengshou-ronnaminx',
    title: 'ShengShou Ronnaminx',
    subtitle: 'ShengShou · 17-layer Megaminx, 12 faces turning in fifths, 3842 pieces, stickerless · face and slice turns',
    badge: 'Fifth turns',
  },
  {
    id: 'hanoiminx',
    tabId: 'hanoiminx',
    title: 'Hanoiminx',
    subtitle: 'Mai Phu Son · truncated tetrahedron, 4 domed hexagons and 4 triangles turn · 38 pieces',
    badge: '120° turns',
  },
  {
    id: 'void-hanoiminx',
    tabId: 'void-hanoiminx',
    title: 'Void Hanoiminx',
    subtitle: 'Mai Phu Son · the Hanoiminx without its four triangle centres, open to the inside · 34 pieces',
    badge: '120° turns',
  },
  {
    id: 'mf8-constrained-megaminx',
    tabId: 'mf8-constrained-megaminx',
    title: 'MF8 Constrained Megaminx',
    subtitle: 'MF8 · Megaminx whose faces each stop one step either side of home · 62 pieces',
    badge: 'Limited 72° turns',
  },
  {
    id: 'aj-split-megaminx',
    tabId: 'aj-split-megaminx',
    title: 'AJ Split Megaminx',
    subtitle: 'AJ · Megaminx with every corner and edge split in two, half layers come free when they line up · 112 pieces',
    badge: '72° turns',
  },
  {
    id: 'mf8-multi-dodecahedron',
    tabId: 'mf8-multi-dodecahedron',
    title: 'MF8 Multi Dodecahedron',
    subtitle: 'MF8 · Master Pentultimate with windows and a Megaminx ball inside · 184 pieces',
    badge: '72° turns',
  },
  {
    id: 'mf8-skewby-multi-dodecahedron',
    tabId: 'mf8-skewby-multi-dodecahedron',
    title: 'MF8 Skewby Multi Dodecahedron',
    subtitle: 'MF8 · Pentultimate with windows and a Pyraminx Crystal ball inside, twelve faces that each turn half of it · 82 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-mercury',
    tabId: 'dayan-crazy-megaminx-mercury',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Mercury',
    subtitle: 'DaYan and MF8 · white and silver circles turn with their face, ten stay · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-venus',
    tabId: 'dayan-crazy-megaminx-venus',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Venus',
    subtitle: 'DaYan and MF8 · 3 circles turn with their face, 9 stay · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-earth',
    tabId: 'dayan-crazy-megaminx-earth',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Earth',
    subtitle: 'DaYan and MF8 · 4 circles turn with their face, 8 stay · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-mars',
    tabId: 'dayan-crazy-megaminx-mars',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Mars',
    subtitle: 'DaYan and MF8 · 6 circles turn with their face, 6 stay · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-jupiter',
    tabId: 'dayan-crazy-megaminx-jupiter',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Jupiter',
    subtitle: 'DaYan and MF8 · white and silver circles stay, ten turn with their face · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-saturn',
    tabId: 'dayan-crazy-megaminx-saturn',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Saturn',
    subtitle: 'DaYan and MF8 · 6 circles stay, 6 turn with their face · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-uranus',
    tabId: 'dayan-crazy-megaminx-uranus',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Uranus',
    subtitle: 'DaYan and MF8 · 4 circles stay, 8 turn with their face · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'dayan-crazy-megaminx-neptune',
    tabId: 'dayan-crazy-megaminx-neptune',
    title: 'DaYan + MF8 Crazy Megaminx Plus: Neptune',
    subtitle: 'DaYan and MF8 · 6 circles stay, 6 turn with their face · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'shengshou-crazy-megaminx',
    tabId: 'shengshou-crazy-megaminx',
    title: 'ShengShou Crazy Megaminx',
    subtitle: 'ShengShou · centres and five lens-shaped edges stay when their face turns, stickerless · 122 pieces',
    badge: '72° turns',
  },
  {
    id: 'calvins-crazy-megaminx',
    tabId: 'calvins-crazy-megaminx',
    title: "Calvin's Crazy Megaminx",
    subtitle: "Calvin's Puzzle · full-function, padlocks on twelve circles that stay · 122 pieces",
    badge: '72° turns',
  },
  {
    id: 'aj-double-crazy-megaminx',
    tabId: 'aj-double-crazy-megaminx',
    title: 'AJ Double Crazy Megaminx',
    subtitle: 'AJ · two circles on every face: four faces take both along, four one, four none · 302 pieces',
    badge: '72° turns',
  },
  {
    id: 'mf8-triple-crazy-megaminx',
    tabId: 'mf8-triple-crazy-megaminx',
    title: 'MF8 Triple-Crazy Megaminx',
    subtitle: 'MF8 · three circles on every face, codes 000, 001, 011 and 111 on three faces each · 422 pieces',
    badge: '72° turns',
  },
  {
    id: 'mf8-crazy-curvy-megaminx',
    tabId: 'mf8-crazy-curvy-megaminx',
    title: 'MF8 Crazy Curvy Megaminx',
    subtitle: 'MF8 · full-function, curved cuts, twelve circles that stay when their face turns · 182 pieces',
    badge: '72° turns',
  },
  {
    id: 'pyraminx-crystal',
    tabId: 'pyraminx-crystal',
    title: 'QJ Pyraminx Crystal',
    subtitle: 'Aleh Hladzilin, Uwe Meffert · QJ · deep-cut Megaminx without centres, 12 faces turning in fifths · 50 pieces, 120 stickers',
    badge: 'Fifth turns',
  },
  {
    id: 'mf8-starminx-2',
    tabId: 'mf8-starminx-2',
    title: 'MF8 Starminx II',
    subtitle: 'MF8 · Aleh Hladzilin\'s Starminx, 12 faces turning in fifths past the star\'s inner lines · 102 pieces, 132 stickers',
    badge: 'Star cuts',
  },
  {
    id: 'mf8-curvy-starminx',
    tabId: 'mf8-curvy-starminx',
    title: 'MF8 Curvy Starminx',
    subtitle: 'MF8 · Starminx with bowl-shaped cuts, 12 faces turning in fifths · 122 pieces, 192 stickers',
    badge: 'Curved cuts',
  },
  {
    id: 'evgeniy-curvy-megaminx',
    tabId: 'evgeniy-curvy-megaminx',
    title: 'Evgeniy Curvy Megaminx',
    subtitle: 'Evgeniy Grigoriev · Calvin\'s Puzzle · Megaminx with rounded cuts, 12 faces turning in fifths · 62 pieces',
    badge: 'Curved cuts',
  },
  {
    id: 'mf8-sunminx',
    tabId: 'mf8-sunminx',
    title: 'MF8 Sunminx',
    subtitle: 'MF8 · Mr. Fok · jumbling face-turning dodecahedron, curved cuts, 302 pieces, 372 stickers · 36° turns',
    badge: '36° Jumble',
  },
  {
    id: 'mefferts-4d8',
    tabId: 'mefferts-4d8',
    title: "Meffert's 4D8",
    subtitle: 'Heinz Molidor · eight-pointed star, 2×2×2 inside, 8 tips that also turn on their own, 32 stickers in 4 colours',
    badge: '2×2×2 + tips',
  },
  {
    id: 'mf8-heavens-eyes',
    tabId: 'mf8-heavens-eyes',
    title: "MF8 Heaven's Eyes",
    subtitle: "mf8 · Mr. Fok · the Sunminx's pieces on a rhombic dodecahedron, 36° turns, jumbling",
    badge: '36° Jumble',
  },
  {
    id: 'mf8-big-dipper',
    tabId: 'mf8-big-dipper',
    title: 'MF8 Big Dipper',
    subtitle: "mf8 · Mr. Fok · Heaven's Eyes with one half twisted: a trapezo-rhombic dodecahedron, 36° turns, jumbling",
    badge: '36° Jumble',
  },
  {
    id: 'mf8-cullinan-cube',
    tabId: 'mf8-cullinan-cube',
    title: 'MF8 Cullinan Cube',
    subtitle: 'mf8 · Mr. Fok · Sunminx pieces on a cut-off pentagonal dipyramid with twelve turning faces, 36° turns, jumbling',
    badge: '36° Jumble',
  },
  {
    id: 'xj-tutt-starminx',
    tabId: 'xj-tutt-starminx',
    title: 'XJ Tutt-Starminx',
    subtitle: 'XJ · paper_yuan · truncated icosahedron, 20 turning hexagons, star-cut pentagons',
    badge: '44.5° Jumble',
  },
  {
    id: 'mf8-void-megaminx-pentultimate',
    tabId: 'mf8-void-megaminx-pentultimate',
    title: 'MF8 Void Megaminx Pentultimate',
    subtitle: 'mf8 · hollow dodecahedron cut through its middle, a pentagonal hole in every face',
    badge: 'Void',
  },
  {
    id: 'mf8-void-master-pentultimate',
    tabId: 'mf8-void-master-pentultimate',
    title: 'MF8 Void Master Pentultimate',
    subtitle: 'mf8 · Mr. Fok · hollow Master Pentultimate, two deep cuts per axis',
    badge: 'Void',
  },
  {
    id: 'fto',
    tabId: 'fto',
    title: 'Face-Turning Octahedron',
    subtitle: 'David Pitcher · 8 triangular faces turning in thirds, 42 moving pieces, 72 stickers · two centre orbits',
    badge: 'Third turns',
  },
  {
    id: 'master-fto',
    tabId: 'master-fto',
    title: 'Master FTO',
    subtitle: 'Tom van der Zanden · mf8 · 4-layer FTO, 8 faces turning in thirds, 86 moving pieces, 128 stickers · face, wide & slice turns',
    badge: '4 layers',
  },
  {
    id: 'cto',
    tabId: 'cto',
    title: 'Corner-Turning Octahedron',
    subtitle: 'DianSheng Galaxy CTO · 6 corners turning in quarters, tips + 2nd ring, 24 pieces, 72 stickers',
    badge: '5 layers',
  },
  {
    id: 'master-cto',
    tabId: 'master-cto',
    title: 'Master CTO',
    subtitle: 'ZePuzzles Master CTO · 7-layer corner-turning octahedron, tips + 2-layer + wide, 56 pieces, 128 stickers',
    badge: '7 layers',
  },
  {
    id: 'pyraminx',
    tabId: 'pyraminx',
    title: 'Pyraminx',
    subtitle: 'Uwe Meffert · tetrahedron, 4 corners turning in thirds plus 4 tips, 36 stickers · WCA scrambles',
    badge: 'WCA',
  },
  {
    id: 'master-pyraminx',
    tabId: 'master-pyraminx',
    title: 'Master Pyraminx',
    subtitle: 'ShengShou, QiYi · four-layer tetrahedron, 4 corners turning in thirds, 64 stickers',
    badge: '4 layers',
  },
  {
    id: 'mefferts-vulcano',
    tabId: 'mefferts-vulcano',
    title: "Meffert's Vulcano",
    subtitle: 'Timur Evbatyrov · Trignis · four fused Pyraminxes, 4 axes with four layers, 120° turns · 36 pieces, 96 stickers',
    badge: 'Fused',
  },
  {
    id: 'qiyi-duomo-cube',
    tabId: 'qiyi-duomo-cube',
    title: 'QiYi DuoMo Cube',
    subtitle: 'Justin Eplett · tetrahedron with round cuts, 4 corner cups turning in thirds · 14 pieces, 28 stickers',
    badge: 'Round Cuts',
  },
  {
    id: 'shengshou-q-platypus-3',
    tabId: 'shengshou-q-platypus-3',
    title: 'ShengShou Q-Platypus V3',
    subtitle: 'ShengShou · four columns that turn by 60° and four face layers by 120° · 56 pieces, stickerless',
    badge: 'Columns',
  },
  {
    id: 'heshu-gear-pyraminx',
    tabId: 'heshu-gear-pyraminx',
    title: 'HeShu Gear Pyraminx',
    subtitle: 'Timur Evbatyrov · HeShu, Meffert\'s · Pyraminx with 9-tooth corners and 6-tooth edges that roll as a layer turns · 24 stickers',
    badge: 'Gears',
  },
  {
    id: 'yuxin-5x5-pyraminx',
    tabId: 'yuxin-5x5-pyraminx',
    title: 'YuXin 5×5 Pyraminx',
    subtitle: 'YuXin · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 tiles',
    badge: '5 layers',
  },
  {
    id: 'mefferts-professor-pyraminx',
    tabId: 'mefferts-professor-pyraminx',
    title: "Meffert's Professor Pyraminx",
    subtitle: 'Timur Evbatyrov · five-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 54 pieces, 100 stickers',
    badge: '5 layers',
  },
  {
    id: 'shengshou-6x6-pyraminx',
    tabId: 'shengshou-6x6-pyraminx',
    title: 'ShengShou 6×6 Pyraminx',
    subtitle: 'ShengShou · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 tiles',
    badge: '6 layers',
  },
  {
    id: 'timur-royal-pyraminx',
    tabId: 'timur-royal-pyraminx',
    title: "Calvin's Royal Pyraminx",
    subtitle: 'Timur Evbatyrov · six-layer tetrahedron with puffed-up faces, 4 axes, 120° turns · 86 pieces, 144 stickers',
    badge: '6 layers',
  },
  {
    id: 'mefferts-tetraminx-mod',
    tabId: 'mefferts-tetraminx-mod',
    title: "Meffert's Tetraminx (Mod)",
    subtitle: "Meffert's · Pyraminx without tips, raised tiles on the cut-off corners · 10 pieces, 28 stickers",
    badge: 'No Tips',
  },
  {
    id: 'qiyi-dna-pyraminx',
    tabId: 'qiyi-dna-pyraminx',
    title: 'QiYi DNA Pyraminx',
    subtitle: 'QiYi · Pyraminx of see-through bars, tips grown onto the corners · 10 pieces, stickerless',
    badge: 'Lattice',
  },
  {
    id: 'qiyi-dimension-pyraminx',
    tabId: 'qiyi-dimension-pyraminx',
    title: 'QiYi Dimension Pyraminx',
    subtitle: 'QiYi · Pyraminx in smoky clear plastic with outlined triangles · 14 pieces, 36 tiles',
    badge: 'Clear',
  },
  {
    id: 'qiyi-volcano-pyraminx',
    tabId: 'qiyi-volcano-pyraminx',
    title: 'QiYi Volcano Pyraminx',
    subtitle: 'QiYi · Pyraminx coloured as a mountain, three sides alike · 14 pieces, 36 stickers',
    badge: '3 colours',
  },
  {
    id: 'mefferts-flat-jing-pyraminx',
    tabId: 'mefferts-flat-jing-pyraminx',
    title: "Flat Jing's Pyraminx",
    subtitle: "Meffert's · Halpern-Meier tetrahedron, one deep cut on each of 4 axes, 120° turns · 14 pieces, 28 stickers",
    badge: 'Deep Cut',
  },
  {
    id: 'qj-jing-pyraminx',
    tabId: 'qj-jing-pyraminx',
    title: "QJ Jing's Pyraminx",
    subtitle: 'Adam G. Cowan · Halpern-Meier tetrahedron with puffed-up faces, a Skewb inside · 14 pieces, 28 stickers',
    badge: 'Skewb',
  },
  {
    id: 'shengshou-void-pyraminx',
    tabId: 'shengshou-void-pyraminx',
    title: 'ShengShou Void Pyraminx',
    subtitle: 'ShengShou · Halpern-Meier tetrahedron with open middles · 10 pieces, 24 stickers',
    badge: 'Void',
  },
  {
    id: 'qiyi-tori-pyraminx',
    tabId: 'qiyi-tori-pyraminx',
    title: 'QiYi Tori Pyraminx',
    subtitle: 'QiYi · four holed plates and six strips round 4 corner axes, 120° turns · 10 pieces, stickerless',
    badge: 'Void',
  },
  {
    id: 'kanyon-fot-face-obstructed-tetrahedron',
    tabId: 'kanyon-fot-face-obstructed-tetrahedron',
    title: 'Kanyon Face Obstructed Tetrahedron',
    subtitle: 'Kanyon · FOT · faces turn while their circles stay, two edges get in the way · 24 pieces, stickerless',
    badge: 'Bandaged',
  },
  {
    id: 'moyu-pyraminx-duo',
    tabId: 'moyu-pyraminx-duo',
    title: 'MoYu Pyraminx Duo',
    subtitle: 'Rob Stegmann & Oskar van Deventer · 4 corners and 4 centres, 120° turns · 8 pieces, 16 stickers',
    badge: 'Oskar',
  },
  {
    id: 'moyu-corner-twist-pyraminx',
    tabId: 'moyu-corner-twist-pyraminx',
    title: 'MoYu Corner Twist Pyraminx',
    subtitle: 'MoYu · four corners and nothing else, 120° turns · 4 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'moyu-bead-pyraminx',
    tabId: 'moyu-bead-pyraminx',
    title: 'MoYu Bead Pyraminx',
    subtitle: 'MoYu · four corners and a round bead on every face, 120° turns · 8 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'moyu-boomerang-pyraminx',
    tabId: 'moyu-boomerang-pyraminx',
    title: 'MoYu Boomerang Pyraminx',
    subtitle: 'MoYu · nothing but six edges, turning round the corners by 120° · 6 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'moyu-windmill-pyraminx',
    tabId: 'moyu-windmill-pyraminx',
    title: 'MoYu Windmill Pyraminx',
    subtitle: 'MoYu · six edges and four triangles, turning round the corners by 120° · 10 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'moyu-triangle-pyraminx',
    tabId: 'moyu-triangle-pyraminx',
    title: 'MoYu Triangle Pyraminx',
    subtitle: 'MoYu · corners, edges and four triangles, 120° turns · 14 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'moyu-maple-leaf-pyraminx',
    tabId: 'moyu-maple-leaf-pyraminx',
    title: 'MoYu Maple Leaf Pyraminx',
    subtitle: 'MoYu · corners with three leaves and six edges, 120° turns · 10 pieces, stickerless',
    badge: 'Beginner',
  },
  {
    id: 'qiyi-coin-pyraminx',
    tabId: 'qiyi-coin-pyraminx',
    title: 'QiYi Coin Pyraminx',
    subtitle: 'QiYi · corners and round coins turn by 120° · 20 pieces, 28 stickers',
    badge: 'Discs',
  },
  {
    id: 'yj-petal-pyraminx',
    tabId: 'yj-petal-pyraminx',
    title: 'YJ Petal Pyraminx',
    subtitle: 'YJ · Crazy Pyraminx · Pyraminx with a turning disc on every face · 34 pieces, stickerless',
    badge: 'Discs',
  },
  {
    id: 'calvins-crazy-pyraminx',
    tabId: 'calvins-crazy-pyraminx',
    title: "Calvin's Crazy Pyraminx",
    subtitle: "Calvin's Puzzle · Pyraminx with a turning circle on every face · 34 pieces, 48 stickers",
    badge: 'Discs',
  },
  {
    id: 'calvins-time-wheel-pyraminx',
    tabId: 'calvins-time-wheel-pyraminx',
    title: "Calvin's Time Wheel Pyraminx",
    subtitle: "Calvin's Puzzle · Pyraminx with a turning disc numbered 1 to 6 on every face · 34 pieces, 48 stickers",
    badge: 'Discs',
  },
  {
    id: 'mf8-starminx-1',
    tabId: 'mf8-starminx-1',
    title: 'MF8 Starminx I',
    subtitle: 'MF8 · Dino Dodecahedron, 20 corners turning in thirds, edges meet at star points · 62 pieces, 120 stickers',
    badge: 'Third turns',
  },
  {
    id: 'meilong-rediminx',
    tabId: 'meilong-rediminx',
    title: 'MFJS MeiLong Rediminx',
    subtitle: 'MoFangJiaoShi · 20 corners turning in thirds with round cuts, stickerless · 62 pieces',
    badge: 'Third turns',
  },
  {
    id: 'mf8-bauhinia-rex-dodecahedron',
    tabId: 'mf8-bauhinia-rex-dodecahedron',
    title: 'MF8 Bauhinia Rex Dodecahedron',
    subtitle: 'MF8 · 20 corners turning in thirds and jumbling, round cuts that cross in flowers · 162 pieces, 192 stickers',
    badge: 'Round cuts',
  },
  {
    id: 'verypuzzle-megaminx-ball-c1',
    tabId: 'verypuzzle-megaminx-ball-c1',
    title: 'VeryPuzzle Megaminx Ball C1',
    subtitle: 'VeryPuzzle #60, Megaminx Ball V1.0 · Megaminx as a ball with two hexagons that are in line with one neighbour at a time · 66 pieces',
    badge: '72° and 60° turns',
  },
  {
    id: 'mf8-bauhinia-ball',
    tabId: 'mf8-bauhinia-ball',
    title: 'MF8 Bauhinia Ball',
    subtitle: 'MF8 · Bauhinia Dodecahedron as a ball, 20 corners turning in thirds and jumbling · 182 pieces',
    badge: 'Ball',
  },
  {
    id: 'mf8-elite-skewb-cube',
    tabId: 'mf8-elite-skewb-cube',
    title: 'MF8 Elite Skewb Cube',
    subtitle: 'MF8 · Andrew Cormier · corner-turning cube, three cuts on each of 4 axes, 150 stickers · Elite Cube',
    badge: 'Corner-turning',
  },
  {
    id: 'dayan-7x7-skewb',
    tabId: 'dayan-7x7-skewb',
    title: 'DaYan 7x7 Skewb',
    subtitle: 'DaYan · Daqing Bao · Compy Skewb with freed tips, five cuts on each of 4 axes, 150 stickers · Seven Cube',
    badge: 'Corner-turning',
  },
  {
    id: 'yuxin-multi-skewb-cube',
    tabId: 'yuxin-multi-skewb-cube',
    title: 'YuXin Multi-Skewb Cube',
    subtitle: 'YuXin · Master Skewb shell with windows onto a ball that turns with it · Multi Cube by Grégoire Pfennig',
    badge: 'Corner-turning',
  },
  {
    id: 'mfjs-meilong-polaris',
    tabId: 'mfjs-meilong-polaris',
    title: 'MFJS MeiLong Polaris Cube',
    subtitle: 'MoYu MFJS · 60° corner twists lock/unlock 120° Skewb turns, 4-pointed star centers, 24 edge triangles',
    badge: 'Corner-turning',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-1',
    tabId: 'mfjs-meilong-skewb-mixup-1',
    title: 'MFJS MeiLong Skewb Mixup I',
    subtitle: 'MoYu MFJS · 60° Skewb turns align pairs of semicircular center inserts for 180° mixup flips · HunYuan Oblique V1',
    badge: 'Jumbling',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-2',
    tabId: 'mfjs-meilong-skewb-mixup-2',
    title: 'MFJS MeiLong Skewb Mixup II',
    subtitle: 'MoYu MFJS · quarter-circle center inserts allow 90° shape-shifting wing turns after 60° Skewb cuts · HunYuan Oblique V2',
    badge: 'Shape-shifting',
  },
  {
    id: 'mfjs-meilong-skewb-mixup-3',
    tabId: 'mfjs-meilong-skewb-mixup-3',
    title: 'MFJS MeiLong Skewb Mixup III',
    subtitle: 'MoYu MFJS · centers split into thirds for 60°/120°/180° shape-shifting circle turns · HunYuan Oblique V3',
    badge: 'Shape-shifting',
  },
  {
    id: 'lanlan-mosaic-cube',
    tabId: 'lanlan-mosaic-cube',
    title: 'LanLan Mosaic Cube',
    subtitle: 'LanLan · corner-turning cube, two spherical cut depths per corner, 52 moving pieces · Curvy Mosaic Cube',
    badge: 'Corner-turning',
  },
  {
    id: 'carls-bubbloid-5x5x4',
    tabId: 'carls-bubbloid-5x5x4',
    title: "Carl's Bubbloid 5×5×4",
    subtitle: "Calvin's · Carl Hoff · corner-turning cuboid, 8 spherical cuts, 60 moving pieces · Bubbleoid",
    badge: 'Corner-turning',
  },
  {
    id: 'carls-bubbloid-4x4x5',
    tabId: 'carls-bubbloid-4x4x5',
    title: "Carl's Bubbloid 4×4×5",
    subtitle: "Calvin's · Carl Hoff · corner-turning cuboid, 8 spherical cuts, 52 moving pieces · Bubbloid 122",
    badge: 'Corner-turning',
  },
  {
    id: 'aj-bauhinia-dodecahedron-ii',
    tabId: 'aj-bauhinia-dodecahedron-ii',
    title: 'AJ Bauhinia Dodecahedron II',
    subtitle: 'AJ · Jason Smith · corner-turning dodecahedron, 20 spherical cuts, 182 pieces, 252 stickers · Radiolarian 3, jumbling',
    badge: 'Jumble',
  },
  {
    id: 'dayan-gem-4',
    tabId: 'dayan-gem-4',
    title: 'DaYan Gem Cube IV',
    subtitle: 'DaYan · 8 hexagons turning 120° in four layers, one cut through the centre · truncated octahedron, 80 pieces, 128 stickers · Gem 4',
    badge: '4-Layer',
  },
  {
    id: 'dayan-gem-5',
    tabId: 'dayan-gem-5',
    title: 'DaYan Gem Cube V',
    subtitle: 'DaYan · 4 axes, shallow and deep hexagons turning 120° · truncated octahedron, 32 pieces, 56 stickers · Gem 5',
    badge: 'Off-Centre',
  },
  {
    id: 'dayan-gem-8',
    tabId: 'dayan-gem-8',
    title: 'DaYan Gem Cube VIII',
    subtitle: 'DaYan · 4 axes with three layers, all turns 120° · truncated tetrahedron, 38 pieces, 68 stickers · Gem 8',
    badge: 'Tetrahedron',
  },
  {
    id: 'diansheng-dual-octahedron',
    tabId: 'diansheng-dual-octahedron',
    title: 'DianSheng Galaxy Dual Octahedron',
    subtitle: 'DianSheng · Trajber octahedron, a 3x3x3 in an octahedron: six corners turning 90°',
    badge: '3×3×3 Octahedron',
  },
  {
    id: 'lanlan-4x4-octahedron',
    tabId: 'lanlan-4x4-octahedron',
    title: 'LanLan 4×4 Octahedron',
    subtitle: 'LanLan · 4x4x4 in the shape of an octahedron: six corners turning 90° in two layers each',
    badge: '4×4×4 Octahedron',
  },
  {
    id: 'mf8-vergo-pentagram',
    tabId: 'mf8-vergo-pentagram',
    title: 'MF8 & Vergo Pentagram',
    subtitle: 'mf8 · Eric Vergo · deep-cut corner-turning dodecahedron with a pentagram on every face, jumbling',
    badge: '20 axes',
  },
  {
    id: 'aj-4x4-curvy-dinominx',
    tabId: 'aj-4x4-curvy-dinominx',
    title: 'AJ 4x4 Curvy Dinominx',
    subtitle: 'AJ, 2020 · corner-turning dodecahedron, outer and inner layer at every corner',
    badge: '20 axes',
  },
  {
    id: 'curvy-copter-plus',
    tabId: 'curvy-copter-plus',
    title: 'Curvy Copter Plus',
    subtitle: "Meffert's · Split X-pieces, jumbling & real bandaging",
    badge: 'Jumble',
  },
  {
    id: 'curvy-copter',
    tabId: 'curvy-copter',
    title: 'Curvy Copter',
    subtitle: "Meffert's · Tom van der Zanden · Curved edge-turning & jumbling",
    badge: 'Jumble',
  },
  {
    id: 'lanlan-master-clover-cube',
    tabId: 'lanlan-master-clover-cube',
    title: 'LanLan Master Clover Cube',
    subtitle: 'LanLan · Runchuan Lan · Two-layer clover edge-turner with jumbling · 120 stickers',
    badge: 'Jumble',
  },
  {
    id: 'aj-clover-mastermorphix-plus',
    tabId: 'aj-clover-mastermorphix-plus',
    title: 'AJ Clover Mastermorphix Plus',
    subtitle: 'AJ · Clover tetrahedron, 12 triakis-tetrahedron axes (±67.1° & ±146.4°), 88 stickers · jumbling & shape-shifting',
    badge: 'Jumble',
  },
  {
    id: 'mf8-deceth-cube',
    tabId: 'mf8-deceth-cube',
    title: 'MF8 DeCETH Cube',
    subtitle: 'MF8 · Grégoire Pfennig · deeper cut edge-turning hexahedron, 98 pieces, jumbling · Toru cube',
    badge: 'Deep Edge-Turning',
  },
  {
    id: 'lanlan-sunflower-cube',
    tabId: 'lanlan-sunflower-cube',
    title: 'LanLan Sunflower Cube',
    subtitle: 'LanLan · Runchuan Lan · 24 triakis-octahedron axes (±62.8° & ±148.6°), 102 stickers · jumbling',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'clover-octahedron-fragmentation',
    tabId: 'clover-octahedron-fragmentation',
    title: 'VeryPuzzle Clover Octahedron Fragmentation',
    subtitle: 'VeryPuzzle · edge-turning octahedron, 24 conical cuts, 290 pieces, 416 stickers · shape-shifting & jumbling',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'dayan-gem-1',
    tabId: 'dayan-gem-1',
    title: 'DaYan Gem Cube I',
    subtitle: 'DaYan · 12 edges turning 180°, jumbles · truncated octahedron, 36 pieces, 72 stickers · Gem 1',
    badge: 'Jumble',
  },
  {
    id: 'dayan-gem-9',
    tabId: 'dayan-gem-9',
    title: 'DaYan Gem 9 Cube',
    subtitle: 'DaYan · Master Little Chop · 6 axes with two deep cuts, all turns 180° · truncated octahedron, 122 pieces, 206 stickers · Gem IX',
    badge: 'Deep cut',
  },
  {
    id: 'verypuzzle-clover-octahedron',
    tabId: 'verypuzzle-clover-octahedron',
    title: 'VeryPuzzle Clover Octahedron',
    subtitle: 'VeryPuzzle · Leslie Le · 2017 · two discs on every edge, 98 pieces, 176 stickers · jumbling',
    badge: '24-Axis Jumbler',
  },
  {
    id: 'lanlan-edge-turning-octahedron',
    tabId: 'lanlan-edge-turning-octahedron',
    title: 'Eitan & LanLan Edge Turning Octahedron',
    subtitle: 'Eitan Cher · LanLan · ETO, the octahedral Curvy Copter II: twelve edges turning 180° · shape-shifting & jumbling',
    badge: 'Jumble',
  },
  {
    id: 'mf8-helicopter-ball',
    tabId: 'mf8-helicopter-ball',
    title: 'MF8 Helicopter Ball',
    subtitle: 'MF8 · Helicopter Cube as a ball, 12 edges turning by half and jumbling · 74 pieces',
    badge: 'Ball',
  },
  {
    id: 'mf8-helicopter-dodecahedron',
    tabId: 'mf8-helicopter-dodecahedron',
    title: 'MF8 Helicopter Dodecahedron',
    subtitle: 'MF8 · 30 edges turning by half and jumbling at 63.4° and 116.6° · 122 pieces',
    badge: 'Edge turns',
  },
  {
    id: 'yuxin-petal-dodecahedron',
    tabId: 'yuxin-petal-dodecahedron',
    title: 'YuXin Petal Dodecahedron',
    subtitle: 'YuXin · Flower Dodecahedron, 30 edges turning by half and jumbling at four more angles, stickerless · 122 pieces',
    badge: 'Edge turns',
  },
  {
    id: 'verypuzzle-clover-dodecahedron',
    tabId: 'verypuzzle-clover-dodecahedron',
    title: 'VeryPuzzle Clover Dodecahedron',
    subtitle: 'VeryPuzzle · 60 round cuts, two at each edge, jumbling at 61° and 149.5° · 182 pieces',
    badge: '60 circles',
  },
  {
    id: 'andromeda-dodecahedron',
    tabId: 'andromeda-dodecahedron',
    title: 'Andromeda Dodecahedron',
    subtitle: 'GalaxyPuzzle · 60 round cuts, five on each face, set in a whirl · 302 pieces',
    badge: '60 circles',
  },
  {
    id: 'andromeda-dodecahedron-plus',
    tabId: 'andromeda-dodecahedron-plus',
    title: 'Andromeda Dodecahedron Plus',
    subtitle: 'GalaxyPuzzle · Andromeda Dodecahedron with an extra cut across every petal · 362 pieces',
    badge: '60 circles',
  },
  {
    id: 'lanlan-12-axis-dodecahedron',
    tabId: 'lanlan-12-axis-dodecahedron',
    title: 'LanLan 12-Axis Dodecahedron',
    subtitle: 'LanLan · Oskar van Deventer\'s Crazy Comet: rhombic dodecahedron with six flat corners, 12 jumbling faces · 68 pieces',
    badge: '12 axes',
  },
  {
    id: 'tangram-cube-extreme',
    tabId: 'tangram-cube-extreme',
    title: 'Tangram Cube Extreme',
    subtitle: 'DaYan · Daqing Bao · 60° shape-shifting corners & edge flips',
    badge: '60°',
  },
  {
    id: 'tangram-cube',
    tabId: 'tangram-cube',
    title: 'Tangram Cube',
    subtitle: 'DaYan · Daqing Bao · 120° corner turns & edge flips',
    badge: '120°',
  },
  {
    id: 'lanlan-flower-copter',
    tabId: 'lanlan-flower-copter',
    title: 'LanLan Flower Copter',
    subtitle: 'LanLan · Minh Sanghsu · 20-axis edge+corner jumbler · 92 pieces, 120 stickers',
    badge: '20-Axis Hybrid',
  },
  {
    id: 'lanlan-butterflower-cube',
    tabId: 'lanlan-butterflower-cube',
    title: 'LanLan Butterflower Cube',
    subtitle: 'LanLan · 20-axis hybrid Curvy Copter + 120° shallow corner turns · 84 stickered pieces',
    badge: '20-Axis Hybrid',
  },
  {
    id: 'mf8-twins-skewb',
    tabId: 'mf8-twins-skewb',
    title: 'MF8 Twins Skewb',
    subtitle: 'MF8 · Mr. Fok · jumbling edges and skewb halves, split twin edge pieces, shape-shifting · Twins Cube (Skewb version)',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-skewby-copter-plus',
    tabId: 'mf8-skewby-copter-plus',
    title: 'MF8 Skewby Copter Plus',
    subtitle: 'MF8 · Diogo Sousa · Curvy Copter Plus edges and skewb halves, half-turn skewb stops, shape-shifting',
    badge: 'Jumbling',
  },
  {
    id: 'limcube-skewby-copter-extreme',
    tabId: 'limcube-skewby-copter-extreme',
    title: 'LimCube Skewby Copter Extreme',
    subtitle: 'LimCube · Guan Yang · shallow curvy-copter edges and skewb halves, centre squares, split twin edge pieces · Morpho Aureola',
    badge: 'Jumbling',
  },
  {
    id: 'limcube-3x3-dreidel',
    tabId: 'limcube-3x3-dreidel',
    title: 'LimCube 3x3 Dreidel',
    subtitle: 'LimCube · Guan Yang · 3×3×3 with a cone-cut turn on every corner, 60° steps, shape-shifting · 174 stickers',
    badge: '60°',
  },
  {
    id: 'mf8-grilles-2',
    tabId: 'mf8-grilles-2',
    title: 'MF8 Grilles II',
    subtitle: 'MF8 · Mr. Fok · 3×3 face turns plus corner turns at two depths, 98 pieces · Window Grilles II',
    badge: 'Face + corner',
  },
  {
    id: 'time-machine',
    tabId: 'time-machine',
    title: '2×2 Time Machine',
    subtitle: 'Li Chung Man · SMAZ · stickered 2×2 with a dial of 12 numbers on every face, half-dials travel with the layers',
    badge: 'Dials',
  },
  {
    id: 'os-cube',
    tabId: 'os-cube',
    title: 'OS Cube',
    subtitle: "Ilya Osipov · Calvin's Puzzle · 2×2×2 whose 24 tiles are pushed out or pulled in by magnets · solved with all in or all out · QiYi OS Cube",
    badge: 'Magnets',
  },
  {
    id: 'dayan-gem-2',
    tabId: 'dayan-gem-2',
    title: 'DaYan Gem Cube II',
    subtitle: 'DaYan · 6 squares 90° + 12 edges 180°, jumbles · truncated octahedron, 66 pieces, 126 stickers · Gem 2',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-3',
    tabId: 'dayan-gem-3',
    title: 'DaYan Gem Cube III',
    subtitle: 'DaYan · Scott Bedard · 6 squares 90° + 8 hexagons 120° · truncated octahedron, 68 pieces, 128 stickers · Gem 3',
    badge: '14-Axis',
  },
  {
    id: 'dayan-gem-7',
    tabId: 'dayan-gem-7',
    title: 'DaYan Gem Cube VII',
    subtitle: 'DaYan · 6 squares 90° + 12 hexagons 180°, jumbles · chamfered cube, 92 pieces, 180 stickers · Gem 7',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-10',
    tabId: 'dayan-gem-10',
    title: 'DaYan Gem 10 Cube',
    subtitle: 'DaYan · 6 squares 90° + 12 edges 180°, jumbles · truncated octahedron, 36 pieces, 72 stickers · Gem X',
    badge: '18-Axis Jumble',
  },
  {
    id: 'limcube-hexagram-octahedron',
    tabId: 'limcube-hexagram-octahedron',
    title: 'LimCube Hexagram Octahedron',
    subtitle: 'LimCube · 3x3x3 and Skewb in one octahedron: six corners turning 90° and eight faces turning 120°',
    badge: '3×3×3 + Skewb',
  },
  {
    id: 'mf8-sun-cube',
    tabId: 'mf8-sun-cube',
    title: 'MF8 Sun Cube',
    subtitle: 'MF8 · 122-piece 45°-jumbling 6-axis cube (25 shapes/face)',
    badge: '45° Jumble',
  },
  {
    id: 'mf8-sun-cube-bandaged',
    tabId: 'mf8-sun-cube-bandaged',
    title: 'MF8 Bandaged Sun Cube',
    subtitle: 'MF8 · 98-piece partially bandaged 45° Sun Cube (21 shapes/face)',
    badge: 'Bandaged 45°',
  },
  {
    id: 'dayan-bagua-cube',
    tabId: 'dayan-bagua-cube',
    title: 'DaYan Bagua Cube',
    subtitle: 'DaYan · Daqing Bao · 146-piece 45°-jumbling 6-axis cube',
    badge: '45° Jumble',
  },
  {
    id: 'mf8-quantum-cube-v1',
    tabId: 'mf8-quantum-cube-v1',
    title: 'MF8 Quantum Cube V1',
    subtitle: 'MF8 · 233-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, one diagonal per face, 23 shapes/face)',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v2',
    tabId: 'mf8-quantum-cube-v2',
    title: 'MF8 Quantum Cube V2',
    subtitle: 'MF8 · 233-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, no Central X, 25 shapes/face)',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v3',
    tabId: 'mf8-quantum-cube-v3',
    title: 'MF8 Quantum Cube V3',
    subtitle: 'MF8 · 263-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, one diagonal and Central X, 26 shapes/face)',
    badge: '18-Axis Jumble',
  },
  {
    id: 'mf8-quantum-cube-v4',
    tabId: 'mf8-quantum-cube-v4',
    title: 'MF8 Quantum Cube V4',
    subtitle: 'MF8 · 263-piece 18-axis hybrid (6 faces 45° + 12 edges jumbling, 28 shapes/face)',
    badge: '18-Axis Jumble',
  },
  {
    id: 'dayan-gem-6',
    tabId: 'dayan-gem-6',
    title: 'DaYan Gem Cube VI',
    subtitle: 'DaYan · 6 shallow wheels turning 45° over deep 90° layers · 30-sided, 194 pieces, 390 stickers · Gem 6',
    badge: '45° Wheels',
  },
  {
    id: 'pitcher-insanity-cube',
    tabId: 'pitcher-insanity-cube',
    title: 'Pitcher Insanity Cube',
    subtitle: "Calvin's Puzzle · David Pitcher · 6 tilted D₃ axes, 17 pieces + core, 7 stickers/face",
    badge: 'Tilted Jumble',
  },
  {
    id: 'galaxy-hexastar-prism',
    tabId: 'galaxy-hexastar-prism',
    title: 'Galaxy Hexastar Prism',
    subtitle: 'Galaxy Puzzle · Wei-Chen Guo · hexagonal dipyramid, 12 tilted halves + 6 slices, 194 pieces',
    badge: 'Prism Jumble',
  },
  {
    id: 'lanlan-andromeda-cube',
    tabId: 'lanlan-andromeda-cube',
    title: 'LanLan Andromeda Cube',
    subtitle: 'LanLan · David Pitcher · 24 snub-cube axes, 116 moving pieces, jumbling only',
    badge: '24-Axis Jumble',
  },
  {
    id: 'dayan-shuangfeiyan',
    tabId: 'dayan-shuangfeiyan',
    title: 'DaYan ShuangFeiYan',
    subtitle: 'DaYan · Daqing Bao · 16 tetrahedral axes (60° H + jumbling P), 86 moving pieces',
    badge: '16-Axis Jumble',
  },
  {
    id: 'dayan-biyiniao',
    tabId: 'dayan-biyiniao',
    title: 'DaYan BiYiNiao',
    subtitle: 'DaYan · Daqing Bao · 12 tetrahedral P axes (4 fixed corners), 34 moving pieces · Bi Yi Niao',
    badge: '12-Axis Jumble',
  },
  {
    id: 'maltese-gear-cube',
    tabId: 'maltese-gear-cube',
    title: 'Maltese Gear Cube',
    subtitle: "Meffert's · Oskar van Deventer · 90° geared faces & 24 tilting gears",
    badge: 'Geared',
  },
  {
    id: 'davids-gear-cube',
    tabId: 'davids-gear-cube',
    title: "David's Gear Cube",
    subtitle: "Meffert's · David Tzur & Oskar van Deventer · 9:12 corner-to-centre gears",
    badge: 'Geared',
  },
  {
    id: 'geared-mixup',
    tabId: 'geared-mixup',
    title: 'Geared Mixup',
    subtitle: "Meffert's · Oskar van Deventer · 16:4 geared corners, 18 four-tooth gears & 78 stickers",
    badge: '45° Mixup',
  },
  {
    id: 'gear-shift',
    tabId: 'gear-shift',
    title: 'Gear Shift',
    subtitle: "Meffert's · Oskar van Deventer (Bram Cohen) · Pull-apart 8-tooth & 5-tooth corner gears",
    badge: 'Pull-Apart',
  },
  {
    id: 'timur-gear-skewb',
    tabId: 'timur-gear-skewb',
    title: 'Timur Gear Skewb',
    subtitle: "Calvin's Puzzle · Timur Evbatyrov (Skewb des Soleils) · Skewb with 8-ray suns & 4 six-toothed corner gears",
    badge: 'Geared Skewb',
  },
  {
    id: 'brams-gear-2x2',
    tabId: 'brams-gear-2x2',
    title: 'Bram & Oskar Gear 2×2',
    subtitle: "Calvin's Puzzle · Bram Cohen & Oskar van Deventer · 2×2 + 8 seven-tooth equatorial gears",
    badge: '7-Tooth 2×2',
  },
  {
    id: 'brams-gear-2x2-plus',
    tabId: 'brams-gear-2x2-plus',
    title: 'Bram & Oskar Gear 2×2 Plus',
    subtitle: "Calvin's Puzzle · Bram Cohen & Oskar van Deventer · 6-tooth gears + 8 exposed stickered sliders",
    badge: '6T + Sliders',
  },
  {
    id: 'gear-5x5',
    tabId: 'gear-5x5',
    title: 'Gear 5×5×5',
    subtitle: 'CubeTwist · Oskar van Deventer · 4:40 geared wing layers turning at half speed',
    badge: '5×5 Geared',
  },
  {
    id: 'timur-gear-octahedron',
    tabId: 'timur-gear-octahedron',
    title: 'Timur Corner-Turning Gear Octahedron',
    subtitle: "Timur Evbatyrov · Meffert's / Calvin's Puzzle, 2013 · corner turns that roll eighteen 8-tooth gears",
    badge: 'Geared',
  },
  {
    id: 'lanlan-gear-megaminx',
    tabId: 'lanlan-gear-megaminx',
    title: 'LanLan Gear Megaminx',
    subtitle: 'LanLan · Runchuan Lan · Gear Cube in the shape of a dodecahedron',
    badge: '12 Gears',
  },
  {
    id: 'square-1',
    tabId: 'square-1',
    title: 'Square-1',
    subtitle: 'Karel Hršel & Vojtěch Kopský · shape-shifting 30° and 60° pieces, WCA scrambles · Back to Square One, Cube 21',
    badge: 'Shape-shifting',
  },
  {
    id: 'masterball',
    tabId: 'masterball',
    title: 'Masterball',
    subtitle: 'Géza Gyovai · a ball of eight rainbow segments in four layers · 45° layers, half the ball flips over · Rainbow Masterball, Geomaster',
    badge: 'Ball',
  },
  {
    id: 'ji-2x2x6-sq2',
    tabId: 'ji-2x2x6-sq2',
    title: 'Ji Camouflage 2×2×6 SQ2',
    subtitle: 'Ji · TheCubicle Camouflage · 2×2×2 whose corners carry 64 wedges, four Square-2 rings in 22.5° steps, shape-shifting',
    badge: 'Shape-shifting',
  },
  {
    id: 'limcube-discrete-pyraminx',
    tabId: 'limcube-discrete-pyraminx',
    title: 'LimCube Discrete Pyraminx',
    subtitle: 'LimCube · Guan Yang · 2×2×2 core under a pyraminx, six turning edge bars, shape-shifting',
    badge: 'Shape',
  },
  {
    id: 'lee-pyraminx-2',
    tabId: 'lee-pyraminx-2',
    title: 'Lee Pyraminx II',
    subtitle: 'Lee · Skewb inside a tetrahedron, solved with its halves twisted by 30° · 14 pieces, 28 stickers',
    badge: 'Skewb',
  },
  {
    id: 'limcube-trefoil-1',
    tabId: 'limcube-trefoil-1',
    title: 'LimCube Trefoil Tetrahedron V1',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, twelve colours · 52 pieces, shape-shifting',
    badge: 'Shape-Shift',
  },
  {
    id: 'limcube-trefoil-2',
    tabId: 'limcube-trefoil-2',
    title: 'LimCube Trefoil Tetrahedron V2',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, one colour per face · 52 pieces, shape-shifting',
    badge: 'Shape-Shift',
  },
  {
    id: 'limcube-trefoil-3',
    tabId: 'limcube-trefoil-3',
    title: 'LimCube Trefoil Tetrahedron V3',
    subtitle: 'LimCube · Pyraminx corners 120° and Pyramorphix halves 90°, one colour per corner · 52 pieces, shape-shifting',
    badge: 'Shape-Shift',
  },
  {
    id: 'diansheng-carnation-tetrahedron',
    tabId: 'diansheng-carnation-tetrahedron',
    title: 'DianSheng Galaxy Carnation Tetrahedron',
    subtitle: 'DianSheng · corners turn by 60°; three turned corners unlock a face layer · 20 pieces, stickerless',
    badge: 'Hidden Cuts',
  },
  {
    id: 'qiyi-clover-pyraminx',
    tabId: 'qiyi-clover-pyraminx',
    title: 'QiYi Clover Pyraminx',
    subtitle: 'QiYi · 3×3×3 with round cuts, 6 edges turning by 90° · 22 pieces, 28 stickers',
    badge: 'Round Cuts',
  },
  {
    id: 'zepuzzles-tricky-pyraminx',
    tabId: 'zepuzzles-tricky-pyraminx',
    title: 'ZePuzzles Tricky Pyraminx',
    subtitle: 'ZePuzzles · 3×3×3 dressed as a Pyraminx, 6 edges turning by 90° · 22 pieces, shape-shifting',
    badge: '3×3×3',
  },
  {
    id: 'lefun-gemini-pyraminx',
    tabId: 'lefun-gemini-pyraminx',
    title: 'LeFun Gemini Pyraminx',
    subtitle: 'A. J. Lu · 1×3×3 tilted inside a tetrahedron, 4 half turns · 9 pieces, one colour, shape-shifting',
    badge: '1×3×3',
  },
  {
    id: 'lee-3-axis-mutabilis-pyraminx',
    tabId: 'lee-3-axis-mutabilis-pyraminx',
    title: 'Lee 3-Axis Mutabilis Pyraminx',
    subtitle: "Lee · Rubik's Cheese in a tetrahedron, three planes through one line, half turns · 6 pieces, 16 stickers",
    badge: 'Cheese',
  },
  {
    id: 'lanlan-star-pyraminx',
    tabId: 'lanlan-star-pyraminx',
    title: 'LanLan Star Pyraminx',
    subtitle: 'LanLan · Curvy Hexagram Pyraminx · 12 axes, each a corner with one edge · every turn jumbles',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-oskar-more-madness-pyraminx',
    tabId: 'mf8-oskar-more-madness-pyraminx',
    title: 'MF8 More Madness Pyraminx',
    subtitle: 'Oskar van Deventer · triangular dipyramid with 6 turning faces · 26 pieces, 48 stickers · every turn jumbles',
    badge: 'Jumbling',
  },
  {
    id: 'mf8-duo-axis-cube',
    tabId: 'mf8-duo-axis-cube',
    title: 'MF8 Duo Axis Cube',
    subtitle: 'MF8 · AJ Lu · Axis Cube frame over a 3×3×5, every corner and edge split in two',
    // Shown in the selector chip in place of the group's own name.
    badge: 'Shape Mod',
  },
  {
    id: 'moyu-puppet-cube-1',
    tabId: 'moyu-puppet-cube-1',
    title: 'MoYu Puppet Cube I',
    subtitle: 'MoYu MeiLong · Offset 3×3 core, fused 2×2×2 Antipodal Block & dynamic bandaging',
    badge: 'Bandaged',
  },
  {
    id: 'moyu-puppet-cube-2',
    tabId: 'moyu-puppet-cube-2',
    title: 'MoYu Puppet Cube II',
    subtitle: 'MoYu MeiLong · Offset 3×3 core, 26 pieces, exposed 3×3 subgrid & M/E/S slices',
    badge: '2×2 / 3×3',
  },
  ...ICOSA_PUZZLES.map((p) => ({ ...p, tabId: p.id })),
  ...PRISMS.map((p) => ({ ...p, tabId: p.id })),
  ...CLOCKS.map((c) => ({ ...c, tabId: c.id })),
  ...GEARWORKS.map((c) => ({ ...c, tabId: c.id })),
  ...BANDAGED.map((p) => ({ ...p, tabId: p.id })),
  ...SHAPE_MODS.map((p) => ({ ...p, tabId: p.id })),
  ...GRID_MODS.map((p) => ({ ...p, tabId: p.id })),
  ...REMOLDS.map((p) => ({ ...p, tabId: p.id })),
  ...CUBEMODS.map((p) => ({ ...p, tabId: p.id })),
  ...ASSORTED.map((p) => ({ ...p, tabId: p.id })),
  ...ROUNDS.map((p) => ({ ...p, tabId: p.id })),
];

const FAMILY_LABEL = new Map<CuboidFamilyId, string>(CUBOID_FAMILIES.map((f) => [f.id, f.label]));
const GEAR3_FAMILY_LABEL = new Map<Gear3FamilyId, string>(GEAR3_FAMILIES.map((f) => [f.id, f.label]));
const MIXUP_FAMILY_LABEL = new Map<MixupFamily, string>(MIXUP_FAMILIES.map((f) => [f.id, f.label]));

const categoryName = (id: LibraryCategoryId): string => LIBRARY_CATEGORIES.find((c) => c.id === id)!.label;
const searchable = (...words: (string | undefined)[]): string => words.filter(Boolean).join(' ').toLowerCase().replace(/×/g, 'x');

/** The entry in its place, a variant in that of its main puzzle. `words` are found by the search besides the texts of the entry. */
function place(entry: ListedEntry & { href: string }, ...words: (string | undefined)[]): LibraryEntry {
  const at = PLACEMENTS.get(mainOf(entry.id));
  if (!at) throw new Error(`src/ui/classification.ts does not say where ${entry.id} belongs`);
  return {
    ...entry,
    category: at.category,
    subGroup: at.subGroup,
    searchText: searchable(entry.title, entry.subtitle, categoryName(at.category), at.subGroup, entry.badge, ...words),
  };
}

function buildAllEntries(): readonly LibraryEntry[] {
  const entries: LibraryEntry[] = [];

  for (const item of NON_CUBOID_ENTRIES) {
    if (!isPuzzleTabReleased(item.tabId)) continue;
    entries.push(place({ ...item, href: puzzleHref(item.tabId) }));
  }

  for (const spec of GEAR3_RELEASED_CATALOG) {
    entries.push(
      place(
        {
          id: `gear3:${spec.id}`,
          tabId: 'gear-3x3',
          gear3Id: spec.id,
          title: spec.name,
          subtitle: `${spec.producer === spec.designer ? '' : `${spec.producer} · `}${spec.designer} · ${spec.dimsLabel}`,
          badge: spec.badge,
          href: `?puzzle=gear-3x3&gear=${encodeURIComponent(spec.id)}`,
        },
        spec.shortName, spec.summary, GEAR3_FAMILY_LABEL.get(spec.family), 'gear 3x3',
      ),
    );
  }

  for (const spec of CUBOID_CATALOG) {
    // The CrazyBad 4×4×5 has an app of its own.
    const crazyBad = spec.id === '4x4x5-crazybad';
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
    entries.push(
      place(
        {
          id: crazyBad ? 'crazybad-4x4x5' : `cuboid:${spec.id}`,
          tabId: crazyBad ? 'crazybad-4x4x5' : 'cuboids',
          cuboidId: crazyBad ? undefined : spec.id,
          title: crazyBad ? 'CrazyBad 4×4×5 Cuboid' : spec.name,
          subtitle: `${spec.designer} · ${spec.dimsLabel}`,
          badge,
          href: crazyBad ? puzzleHref('crazybad-4x4x5') : `?puzzle=cuboids&cuboid=${encodeURIComponent(spec.id)}`,
        },
        spec.name, spec.shortName, spec.rule, spec.summary, FAMILY_LABEL.get(spec.family), 'cuboid',
      ),
    );
  }

  for (const spec of MIXUP_CATALOG) {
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
    const brandSearch =
      spec.family === 'limcube4v4'
        ? `limcube fangshi master mixup ${spec.id === 'limcube-4x4-mixup-i' ? 'i 1' : spec.id === 'limcube-4x4-mixup-ii' ? 'ii 2' : 'iv 4'}`
        : spec.id === 'limcube-3x3-mixup-ultimate'
        ? 'limcube fangshi guan yang super 3x3x3 24 pieces'
        : spec.family === 'limcube-master'
        ? `limcube fangshi guan yang master mixup ${spec.id.split('-').pop()}`
        : spec.family.startsWith('sonmum')
          ? `mf8 son mum son-mum${spec.credit?.includes('Armbrust') ? ' armbrust ambrust' : ''}${spec.family === 'sonmum' ? ' shallow' : ''}`
          : `witeden oskar${spec.octa ? ' octahedral octahedron you yuchun' : ''}`;
    entries.push(
      place(
        {
          id: `mixup:${spec.id}`,
          tabId: 'mixup',
          mixupId: spec.id,
          title: spec.name,
          subtitle: `${spec.credit ?? 'WitEden · Oskar'} · ${spec.expectedPieces} pieces · ${spec.expectedStickers} stickers`,
          badge,
          href: `?puzzle=mixup&mixup=${encodeURIComponent(spec.id)}`,
        },
        spec.shortName, spec.summary, MIXUP_FAMILY_LABEL.get(spec.family), brandSearch, 'mixup', spec.layers.join('x'),
      ),
    );
  }

  const rank = (e: LibraryEntry): number => PLACEMENTS.get(mainOf(e.id))!.rank;
  return entries.sort((a, b) => rank(a) - rank(b));
}

/** Every puzzle with an address of its own, variants too, in the order of the library. */
export const ALL_PUZZLES: readonly LibraryEntry[] = buildAllEntries();

const BY_ID = new Map(ALL_PUZZLES.map((e) => [e.id, e]));
export const puzzleById = (id: string): LibraryEntry | undefined => BY_ID.get(id);

/** The other versions of the puzzles in the library, by the id of the one that stands for them. */
const OTHERS = new Map<string, LibraryEntry[]>();
for (const e of ALL_PUZZLES) if (mainOf(e.id) !== e.id) OTHERS.set(mainOf(e.id), [...(OTHERS.get(mainOf(e.id)) ?? []), e]);

/** What the library lists: each family of variants once, by the name of the family. */
export const PUZZLE_LIBRARY: readonly LibraryEntry[] = ALL_PUZZLES.filter((e) => mainOf(e.id) === e.id).map((e) => {
  const others = OTHERS.get(e.id);
  if (!others) return e;
  const { title = e.title, subtitle = e.subtitle } = familyOf(e.id)!;
  return { ...e, title, subtitle, versions: others.length + 1, searchText: `${e.searchText} ${searchable(title, subtitle)}` };
});

/**
 * The puzzles that match every word of the search, of one category or of all, in the order of the library. Variants come up
 * only when the search fits them better than the entry that stands for them, such as by the name of one of them.
 */
export function filterPuzzleLibrary(query: string, category: LibraryCategoryId | 'all' = 'all', subGroup?: string): LibraryEntry[] {
  const terms = searchable(query).split(/\s+/).filter(Boolean);
  const all = (text: string): boolean => terms.every((t) => text.includes(t));
  return PUZZLE_LIBRARY.filter((e) => (category === 'all' || e.category === category) && (subGroup === undefined || e.subGroup === subGroup)).flatMap((e) => {
    const others = OTHERS.get(e.id) ?? [];
    const title = searchable(e.title, puzzleById(e.id)!.title);
    if (!others.length || all(title)) return all(e.searchText) ? [e] : [];
    const named = others.filter((v) => all(searchable(v.title, e.title)));
    if (named.length) return named;
    return all(e.searchText) ? [e] : others.filter((v) => all(v.searchText));
  });
}

/** The open puzzle, a variant by its own name, from the page's tab and its other parameters. */
export function activeLibraryEntry(tabId: PuzzleTabId, params: URLSearchParams): LibraryEntry {
  if (tabId === 'cuboids') {
    const spec = getCuboidSpec(params.get('cuboid'));
    if (spec.id === '4x4x5-crazybad') {
      return ALL_PUZZLES.find((e) => e.id === 'crazybad-4x4x5')!;
    }
    return ALL_PUZZLES.find((e) => e.cuboidId === spec.id) ?? ALL_PUZZLES[0];
  }
  if (tabId === 'gear-3x3') {
    const spec = getReleasedGear3Spec(params.get('gear'));
    return ALL_PUZZLES.find((e) => e.gear3Id === spec.id) ?? ALL_PUZZLES[0];
  }
  if (tabId === 'mixup') {
    const spec = getMixupSpec(params.get('mixup') ?? params.get('model'));
    return ALL_PUZZLES.find((e) => e.mixupId === spec.id) ?? ALL_PUZZLES[0];
  }
  return ALL_PUZZLES.find((e) => e.tabId === tabId) ?? ALL_PUZZLES[0];
}
