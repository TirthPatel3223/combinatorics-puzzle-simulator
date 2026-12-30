import { ICOSA_PUZZLES, type IcosaId } from '../../src/icosa/ids';

/** The jumbling puzzles take a second or more each; the rest go together in the last group. */
const JUMBLING: readonly (readonly IcosaId[])[] = [
  ['mf8-eitans-star', 'yuxin-petal-icosahedron', 'aj-clover-icosahedron-12-color'],
  ['mf8-radiolarian', 'mf8-oskars-icosaix', 'shengshou-3-layer-helicopter-icosahedron'],
  ['yuxin-petal-icosahedron-ultimate', 'shengshou-5-layer-helicopter-icosahedron'],
  ['xj-curvy-face-turning-rhombic-triacontahedron-plus', 'verypuzzle-clover-icosahedron-d1'],
  ['verypuzzle-rhombic-tuttminx', 'verypuzzle-rhombic-tuttminx-66', 'verypuzzle-rhombic-tuttminx-f2', 'verypuzzle-tuttminx-f2'],
  ['verypuzzle-rhombic-tuttminx-f1', 'verypuzzle-giga-rhombic-tuttminx', 'verypuzzle-gigatuttminx'],
  ['verypuzzle-big-stingray', 'verypuzzle-big-stingray-f1', 'verypuzzle-big-stingray-f2', 'verypuzzle-rhombic-triacontahedron-f1', 'verypuzzle-icosahedron-chaotic', 'verypuzzle-icosahedron-77'],
];
export const GROUPS: readonly (readonly IcosaId[])[] = [...JUMBLING, ICOSA_PUZZLES.map((p) => p.id).filter((id) => !JUMBLING.flat().includes(id))];
