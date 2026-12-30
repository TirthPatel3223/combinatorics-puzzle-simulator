import { ICOSA_PUZZLES, type IcosaId } from '../icosa/ids';

import { CLOCKS, type ClockId } from '../clocks/ids';
import { GEARWORKS, type GearworkId } from '../gearworks/ids';

import { BANDAGED, type BandagedId } from '../bandaged/ids';

import { GRID_MODS, type GridModId } from '../gridmods/ids';
import { SHAPE_MODS, type ShapeModId } from '../shapemods/ids';

import { REMOLDS, type RemoldId } from '../remold/ids';

/**
 * The puzzle selector, centred above the 3D view. Each tab is a plain link to `?puzzle=<id>`, so
 * tabs are shareable, open in a new browser tab with a middle-click, and switching reloads a clean app.
 */
import { PRISMS, type PrismId } from '../prisms/ids';

import { ASSORTED, type AssortedId } from '../assorted/ids';
import { ROUNDS, type RoundId } from '../rounds/ids';
import { CUBEMODS, type CubeModId } from '../cubemods/ids';

export type PuzzleTabId =
  | IcosaId
  | PrismId
  | ClockId
  | GearworkId
  | BandagedId
  | GridModId
  | ShapeModId
  | RemoldId
  | CubeModId
  | AssortedId
  | RoundId
  | 'tangram-cube-extreme'
  | 'tangram-cube'
  | 'curvy-copter'
  | 'curvy-copter-plus'
  | 'maltese-gear-cube'
  | 'davids-gear-cube'
  | 'geared-mixup'
  | 'gear-shift'
  | 'brams-gear-2x2'
  | 'brams-gear-2x2-plus'
  | 'gear-5x5'
  | 'gear-3x3'
  | 'crazybad-4x4x5'
  | 'carls-bubbloid-5x5x4'
  | 'carls-bubbloid-4x4x5'
  | 'dayan-bagua-cube'
  | 'dayan-shuangfeiyan'
  | 'dayan-biyiniao'
  | 'dayan-gem-1'
  | 'dayan-gem-2'
  | 'dayan-gem-3'
  | 'dayan-gem-4'
  | 'dayan-gem-5'
  | 'dayan-gem-6'
  | 'dayan-gem-7'
  | 'dayan-gem-8'
  | 'dayan-gem-9'
  | 'dayan-gem-10'
  | 'mf8-sun-cube'
  | 'mf8-sun-cube-bandaged'
  | 'mf8-sunminx'
  | 'aj-bauhinia-dodecahedron-ii'
  | 'clover-octahedron-fragmentation'
  | 'diansheng-dual-octahedron'
  | 'lanlan-4x4-octahedron'
  | 'verypuzzle-clover-octahedron'
  | 'lanlan-edge-turning-octahedron'
  | 'limcube-hexagram-octahedron'
  | 'timur-gear-octahedron'
  | 'mf8-heavens-eyes'
  | 'mf8-big-dipper'
  | 'mf8-cullinan-cube'
  | 'xj-tutt-starminx'
  | 'mf8-void-megaminx-pentultimate'
  | 'mf8-void-master-pentultimate'
  | 'mf8-vergo-pentagram'
  | 'aj-4x4-curvy-dinominx'
  | 'lanlan-gear-megaminx'
  | 'mf8-quantum-cube-v1'
  | 'mf8-quantum-cube-v2'
  | 'mf8-quantum-cube-v3'
  | 'mf8-quantum-cube-v4'
  | 'mf8-duo-axis-cube'
  | 'mf8-deceth-cube'
  | 'timur-gear-skewb'
  | 'mf8-elite-skewb-cube'
  | 'dayan-7x7-skewb'
  | 'mf8-twins-skewb'
  | 'mf8-skewby-copter-plus'
  | 'limcube-skewby-copter-extreme'
  | 'limcube-discrete-pyraminx'
  | 'limcube-3x3-dreidel'
  | 'mf8-grilles-2'
  | 'pitcher-insanity-cube'
  | 'galaxy-hexastar-prism'
  | 'lanlan-andromeda-cube'
  | 'lanlan-butterflower-cube'
  | 'lanlan-flower-copter'
  | 'lanlan-master-clover-cube'
  | 'aj-clover-mastermorphix-plus'
  | 'lanlan-mosaic-cube'
  | 'lanlan-sunflower-cube'
  | 'yuxin-multi-skewb-cube'
  | 'mfjs-meilong-polaris'
  | 'mfjs-meilong-skewb-mixup-1'
  | 'mfjs-meilong-skewb-mixup-2'
  | 'mfjs-meilong-skewb-mixup-3'
  | 'moyu-puppet-cube-1'
  | 'moyu-puppet-cube-2'
  | 'kilominx'
  | 'master-kilominx'
  | 'elite-kilominx'
  | 'kilominx-8x8'
  | 'mefferts-4d8'
  | 'pyraminx'
  | 'master-pyraminx'
  | 'lee-pyraminx-2'
  | 'limcube-trefoil-1'
  | 'limcube-trefoil-2'
  | 'limcube-trefoil-3'
  | 'mefferts-vulcano'
  | 'qiyi-duomo-cube'
  | 'shengshou-q-platypus-3'
  | 'diansheng-carnation-tetrahedron'
  | 'heshu-gear-pyraminx'
  | 'yuxin-5x5-pyraminx'
  | 'mefferts-professor-pyraminx'
  | 'shengshou-6x6-pyraminx'
  | 'timur-royal-pyraminx'
  | 'mefferts-tetraminx-mod'
  | 'qiyi-dna-pyraminx'
  | 'qiyi-dimension-pyraminx'
  | 'qiyi-volcano-pyraminx'
  | 'mefferts-flat-jing-pyraminx'
  | 'qj-jing-pyraminx'
  | 'shengshou-void-pyraminx'
  | 'qiyi-tori-pyraminx'
  | 'kanyon-fot-face-obstructed-tetrahedron'
  | 'moyu-pyraminx-duo'
  | 'moyu-corner-twist-pyraminx'
  | 'moyu-bead-pyraminx'
  | 'moyu-boomerang-pyraminx'
  | 'moyu-windmill-pyraminx'
  | 'moyu-triangle-pyraminx'
  | 'moyu-maple-leaf-pyraminx'
  | 'qiyi-coin-pyraminx'
  | 'yj-petal-pyraminx'
  | 'calvins-crazy-pyraminx'
  | 'calvins-time-wheel-pyraminx'
  | 'qiyi-clover-pyraminx'
  | 'zepuzzles-tricky-pyraminx'
  | 'lefun-gemini-pyraminx'
  | 'lee-3-axis-mutabilis-pyraminx'
  | 'lanlan-star-pyraminx'
  | 'mf8-oskar-more-madness-pyraminx'
  | 'megaminx'
  | 'gigaminx'
  | 'teraminx'
  | 'petaminx'
  | 'fto'
  | 'master-fto'
  | 'cto'
  | 'master-cto'
  | '1x1-megaminx'
  | 'shengshou-examinx'
  | 'shengshou-zettaminx'
  | 'shengshou-yottaminx'
  | 'shengshou-ronnaminx'
  | 'hanoiminx'
  | 'void-hanoiminx'
  | 'mf8-constrained-megaminx'
  | 'aj-split-megaminx'
  | 'mf8-multi-dodecahedron'
  | 'mf8-skewby-multi-dodecahedron'
  | 'dayan-crazy-megaminx-mercury'
  | 'dayan-crazy-megaminx-venus'
  | 'dayan-crazy-megaminx-earth'
  | 'dayan-crazy-megaminx-mars'
  | 'dayan-crazy-megaminx-jupiter'
  | 'dayan-crazy-megaminx-saturn'
  | 'dayan-crazy-megaminx-uranus'
  | 'dayan-crazy-megaminx-neptune'
  | 'shengshou-crazy-megaminx'
  | 'calvins-crazy-megaminx'
  | 'aj-double-crazy-megaminx'
  | 'mf8-triple-crazy-megaminx'
  | 'mf8-crazy-curvy-megaminx'
  | 'pyraminx-crystal'
  | 'mf8-starminx-1'
  | 'mf8-starminx-2'
  | 'mf8-curvy-starminx'
  | 'evgeniy-curvy-megaminx'
  | 'meilong-rediminx'
  | 'mf8-bauhinia-rex-dodecahedron'
  | 'mf8-bauhinia-ball'
  | 'verypuzzle-megaminx-ball-c1'
  | 'mf8-helicopter-dodecahedron'
  | 'mf8-helicopter-ball'
  | 'yuxin-petal-dodecahedron'
  | 'verypuzzle-clover-dodecahedron'
  | 'andromeda-dodecahedron'
  | 'andromeda-dodecahedron-plus'
  | 'lanlan-12-axis-dodecahedron'
  | 'square-1'
  | 'masterball'
  | 'ji-2x2x6-sq2'
  | 'time-machine'
  | 'os-cube'
  | 'cuboids'
  | 'mixup';

