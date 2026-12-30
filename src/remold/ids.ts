/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

import { GHOSTS } from './ghostIds';

export interface RemoldEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export const REMOLDS = [
  { id: 'qj-skewb-diamond', title: 'QJ Skewb Diamond', subtitle: 'QJ · Skewb as an octahedron · 14 pieces, keeps its shape', badge: 'Third turns' },
  { id: 'qj-skewb-ultimate', title: 'QJ Skewb Ultimate', subtitle: 'QJ · Tony Fisher · Skewb as a dodecahedron · centres must stand the right way too', badge: 'Third turns' },
  { id: 'mefferts-skewb-xtreme', title: "Meffert's Skewb Xtreme", subtitle: "Meffert's · Tony Fisher · Skewb with notched edges, every face an X · 14 pieces", badge: 'Third turns' },
  { id: 'qiyi-twisty-skewb', title: 'QiYi Twisty Skewb', subtitle: 'QiYi · Skewb wrung by a quarter turn, with hollow sides · changes shape', badge: 'Shape shift' },
  { id: 'moyu-fisher-skewb', title: 'MoYu Fisher Skewb', subtitle: 'MoYu · Nathan Wilson · Skewb turned by 45° in its cube, like a Fisher Cube · changes shape', badge: 'Shape shift' },
  { id: 'lee-mirror-skewb', title: 'Lee Mirror Skewb', subtitle: 'Lee · Skewb with its centre shifted, one colour, solved by shape', badge: 'Mirror' },
  { id: 'fangcun-ghost-skewb', title: 'FangCun Ghost Skewb', subtitle: 'FangCun · Skewb tilted inside a cube, one half turned · one colour, solved by shape', badge: 'Ghost' },
  { id: 'mf8-skewskewb', title: 'mf8 Skewskewb', subtitle: 'mf8 · Skewb turned by 60° about one of its axes inside the cube · six colours, changes shape', badge: 'Shape shift' },
  { id: 'qiyi-sail-skewb', title: 'QiYi Sail Skewb', subtitle: 'QiYi · the plain Skewb as a cube, with large tiles · 8 corners, 6 centres', badge: 'Third turns' },
  { id: 'z-pillowed-skewb', title: 'Z Pillowed Skewb', subtitle: 'ZCube · Skewb with puffed-up faces and five-part centre stickers', badge: 'Third turns' },
  { id: 'qj-skewb-dodecahedron', title: 'QJ Skewb Dodecahedron', subtitle: 'QJ · Skewb as a rhombic dodecahedron: twelve rhombs, each cut into four', badge: 'Third turns' },
  { id: 'qj-skewb-megaminx', title: 'QJ Skewb Megaminx', subtitle: 'QJ · looks like a Megaminx, turns like a 3×3×3: six faces, quarter turns · changes shape', badge: 'Quarter turns' },
  { id: 'galaxy-icosaminx', title: 'GalaxyPuzzle Icosaminx', subtitle: 'GalaxyPuzzle · Megaminx mechanism in an icosahedron · 12 axes, 62 pieces', badge: 'Fifth turns' },
  { id: 'ghost-megaminx', title: 'Ghost Megaminx', subtitle: 'Megaminx tilted inside a dodecahedron, two layers turned · one colour, solved by shape', badge: 'Ghost' },
  { id: 'ghost-gigaminx', title: 'Ghost Gigaminx', subtitle: 'Gigaminx tilted inside a dodecahedron, six layers turned · one colour, solved by shape', badge: 'Ghost' },
  { id: 'lee-mirror-kilominx', title: 'Lee Mirror Kilominx', subtitle: 'Lee · Kilominx with its centre shifted, one colour, solved by shape', badge: 'Mirror' },
  { id: 'evgeniy-bubbleminx', title: 'Evgeniy Bubbleminx', subtitle: 'Evgeniy Grigoriev · Curvy Megaminx: bowl-shaped cuts, round centre stickers', badge: 'Fifth turns' },
  { id: 'calvins-bai-niao', title: "Calvin's Bai-Niao-Chao-Feng", subtitle: "Calvin's Puzzle · Megaminx with round cuts, turned by 36° in its body · changes shape", badge: 'Shape shift' },
  { id: 'megaminx-barrel-v1', title: 'Junior Megaminx Barrel V1', subtitle: 'Lee · Kilominx as a barrel, blue, yellow and red · changes shape', badge: 'Shape shift' },
  { id: 'megaminx-barrel-v2', title: 'Junior Megaminx Barrel V2', subtitle: 'Lee · Kilominx as a barrel, metallic stickers with windows · changes shape', badge: 'Shape shift' },
  { id: 'conaminx', title: 'Conaminx', subtitle: 'Kanyon · Tingman · Pyraminx as a cone, three colours round it and one below · changes shape', badge: 'Shape shift' },
  { id: 'ahsoka-megaminx-ball', title: 'Ahsoka Megaminx Ball', subtitle: "Calvin's Puzzle · Megaminx as a clear ball with a star map across all pieces", badge: 'Picture' },
  { id: 'traiphums-dinomorphix', title: "Traiphum's Dinomorphix", subtitle: 'Traiphum · Dino Cube as a pillowed tetrahedron: eight axes, ringed stickers', badge: 'Third turns' },
  { id: 'lefun-ghost-pyraminx', title: 'LeFun Ghost Pyraminx', subtitle: 'LeFun · Halpern-Meier tetrahedron, tilted, one half turned · one colour, solved by shape', badge: 'Ghost' },
  { id: 'shengshou-mirror-pyraminx', title: 'ShengShou Mirror Pyraminx', subtitle: "ShengShou · Jing's Pyraminx with its centre shifted, one colour, solved by shape", badge: 'Mirror' },
  { id: 'yuxin-penrose-pyraminx', title: 'YuXin Penrose Pyraminx', subtitle: 'YuXin · Black Kylin · Pyraminx with two rounded edges and only two sides', badge: 'Two sides' },
  { id: 'mefferts-pillowed-pyraminx', title: "Meffert's Pillowed Pyraminx", subtitle: "Meffert's · Adam G. Cowan · Pyraminx with puffed-up faces", badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v1', title: 'FanXin Pyraminx Mod V1', subtitle: 'FanXin · Little Pagoda · four rings and four tips, a puzzle for beginners', badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v2', title: 'FanXin Pyraminx Mod V2', subtitle: 'FanXin · Little Windmill · round windows with three leaves and white arms', badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v3', title: 'FanXin Pyraminx Mod V3', subtitle: 'FanXin · Little Gold Coin · round coins with a triangle and three leaves', badge: 'Third turns' },
  { id: 'qiyi-skewb', title: 'QiYi Skewb', subtitle: 'QiYi · MoFangGe · the competition Skewb · 8 corners, 6 centres', badge: 'Third turns' },
  { id: 'lanlan-master-skewb', title: 'LanLan Master Skewb', subtitle: 'LanLan · two cuts on each line, with slices between · 50 pieces', badge: 'Third turns' },
  { id: 'lanlan-curvy-rhombohedron', title: 'LanLan Skewb Curvy Rhombohedron', subtitle: 'LanLan · Skewb as a pillowed rhombohedron · changes shape', badge: 'Shape shift' },
  { id: 'qiyi-super-ivy', title: 'QiYi Super Ivy Cube', subtitle: 'QiYi · Rex Cube with wide circles, coloured plastic · eight corners turn', badge: 'Curved cuts' },
  { id: 'qiyi-dimension-ivy', title: 'QiYi Dimension Ivy Cube', subtitle: 'QiYi · Ivy Cube with outlines instead of stickers · four corners turn', badge: 'Curved cuts' },
  { id: 'mf8-dino-cube', title: 'mf8 Dino Cube', subtitle: 'mf8 · eight corners turn, twelve edge pieces', badge: 'Third turns' },
  { id: 'moyu-redi-cube', title: 'MoYu Redi Cube', subtitle: 'MoYu · Oskar van Deventer · Dino Cube with corners', badge: 'Third turns' },
  { id: 'mfjs-barrel-redi', title: 'MFJS Barrel Redi Cube', subtitle: 'MFJS · Redi Cube as a barrel in four colours · changes shape', badge: 'Shape shift' },
  { id: 'lanlan-rex-cube', title: 'LanLan Rex Cube', subtitle: 'LanLan · Andrew Cormier · six centres, 24 petals, 12 edges', badge: 'Curved cuts' },
  { id: 'aj-red-cotton', title: 'AJ Red Cotton Curvy Dino Cube', subtitle: 'AJ · ZiiCube · three round layers on every corner', badge: 'Curved cuts' },
  { id: 'evgeniy-curvy-dino', title: 'Evgeniy Curvy Dino', subtitle: 'Evgeniy Grigoriev · Compy Cube with wavy cuts · fixed centres', badge: 'Curved cuts' },
  { id: 'evgeniy-pillow-dino', title: 'Evgeniy Pillow Dino I', subtitle: 'Evgeniy Grigoriev · Dino Cube with puffed-up faces', badge: 'Third turns' },
  { id: 'evgeniy-void-dino', title: 'Evgeniy Void Pillowed Dino II', subtitle: 'Evgeniy Grigoriev · pillowed Dino Cube with holes in its faces', badge: 'Third turns' },
  { id: 'mf8-dino-cylinder', title: 'mf8 + SMAZ Dino Cylinder', subtitle: 'mf8 · SMAZ · Dino Cube as a cylinder · changes shape', badge: 'Shape shift' },
  { id: 'calvins-flat-dino', title: "Calvin's Flat Dino Cube", subtitle: "Calvin's Puzzle · Dino Cube of coloured plastic", badge: 'Third turns' },
  { id: 'dayan-dino-skewb', title: 'DaYan Dino Skewb', subtitle: 'DaYan · Four Cube · half Master Skewb, half Dino Cube', badge: 'Third turns' },
  { id: 'dayan-master-f-skewb', title: 'DaYan Master F Skewb', subtitle: 'DaYan · 4-Axis 5-Rank Cube · four uneven cuts on each line', badge: 'Third turns' },
  { id: 'lanlan-squished-skewb', title: 'LanLan Squished Skewb', subtitle: 'LanLan · Skewb in a squashed cube · changes shape', badge: 'Shape shift' },
  { id: 'lanlan-x-skewb', title: 'LanLan X-Skewb', subtitle: 'LanLan · four sides with an X, two with three bars · changes shape', badge: 'Shape shift' },
  { id: 'lanlan-grid-skewb', title: 'LanLan Grid Skewb', subtitle: 'LanLan · Skewb that looks like a 3×3×2 · changes shape', badge: 'Shape shift' },
  { id: 'lanlan-phoenix-eyes', title: 'LanLan Phoenix Eyes Skewb', subtitle: 'LanLan · Skewb with far extended corners · keeps its shape', badge: 'Third turns' },
  { id: 'lanlan-nested-cube', title: 'LanLan Skewb Nested Cube', subtitle: 'LanLan · Squished Skewb centres round a small Skewb · changes shape', badge: 'Shape shift' },
  { id: 'qiyi-dimension-skewb', title: 'QiYi Dimension Skewb', subtitle: 'QiYi · Skewb with outlines instead of stickers', badge: 'Third turns' },
  { id: 'yuxin-8-petals', title: 'YuXin 8-Petals Cube', subtitle: 'YuXin · Redi Cube with round cuts, eight petals on each face', badge: 'Curved cuts' },
  { id: 'mf8-unicorn-cube', title: 'mf8 Unicorn Cube', subtitle: 'mf8 · 3×3×3 with four corners that turn too · 90° turns lock them', badge: 'Bandages itself' },
  { id: 'aj-bubble-skewb', title: 'AJ Bubble Skewb', subtitle: 'AJ · Ivy Cube with round tunnels and rings · four corners turn', badge: 'Curved cuts' },
  { id: 'mfjs-maple-leaf-skewb', title: 'MFJS MeiLong Maple Leaf Skewb', subtitle: 'MFJS · Skewb with leaves in its centres · sides flip half-way through a turn', badge: 'Third turns' },
  { id: 'mfjs-double-skewb', title: 'MFJS MeiLong Double Skewb', subtitle: 'MFJS · a second set of centres inside a Skewb', badge: 'Third turns' },
  { id: 'ze-domino-skewb', title: 'ZePuzzles Domino Skewb', subtitle: 'ZePuzzles · Skewb from the front, 2×2×2 from the side · halves and edges turn', badge: 'Half turns' },
  { id: 'ze-circle-compy', title: 'ZePuzzles Circle Compy Cube', subtitle: 'ZePuzzles · eight corners and a round disc in every face', badge: 'Corners and discs' },
  { id: 'lanlan-4-corners', title: 'LanLan 4-Corners Cube', subtitle: 'LanLan · David Pitcher · twelve leaning layers and four corners · jumbles', badge: 'Jumbling' },
  { id: 'pitcher-4-corner', title: 'LanLan Pitcher 4-Corner Cube', subtitle: 'LanLan · David Pitcher · only every other corner moves · jumbles', badge: 'Jumbling' },
  { id: 'pitcher-octo-star', title: 'Pitcher Octo-Star Cube', subtitle: 'David Pitcher · faces stop every 45°, a star on each · changes shape', badge: 'Jumbling' },
  { id: 'qiyi-pentacle', title: 'QiYi Pentacle Cube', subtitle: 'QiYi · 3×3×3 with a turning pentagram in every face', badge: 'Bandages itself' },
  { id: 'qj-tetrakaidecahedron', title: 'QJ Tetrakaidecahedron', subtitle: 'QJ · Skewb as a truncated octahedron with 14 sides · 14 pieces, keeps its shape', badge: '14 sides' },
  { id: 'manqube-icosahedron-skewb', title: 'Icosahedron Skewb', subtitle: 'Manqube · Skewb in a solid with 20 faces, standing on a corner · changes shape', badge: 'Shape shift' },
  { id: 'manqube-curvy-octahedron-megaminx', title: 'Curvy Octahedron Megaminx', subtitle: 'Manqube · Megaminx with round cuts in an octahedron · changes shape', badge: 'Shape shift' },
  { id: 'manqube-rhombic-kilominx', title: 'Rhombic Dodecahedron Kilominx', subtitle: 'Manqube · Kilominx askew in a solid of twelve rhombs, open at the core · changes shape', badge: 'Shape shift' },
  { id: 'lee-pyramid-pentahedron-tower-fisher', title: 'Lee Pyramid Pentahedron Tower (Fisher)', subtitle: 'Lee · Skewb turned by 45° in a square pyramid, like a Fisher Cube · changes shape', badge: 'Shape shift' },
  ...GHOSTS,
] as const satisfies readonly RemoldEntry[];

export type RemoldId = (typeof REMOLDS)[number]['id'];

/** Outsides of pieces so narrow that no sticker with a border fits on them: the panel leaves them out of its count. Tested against the meshes. */
export const BARE: Partial<Record<RemoldId, number>> = {
  'manqube-icosahedron-skewb': 4,
  'manqube-rhombic-kilominx': 12,
  'ghost-gigaminx': 18,
  'ghost-megaminx': 7,
  'ji-ghost-fto': 3,
  'lee-mirror-skewb': 3,
  'lefun-ghost-pyraminx': 1,
  'manish-curvy-copter-mirror': 8,
  'manish-hexaminx-ghost': 2,
  'manish-rhomdo-ghost-skewb': 2,
};

export const REMOLD_IDS: readonly RemoldId[] = REMOLDS.map((p) => p.id);
export const isRemoldId = (id: string | null): id is RemoldId => REMOLDS.some((p) => p.id === id);
