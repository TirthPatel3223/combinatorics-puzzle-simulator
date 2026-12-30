import type { GridModId } from './ids';
import type { Recipe } from './spec';

const R = (algorithms: readonly string[], rounds: number, runs: number, deep?: number, parts?: boolean): Recipe => ({ algorithms, rounds, runs, deep, parts });
/** The four 3×5×7 mods block alike. Found by tools/gridmods/search.gen.ts: between them they part every pair of neighbours. */
const MODS_357 = { ...R(['[2R2, 2F2]', '[R2, 3F2]', '[2R2, B2]', '[L2, 2B2]', '[2L2, 3B2]', '[U D, 2L2]', '[U2, F2]', '[D2, 3B2]', '[U2, 2R2]', '[R2, 2F2]', '[R2, 3B2]', '[2R2, F2]', '[U2, B2]'], 8, 24, undefined, true), tidy: true, open: 6 };
/**
 * The AJ Pyramid: the shortest set-ups that bring a half-cut of every cell of one side into line, so that the halves of that
 * side can turn (found by tools/gridmods/aj-search.gen.ts). Each is played, then a turn of the outer or inner halves, then
 * the set-up undone: the cells are halved as before, and halves have changed places.
 */
const AJ_SETUPS: Readonly<Record<'R' | 'L', readonly string[]>> = {
  R: ["R F D2 B' U2", "R B' U2 R2 B2", "R B' U2 L2 F2", "R' D L F B", "R' D L' F B", "R' B U2 D' F'", "L' D F' B2 U'", "L' F R F B", "U2 D' R F U'", "U2 D' F U' D", "D R B U2 D'", "D R2 B U2 D"],
  L: ["R B' U' R F2", "R B' U' L D2", "R B' U' L' U", "R2 L2 F2 B U", "L2 F B U F'", "L2 F' B U F'", "L2 B2 D2 F D'", "D R' F' B D"],
};
const AJ_PYRAMID = (['R', 'L'] as const).flatMap((side) => AJ_SETUPS[side].flatMap((s) => ['1', '2'].flatMap((layer) => ['', "'", '2'].map((turn) => `${s} ${layer}${side}${turn} (${s})'`))));
const RECIPES: Partial<Record<GridModId, Recipe>> = {
  'manqube-3x5x7-axis-cube': MODS_357,
  'manqube-3x5x7-fisher-cube': MODS_357,
  'manqube-3x5x7-mirror-cube': MODS_357,
  'manqube-3x5x7-curvy-mirror-cube': MODS_357,
  'lee-3x3x2-split-mirror-cube': R(["[F' D2, R2]", "[U' D', F2]", '[R L, F2]', "[L2, B']", '[U2, F]'], 5, 20),
  'bump-meson-cube-6x6-xu-mod': R([], 0, 10, 6),
  'tony-ufo-cube-5x5': R([], 0, 40),
  'calvins-3x3x5-fisher-barrel-cuboid': R([], 0, 40),
  'calvins-3x3x5-fisher-rocket-v1': R([], 0, 40),
  'calvins-3x3x5-fisher-star-cuboid': R(['[2U, 2Bw2]', '[U D, M2]', "[F2, 2U']", '[E, M2]', '[2U2, M2]'], 6, 20),
  'calvins-4x4x5-fisher-cuboid-center-shifted': R(['[2D, 2F2]', "[2D', 2R2]", '[F B, 2U2]', '[2Fw 2Bw, 2D2]', '[R L, E2]', '[2F2 2B2, 2U2]'], 8, 20),
  'crazybad-4x4x6-fisher-cuboid': R(['[R2, F2]', '[U, 2B2]', "[2U 3U', 2L2]", "[B2, 2D']", '[3U, 2F2]', "[U', 2Rw2]", '[3U2, B2]', '[2L2, 2Dw]'], 8, 20),
  'hunter-pillowed-2x4x6-cuboid': R(['[2U2, 2F2]', '[2U2, B2]', '[3U2, 2B2]', '[U2, 2B2]', '[3U2, F2]', '[D2, F2]', '[F B, U2]'], 8, 20),
  'sidgman-2x4x6-fisher-cuboid': R(['[2U2, R2]', '[R L, 2B2]', '[D2, F2]', '[U2, L2]', '[F B, U2]'], 8, 20),
  'sidgman-2x4x6-fisher-brick-wall-cube': R([], 0, 40),
  'sidgman-2x4x6-fisher-spiral-cube': R(['[3D2, 2Rw 2Lw]', '[2Rw2 2Lw2, 2D]', '[3D2, 2Fw 2Bw]'], 6, 30, undefined, true),
  'lee-super-mirror-4x4': R(["[2U, 2R']", '[2U2 R, D]', "[L' 3Lw, 2U]", "[D 3Dw', 2R']", "[2R2 D, L']", '[2U F, U]', '[2B L, B]', "[2U F, D']"], 8, 12, 5),
  'manqube-4x4-burr-mirror': R(["[U' 2D' F2, 2Uw2]", '[U 2D B2, U2]', '[U 2D F2, 2U2]'], 8, 20, 6),
  'manqube-5x5-burr-mirror': R(['[2U 2D R2, 2U2]', '[2U 2D R2, D2]', '[2U 2D R2, E2]', '[2U 2D L2, 2Uw2]'], 8, 20, 6),
  'xu-ai-bandaged-mirror-4x4': R(["[2Uw2, 2Rw' 2Lw']", '[2Uw2, 2Rw2]'], 6, 10, 6),
  'aj-pyramid': R(AJ_PYRAMID, 32, 8),
};

export const recipeFor = (id: GridModId): Recipe | undefined => RECIPES[id];