/**
 * Puzzles whose code ships but which are hidden from the production site. Dev builds and tests still
 * see them; in a production build they drop out of the tab bar, the library and `?puzzle=` links.
 */
export const UNRELEASED_PUZZLE_TABS: ReadonlySet<PuzzleTabId> = new Set<PuzzleTabId>(['qiyi-volcano-pyraminx', 'fanxin-pyraminx-v2', 'diansheng-2x2-house-circus']);

/** True unless the puzzle is unreleased and this is a production build (`import.meta.env.PROD`). */
export function isPuzzleTabReleased(id: PuzzleTabId, production: boolean = import.meta.env.PROD): boolean {
  return !(production && UNRELEASED_PUZZLE_TABS.has(id));
}

const ALL_PUZZLE_TABS: ReadonlyArray<{ readonly id: PuzzleTabId; readonly label: string }> = [
  { id: 'tangram-cube-extreme', label: 'Tangram Cube Extreme' },
  { id: 'tangram-cube', label: 'Tangram Cube' },
  { id: 'curvy-copter-plus', label: 'Curvy Copter Plus' },
  { id: 'curvy-copter', label: 'Curvy Copter' },
  { id: 'maltese-gear-cube', label: 'Maltese Gear Cube' },
  { id: 'davids-gear-cube', label: "David's Gear Cube" },
  { id: 'geared-mixup', label: 'Geared Mixup' },
  { id: 'gear-shift', label: 'Gear Shift' },
  { id: 'brams-gear-2x2', label: 'Bram & Oskar Gear 2×2' },
  { id: 'brams-gear-2x2-plus', label: 'Bram & Oskar Gear 2×2 Plus' },
  { id: 'gear-5x5', label: 'Gear 5×5×5' },
  { id: 'gear-3x3', label: 'Gear Cubes (3×3)' },
  { id: 'timur-gear-skewb', label: 'Timur Gear Skewb' },
  { id: 'crazybad-4x4x5', label: 'CrazyBad 4×4×5' },
  { id: 'carls-bubbloid-5x5x4', label: "Carl's Bubbloid 5×5×4" },
  { id: 'carls-bubbloid-4x4x5', label: "Carl's Bubbloid 4×4×5" },
  { id: 'dayan-bagua-cube', label: 'DaYan Bagua Cube' },
  { id: 'dayan-shuangfeiyan', label: 'DaYan ShuangFeiYan' },
  { id: 'dayan-biyiniao', label: 'DaYan BiYiNiao' },
  { id: 'dayan-gem-1', label: 'DaYan Gem Cube I' },
  { id: 'dayan-gem-2', label: 'DaYan Gem Cube II' },
  { id: 'dayan-gem-3', label: 'DaYan Gem Cube III' },
  { id: 'dayan-gem-4', label: 'DaYan Gem Cube IV' },
  { id: 'dayan-gem-5', label: 'DaYan Gem Cube V' },
  { id: 'dayan-gem-6', label: 'DaYan Gem Cube VI' },
  { id: 'dayan-gem-7', label: 'DaYan Gem Cube VII' },
  { id: 'dayan-gem-8', label: 'DaYan Gem Cube VIII' },
  { id: 'dayan-gem-9', label: 'DaYan Gem 9 Cube' },
  { id: 'dayan-gem-10', label: 'DaYan Gem 10 Cube' },
  { id: 'mf8-sun-cube', label: 'MF8 Sun Cube' },
  { id: 'mf8-sun-cube-bandaged', label: 'MF8 Bandaged Sun Cube' },
  { id: 'mf8-sunminx', label: 'MF8 Sunminx' },
  { id: 'aj-bauhinia-dodecahedron-ii', label: 'AJ Bauhinia Dodecahedron II' },
  { id: 'clover-octahedron-fragmentation', label: 'VeryPuzzle Clover Octahedron Fragmentation' },
  { id: 'diansheng-dual-octahedron', label: 'DianSheng Galaxy Dual Octahedron' },
  { id: 'lanlan-4x4-octahedron', label: 'LanLan 4×4 Octahedron' },
  { id: 'verypuzzle-clover-octahedron', label: 'VeryPuzzle Clover Octahedron' },
  { id: 'lanlan-edge-turning-octahedron', label: 'Eitan & LanLan Edge Turning Octahedron' },
  { id: 'limcube-hexagram-octahedron', label: 'LimCube Hexagram Octahedron' },
  { id: 'timur-gear-octahedron', label: 'Timur Corner-Turning Gear Octahedron' },
  { id: 'mf8-heavens-eyes', label: "MF8 Heaven's Eyes" },
  { id: 'mf8-big-dipper', label: 'MF8 Big Dipper' },
  { id: 'mf8-cullinan-cube', label: 'MF8 Cullinan Cube' },
  { id: 'xj-tutt-starminx', label: 'XJ Tutt-Starminx' },
  { id: 'mf8-void-megaminx-pentultimate', label: 'MF8 Void Megaminx Pentultimate' },
  { id: 'mf8-void-master-pentultimate', label: 'MF8 Void Master Pentultimate' },
  { id: 'mf8-vergo-pentagram', label: 'MF8 & Vergo Pentagram' },
  { id: 'aj-4x4-curvy-dinominx', label: 'AJ 4x4 Curvy Dinominx' },
  { id: 'lanlan-gear-megaminx', label: 'LanLan Gear Megaminx' },
  { id: 'mf8-quantum-cube-v1', label: 'MF8 Quantum Cube V1' },
  { id: 'mf8-quantum-cube-v2', label: 'MF8 Quantum Cube V2' },
  { id: 'mf8-quantum-cube-v3', label: 'MF8 Quantum Cube V3' },
  { id: 'mf8-quantum-cube-v4', label: 'MF8 Quantum Cube V4' },
  { id: 'mf8-duo-axis-cube', label: 'MF8 Duo Axis Cube' },
  { id: 'mf8-deceth-cube', label: 'MF8 DeCETH Cube' },
  { id: 'mf8-elite-skewb-cube', label: 'MF8 Elite Skewb Cube' },
  { id: 'dayan-7x7-skewb', label: 'DaYan 7x7 Skewb' },
  { id: 'mf8-twins-skewb', label: 'MF8 Twins Skewb' },
  { id: 'mf8-skewby-copter-plus', label: 'MF8 Skewby Copter Plus' },
  { id: 'limcube-skewby-copter-extreme', label: 'LimCube Skewby Copter Extreme' },
  { id: 'limcube-discrete-pyraminx', label: 'LimCube Discrete Pyraminx' },
  { id: 'limcube-3x3-dreidel', label: 'LimCube 3x3 Dreidel' },
  { id: 'mf8-grilles-2', label: 'MF8 Grilles II' },
  { id: 'pitcher-insanity-cube', label: 'Pitcher Insanity Cube' },
  { id: 'galaxy-hexastar-prism', label: 'Galaxy Hexastar Prism' },
  { id: 'lanlan-andromeda-cube', label: 'LanLan Andromeda Cube' },
  { id: 'lanlan-butterflower-cube', label: 'LanLan Butterflower Cube' },
  { id: 'lanlan-flower-copter', label: 'LanLan Flower Copter' },
  { id: 'lanlan-master-clover-cube', label: 'LanLan Master Clover Cube' },
  { id: 'aj-clover-mastermorphix-plus', label: 'AJ Clover Mastermorphix Plus' },
  { id: 'lanlan-mosaic-cube', label: 'LanLan Mosaic Cube' },
  { id: 'lanlan-sunflower-cube', label: 'LanLan Sunflower Cube' },
  { id: 'yuxin-multi-skewb-cube', label: 'YuXin Multi-Skewb Cube' },
  { id: 'mfjs-meilong-polaris', label: 'MFJS MeiLong Polaris Cube' },
  { id: 'mfjs-meilong-skewb-mixup-1', label: 'MFJS MeiLong Skewb Mixup I' },
  { id: 'mfjs-meilong-skewb-mixup-2', label: 'MFJS MeiLong Skewb Mixup II' },
  { id: 'mfjs-meilong-skewb-mixup-3', label: 'MFJS MeiLong Skewb Mixup III' },
  { id: 'moyu-puppet-cube-1', label: 'MoYu Puppet Cube I' },
  { id: 'moyu-puppet-cube-2', label: 'MoYu Puppet Cube II' },
  { id: 'kilominx', label: 'Kilominx' },
  { id: 'master-kilominx', label: 'Master Kilominx' },
  { id: 'elite-kilominx', label: 'Elite Kilominx' },
  { id: 'kilominx-8x8', label: '8×8 Kilominx' },
  { id: 'mefferts-4d8', label: "Meffert's 4D8" },
  { id: 'pyraminx', label: 'Pyraminx' },
  { id: 'master-pyraminx', label: 'Master Pyraminx' },
  { id: 'lee-pyraminx-2', label: 'Lee Pyraminx II' },
  { id: 'limcube-trefoil-1', label: 'LimCube Trefoil Tetrahedron V1' },
  { id: 'limcube-trefoil-2', label: 'LimCube Trefoil Tetrahedron V2' },
  { id: 'limcube-trefoil-3', label: 'LimCube Trefoil Tetrahedron V3' },
  { id: 'mefferts-vulcano', label: "Meffert's Vulcano" },
  { id: 'qiyi-duomo-cube', label: 'QiYi DuoMo Cube' },
  { id: 'shengshou-q-platypus-3', label: 'ShengShou Q-Platypus V3' },
  { id: 'diansheng-carnation-tetrahedron', label: 'DianSheng Carnation Tetrahedron' },
  { id: 'heshu-gear-pyraminx', label: 'HeShu Gear Pyraminx' },
  { id: 'yuxin-5x5-pyraminx', label: 'YuXin 5x5 Pyraminx' },
  { id: 'mefferts-professor-pyraminx', label: 'Professor Pyraminx' },
  { id: 'shengshou-6x6-pyraminx', label: 'ShengShou 6x6 Pyraminx' },
  { id: 'timur-royal-pyraminx', label: 'Royal Pyraminx' },
  { id: 'mefferts-tetraminx-mod', label: 'Tetraminx (Mod)' },
  { id: 'qiyi-dna-pyraminx', label: 'QiYi DNA Pyraminx' },
  { id: 'qiyi-dimension-pyraminx', label: 'QiYi Dimension Pyraminx' },
  { id: 'qiyi-volcano-pyraminx', label: 'QiYi Volcano Pyraminx' },
  { id: 'mefferts-flat-jing-pyraminx', label: "Flat Jing's Pyraminx" },
  { id: 'qj-jing-pyraminx', label: "Jing's Pyraminx" },
  { id: 'shengshou-void-pyraminx', label: 'ShengShou Void Pyraminx' },
  { id: 'qiyi-tori-pyraminx', label: 'QiYi Tori Pyraminx' },
  { id: 'kanyon-fot-face-obstructed-tetrahedron', label: 'Face Obstructed Tetrahedron' },
  { id: 'moyu-pyraminx-duo', label: 'Pyraminx Duo' },
  { id: 'moyu-corner-twist-pyraminx', label: 'MoYu Corner Twist Pyraminx' },
  { id: 'moyu-bead-pyraminx', label: 'MoYu Bead Pyraminx' },
  { id: 'moyu-boomerang-pyraminx', label: 'MoYu Boomerang Pyraminx' },
  { id: 'moyu-windmill-pyraminx', label: 'MoYu Windmill Pyraminx' },
  { id: 'moyu-triangle-pyraminx', label: 'MoYu Triangle Pyraminx' },
  { id: 'moyu-maple-leaf-pyraminx', label: 'MoYu Maple Leaf Pyraminx' },
  { id: 'qiyi-coin-pyraminx', label: 'QiYi Coin Pyraminx' },
  { id: 'yj-petal-pyraminx', label: 'YJ Petal Pyraminx' },
  { id: 'calvins-crazy-pyraminx', label: "Calvin's Crazy Pyraminx" },
  { id: 'calvins-time-wheel-pyraminx', label: 'Time Wheel Pyraminx' },
  { id: 'qiyi-clover-pyraminx', label: 'QiYi Clover Pyraminx' },
  { id: 'zepuzzles-tricky-pyraminx', label: 'ZePuzzles Tricky Pyraminx' },
  { id: 'lefun-gemini-pyraminx', label: 'LeFun Gemini Pyraminx' },
  { id: 'lee-3-axis-mutabilis-pyraminx', label: 'Lee 3-Axis Mutabilis Pyraminx' },
  { id: 'lanlan-star-pyraminx', label: 'LanLan Star Pyraminx' },
  { id: 'mf8-oskar-more-madness-pyraminx', label: 'More Madness Pyraminx' },
  { id: 'megaminx', label: 'Megaminx' },
  { id: 'gigaminx', label: 'Gigaminx' },
  { id: 'teraminx', label: 'Teraminx' },
  { id: 'petaminx', label: 'Petaminx' },
  { id: 'fto', label: 'Face-Turning Octahedron' },
  { id: 'master-fto', label: 'Master FTO' },
  { id: 'cto', label: 'Corner-Turning Octahedron' },
  { id: 'master-cto', label: 'Master CTO' },
  { id: '1x1-megaminx', label: '1×1 Megaminx' },
  { id: 'shengshou-examinx', label: 'ShengShou Examinx' },
  { id: 'shengshou-zettaminx', label: 'ShengShou Zettaminx' },
  { id: 'shengshou-yottaminx', label: 'ShengShou Yottaminx' },
  { id: 'shengshou-ronnaminx', label: 'ShengShou Ronnaminx' },
  { id: 'hanoiminx', label: 'Hanoiminx' },
  { id: 'void-hanoiminx', label: 'Void Hanoiminx' },
  { id: 'mf8-constrained-megaminx', label: 'MF8 Constrained Megaminx' },
  { id: 'aj-split-megaminx', label: 'AJ Split Megaminx' },
  { id: 'mf8-multi-dodecahedron', label: 'MF8 Multi Dodecahedron' },
  { id: 'mf8-skewby-multi-dodecahedron', label: 'MF8 Skewby Multi Dodecahedron' },
  { id: 'dayan-crazy-megaminx-mercury', label: 'DaYan + MF8 Crazy Megaminx Plus: Mercury' },
  { id: 'dayan-crazy-megaminx-venus', label: 'DaYan + MF8 Crazy Megaminx Plus: Venus' },
  { id: 'dayan-crazy-megaminx-earth', label: 'DaYan + MF8 Crazy Megaminx Plus: Earth' },
  { id: 'dayan-crazy-megaminx-mars', label: 'DaYan + MF8 Crazy Megaminx Plus: Mars' },
  { id: 'dayan-crazy-megaminx-jupiter', label: 'DaYan + MF8 Crazy Megaminx Plus: Jupiter' },
  { id: 'dayan-crazy-megaminx-saturn', label: 'DaYan + MF8 Crazy Megaminx Plus: Saturn' },
  { id: 'dayan-crazy-megaminx-uranus', label: 'DaYan + MF8 Crazy Megaminx Plus: Uranus' },
  { id: 'dayan-crazy-megaminx-neptune', label: 'DaYan + MF8 Crazy Megaminx Plus: Neptune' },
  { id: 'shengshou-crazy-megaminx', label: 'ShengShou Crazy Megaminx' },
  { id: 'calvins-crazy-megaminx', label: "Calvin's Crazy Megaminx" },
  { id: 'aj-double-crazy-megaminx', label: 'AJ Double Crazy Megaminx' },
  { id: 'mf8-triple-crazy-megaminx', label: 'MF8 Triple-Crazy Megaminx' },
  { id: 'mf8-crazy-curvy-megaminx', label: 'MF8 Crazy Curvy Megaminx' },
  { id: 'pyraminx-crystal', label: 'QJ Pyraminx Crystal' },
  { id: 'mf8-starminx-1', label: 'MF8 Starminx I' },
  { id: 'mf8-starminx-2', label: 'MF8 Starminx II' },
  { id: 'mf8-curvy-starminx', label: 'MF8 Curvy Starminx' },
  { id: 'evgeniy-curvy-megaminx', label: 'Evgeniy Curvy Megaminx' },
  { id: 'meilong-rediminx', label: 'MFJS MeiLong Rediminx' },
  { id: 'mf8-bauhinia-rex-dodecahedron', label: 'MF8 Bauhinia Rex Dodecahedron' },
  { id: 'mf8-bauhinia-ball', label: 'MF8 Bauhinia Ball' },
  { id: 'verypuzzle-megaminx-ball-c1', label: 'VeryPuzzle Megaminx Ball C1' },
  { id: 'mf8-helicopter-dodecahedron', label: 'MF8 Helicopter Dodecahedron' },
  { id: 'mf8-helicopter-ball', label: 'MF8 Helicopter Ball' },
  { id: 'yuxin-petal-dodecahedron', label: 'YuXin Petal Dodecahedron' },
  { id: 'verypuzzle-clover-dodecahedron', label: 'VeryPuzzle Clover Dodecahedron' },
  { id: 'andromeda-dodecahedron', label: 'Andromeda Dodecahedron' },
  { id: 'andromeda-dodecahedron-plus', label: 'Andromeda Dodecahedron Plus' },
  { id: 'lanlan-12-axis-dodecahedron', label: 'LanLan 12-Axis Dodecahedron' },
  { id: 'square-1', label: 'Square-1' },
  { id: 'masterball', label: 'Masterball' },
  { id: 'ji-2x2x6-sq2', label: 'Ji Camouflage 2×2×6 SQ2' },
  { id: 'time-machine', label: '2×2 Time Machine' },
  { id: 'os-cube', label: 'OS Cube' },
  ...ICOSA_PUZZLES.map((p) => ({ id: p.id, label: p.title })),
  ...PRISMS.map((p) => ({ id: p.id, label: p.title })),
  ...CLOCKS.map((c) => ({ id: c.id, label: c.title })),
  ...GEARWORKS.map((c) => ({ id: c.id, label: c.title })),
  ...BANDAGED.map((p) => ({ id: p.id, label: p.title })),
  ...SHAPE_MODS.map((p) => ({ id: p.id, label: p.title })),
  ...GRID_MODS.map((p) => ({ id: p.id, label: p.title })),
  ...REMOLDS.map((p) => ({ id: p.id, label: p.title })),
  ...CUBEMODS.map((p) => ({ id: p.id, label: p.title })),
  ...ASSORTED.map((p) => ({ id: p.id, label: p.title })),
  ...ROUNDS.map((p) => ({ id: p.id, label: p.title })),
  { id: 'cuboids', label: 'Cuboids' },
  { id: 'mixup', label: 'Mixup Cubes' },
];

