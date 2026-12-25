/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface RemoldEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly category: 'corner' | 'face' | 'shape';
  readonly subGroup: string;
  readonly badge: string;
}

export const REMOLDS = [
  { id: 'qj-skewb-diamond', title: 'QJ Skewb Diamond', subtitle: 'QJ · Skewb as an octahedron · 14 pieces, keeps its shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'qj-skewb-ultimate', title: 'QJ Skewb Ultimate', subtitle: 'QJ · Tony Fisher · Skewb as a dodecahedron · centres must stand the right way too', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'mefferts-skewb-xtreme', title: "Meffert's Skewb Xtreme", subtitle: "Meffert's · Tony Fisher · Skewb with notched edges, every face an X · 14 pieces", category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'qiyi-twisty-skewb', title: 'QiYi Twisty Skewb', subtitle: 'QiYi · Skewb wrung by a quarter turn, with hollow sides · changes shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Shape shift' },
  { id: 'moyu-fisher-skewb', title: 'MoYu Fisher Skewb', subtitle: 'MoYu · Nathan Wilson · Skewb turned by 45° in its cube, like a Fisher Cube · changes shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Shape shift' },
  { id: 'lee-mirror-skewb', title: 'Lee Mirror Skewb', subtitle: 'Lee · Skewb with its centre shifted, one colour, solved by shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Mirror' },
  { id: 'fangcun-ghost-skewb', title: 'FangCun Ghost Skewb', subtitle: 'FangCun · Skewb tilted inside a cube, one half turned · one colour, solved by shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Ghost' },
  { id: 'mf8-skewskewb', title: 'mf8 Skewskewb', subtitle: 'mf8 · Skewb turned by 60° about one of its axes inside the cube · six colours, changes shape', category: 'corner', subGroup: 'Skewb Mods', badge: 'Shape shift' },
  { id: 'qiyi-sail-skewb', title: 'QiYi Sail Skewb', subtitle: 'QiYi · the plain Skewb as a cube, with large tiles · 8 corners, 6 centres', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'z-pillowed-skewb', title: 'Z Pillowed Skewb', subtitle: 'ZCube · Skewb with puffed-up faces and five-part centre stickers', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'qj-skewb-dodecahedron', title: 'QJ Skewb Dodecahedron', subtitle: 'QJ · Skewb as a rhombic dodecahedron: twelve rhombs, each cut into four', category: 'corner', subGroup: 'Skewb Mods', badge: 'Third turns' },
  { id: 'qj-skewb-megaminx', title: 'QJ Skewb Megaminx', subtitle: 'QJ · looks like a Megaminx, turns like a 3×3×3: six faces, quarter turns · changes shape', category: 'shape', subGroup: 'Shape Mods', badge: 'Quarter turns' },
  { id: 'galaxy-icosaminx', title: 'GalaxyPuzzle Icosaminx', subtitle: 'GalaxyPuzzle · Megaminx mechanism in an icosahedron · 12 axes, 62 pieces', category: 'face', subGroup: 'Dodecahedra', badge: 'Fifth turns' },
  { id: 'ghost-megaminx', title: 'Ghost Megaminx', subtitle: 'Megaminx tilted inside a dodecahedron, two layers turned · one colour, solved by shape', category: 'face', subGroup: 'Dodecahedra', badge: 'Ghost' },
  { id: 'ghost-gigaminx', title: 'Ghost Gigaminx', subtitle: 'Gigaminx tilted inside a dodecahedron, six layers turned · one colour, solved by shape', category: 'face', subGroup: 'Dodecahedra', badge: 'Ghost' },
  { id: 'lee-mirror-kilominx', title: 'Lee Mirror Kilominx', subtitle: 'Lee · Kilominx with its centre shifted, one colour, solved by shape', category: 'face', subGroup: 'Dodecahedra', badge: 'Mirror' },
  { id: 'evgeniy-bubbleminx', title: 'Evgeniy Bubbleminx', subtitle: 'Evgeniy Grigoriev · Curvy Megaminx: bowl-shaped cuts, round centre stickers', category: 'face', subGroup: 'Dodecahedra', badge: 'Fifth turns' },
  { id: 'calvins-bai-niao', title: "Calvin's Bai-Niao-Chao-Feng", subtitle: "Calvin's Puzzle · Megaminx with round cuts, turned by 36° in its body · changes shape", category: 'face', subGroup: 'Dodecahedra', badge: 'Shape shift' },
  { id: 'megaminx-barrel-v1', title: 'Junior Megaminx Barrel V1', subtitle: 'Lee · Kilominx as a barrel, blue, yellow and red · changes shape', category: 'face', subGroup: 'Dodecahedra', badge: 'Shape shift' },
  { id: 'megaminx-barrel-v2', title: 'Junior Megaminx Barrel V2', subtitle: 'Lee · Kilominx as a barrel, metallic stickers with windows · changes shape', category: 'face', subGroup: 'Dodecahedra', badge: 'Shape shift' },
  { id: 'conaminx', title: 'Conaminx', subtitle: 'Kanyon · Tingman · Pyraminx as a cone, three colours round it and one below · changes shape', category: 'corner', subGroup: 'Pyraminxes', badge: 'Shape shift' },
  { id: 'ahsoka-megaminx-ball', title: 'Ahsoka Megaminx Ball', subtitle: "Calvin's Puzzle · Megaminx as a clear ball with a star map across all pieces", category: 'face', subGroup: 'Dodecahedra', badge: 'Picture' },
  { id: 'traiphums-dinomorphix', title: "Traiphum's Dinomorphix", subtitle: 'Traiphum · Dino Cube as a pillowed tetrahedron: eight axes, 12 pieces · changes shape', category: 'corner', subGroup: 'Dino Mods', badge: 'Shape shift' },
  { id: 'lefun-ghost-pyraminx', title: 'LeFun Ghost Pyraminx', subtitle: 'LeFun · Halpern-Meier tetrahedron, tilted, one half turned · one colour, solved by shape', category: 'corner', subGroup: 'Pyraminxes', badge: 'Ghost' },
  { id: 'shengshou-mirror-pyraminx', title: 'ShengShou Mirror Pyraminx', subtitle: "ShengShou · Jing's Pyraminx with its centre shifted, one colour, solved by shape", category: 'corner', subGroup: 'Pyraminxes', badge: 'Mirror' },
  { id: 'yuxin-penrose-pyraminx', title: 'YuXin Penrose Pyraminx', subtitle: 'YuXin · Black Kylin · Pyraminx with two rounded edges and only two sides', category: 'corner', subGroup: 'Pyraminxes', badge: 'Two sides' },
  { id: 'mefferts-pillowed-pyraminx', title: "Meffert's Pillowed Pyraminx", subtitle: "Meffert's · Adam G. Cowan · Pyraminx with puffed-up faces", category: 'corner', subGroup: 'Pyraminxes', badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v1', title: 'FanXin Pyraminx Mod V1', subtitle: 'FanXin · Little Pagoda · four rings and four tips, a puzzle for beginners', category: 'corner', subGroup: 'Pyraminxes', badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v2', title: 'FanXin Pyraminx Mod V2', subtitle: 'FanXin · Little Windmill · round windows with three leaves and white arms', category: 'corner', subGroup: 'Pyraminxes', badge: 'Third turns' },
  { id: 'fanxin-pyraminx-v3', title: 'FanXin Pyraminx Mod V3', subtitle: 'FanXin · Little Gold Coin · round coins with a triangle and three leaves', category: 'corner', subGroup: 'Pyraminxes', badge: 'Third turns' },
] as const satisfies readonly RemoldEntry[];

export type RemoldId = (typeof REMOLDS)[number]['id'];

export const REMOLD_IDS: readonly RemoldId[] = REMOLDS.map((p) => p.id);
export const isRemoldId = (id: string | null): id is RemoldId => REMOLDS.some((p) => p.id === id);