/** The puzzle tabs offered on this build (production hides unreleased ones). */
export const PUZZLE_TABS: ReadonlyArray<{ readonly id: PuzzleTabId; readonly label: string }> = ALL_PUZZLE_TABS.filter(
  (t) => isPuzzleTabReleased(t.id),
);

/** URL (query only, so it works from any sub-folder) that opens a puzzle tab. */
export function puzzleHref(id: PuzzleTabId): string {
  return `?puzzle=${id}`;
}

/**
 * Read the active tab from the page URL, or null for the landing page (the bare site URL, or a puzzle
 * this build doesn't have). Older links still work: `?puzzle=tangram` opens the Extreme, and
 * `?variant=original` the original Tangram Cube; `z-magic-volcano` opens Meffert's Vulcano.
 */
export function puzzleFromUrl(params: URLSearchParams): PuzzleTabId | null {
  const p = params.get('puzzle');
  const tab = PUZZLE_TABS.find((t) => t.id === p);
  if (tab) return tab.id;
  // The same puzzle as the Vulcano, in other colours.
  if (p === 'z-magic-volcano') return 'mefferts-vulcano';
  const variant = params.get('variant');
  if (p === 'tangram' || (p === null && variant !== null)) {
    return variant === 'original' ? 'tangram-cube' : 'tangram-cube-extreme';
  }
  return null;
}

/**
 * The tab's browser icon: a scrambled face of that puzzle, rendered from its own 3D model by
 * `tools/favicons/` (public/favicons/<id>.svg). `base` is Vite's BASE_URL ('./' in the build).
 */
export function faviconHref(id: PuzzleTabId, base = './'): string {
  return `${base}favicons/${id}.svg`;
}

/** Browser-tab and library icon for a specific cuboid model (`public/favicons/cuboids/<id>.svg`). */
export function cuboidFaviconHref(cuboidId: string, base = './'): string {
  if (cuboidId === '4x4x5-crazybad') return `${base}favicons/crazybad-4x4x5.svg`;
  return `${base}favicons/cuboids/${cuboidId}.svg`;
}

/** Browser-tab and library icon for a specific 3×3 Gear Family model (`public/favicons/gears/<id>.svg`). */
export function gear3FaviconHref(gearId: string, base = './'): string {
  return `${base}favicons/gears/${gearId}.svg`;
}

/** Browser-tab and library icon for a specific WitEden Mixup Cube model (`public/favicons/mixup/<id>.svg`). */
export function mixupFaviconHref(mixupId: string, base = './'): string {
  return `${base}favicons/mixup/${mixupId}.svg`;
}

export function puzzleTabsHtml(active: PuzzleTabId): string {
  return PUZZLE_TABS.map(
    (t) =>
      `<a class="puzzles__tab" href="${puzzleHref(t.id)}"${t.id === active ? ' aria-current="page"' : ''}>${t.label}</a>`,
  ).join('');
}
