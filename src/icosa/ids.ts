/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */

export interface IcosaEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  /** Library group: by what turns. */
  readonly category: 'face' | 'corner' | 'curvy' | 'hybrid' | 'mixup';
  readonly subGroup: string;
  readonly badge: string;
}

export const ICOSA_PUZZLES = [
  { id: 'mf8-icosaminx', title: 'MF8 Icosaminx', subtitle: 'Megaminx as an icosahedron · 12 corners turning in fifths · 62 pieces, 140 stickers', category: 'corner', subGroup: 'Icosahedra', badge: 'Fifth turns' },
  { id: 'mf8-icosamate', title: 'MF8 Icosamate', subtitle: 'Jason Smith · Pentultimate as an icosahedron · 12 corners, every turn moves half the puzzle · 80 stickers', category: 'corner', subGroup: 'Icosahedra', badge: 'Fifth turns' },
  { id: 'mf8-regular-astrominx', title: 'MF8 Regular Astrominx', subtitle: 'Keisuke Maruyama · Starminx as an icosahedron · 12 corners, nine equal triangles a face · 180 stickers', category: 'corner', subGroup: 'Icosahedra', badge: 'Fifth turns' },
  { id: 'evgeniy-icosahedron-standard', title: 'Evgeniy Icosahedron Standard', subtitle: 'Evgeniy Grigoriev · the Dogic in ten colours · 12 corners turning at two depths · 80 pieces', category: 'corner', subGroup: 'Icosahedra', badge: '2 depths' },
  { id: 'evgeniy-icosahedron-dogix', title: 'Evgeniy Icosahedron Dogix', subtitle: 'Evgeniy Grigoriev · the Dogic in twelve colours, one round each corner · 12 corners turning at two depths · 80 pieces', category: 'corner', subGroup: 'Icosahedra', badge: '2 depths' },
  { id: 'evgeniy-icosahedron-carousel', title: 'Evgeniy Icosahedron Carousel', subtitle: 'Evgeniy Grigoriev · the Dogic in twenty colours, one on each face · 12 corners turning at two depths · 80 pieces', category: 'corner', subGroup: 'Icosahedra', badge: '2 depths' },
  { id: 'yuxin-20-axis-soccer-cube', title: 'YuXin 20-Axis Soccer Cube', subtitle: 'Football (truncated icosahedron) · its 20 hexagons turn in thirds · 62 pieces, 212 stickers', category: 'face', subGroup: 'Footballs', badge: 'Third turns' },
  { id: 'mf8-eitans-star', title: "MF8 Eitan's Star", subtitle: 'Eitan Cher · deep-cut face-turning icosahedron (DeFTI) · 20 faces, jumbles · 260 stickers', category: 'face', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'mf8-radiolarian', title: 'MF8 Radiolarian', subtitle: 'Jason Smith · face-turning icosahedron cut through the face centres · 20 faces, jumbles · 300 stickers', category: 'face', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'mf8-oskars-icosaix', title: "MF8 Oskar's Icosaix", subtitle: 'Oskar van Deventer · face-turning icosahedron with nine equal triangles a face · 20 faces, jumbles · 180 stickers', category: 'face', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'yuxin-petal-icosahedron', title: 'YuXin Petal Icosahedron', subtitle: 'Kevin Uhrik · edge-turning icosahedron with curved cuts (Leaf Icosahedron) · 30 edges, jumbles · 140 stickers', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'yuxin-petal-icosahedron-ultimate', title: 'YuXin Petal Icosahedron Ultimate', subtitle: 'Kevin Uhrik · the Petal Icosahedron with its petals cut again, so that it jumbles freely · 30 edges', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'shengshou-3-layer-helicopter-icosahedron', title: 'ShengShou 3-Layer Helicopter Icosahedron', subtitle: 'Edge-turning icosahedron with curved cuts and a ball on every corner · 30 edges, jumbles · 140 tiles', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'shengshou-5-layer-helicopter-icosahedron', title: 'ShengShou 5-Layer Helicopter Icosahedron', subtitle: 'The Helicopter Icosahedron with its petals cut again, so that it jumbles freely · 30 edges · 200 tiles', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'aj-clover-icosahedron-12-color', title: 'AJ Clover Icosahedron', subtitle: 'A J Lu · face-turning icosahedron with ball cuts, twelve colours round the corners · 20 faces, jumbles · 120 stickers', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'verypuzzle-clover-icosahedron-d1', title: 'VeryPuzzle Clover Icosahedron D1', subtitle: 'Leslie Le · two overlapping discs on every edge that jumble, and 12 corners in fifths · 500 stickers', category: 'curvy', subGroup: 'Icosahedra', badge: 'Jumble' },
  { id: 'xj-curvy-face-turning-rhombic-triacontahedron-plus', title: 'XJ Curvy Rhombic Triacontahedron Plus', subtitle: 'Kairis Wu · 30 rhombic faces with curved cuts, jumbles · pieces split by the jumbling cuts', category: 'curvy', subGroup: 'Rhombic triacontahedra', badge: 'Jumble' },
  { id: 'verypuzzle-classical-tuttminx', title: 'VeryPuzzle Classical Tuttminx', subtitle: 'Lee Tutt · football whose 12 pentagons turn in fifths and 20 hexagons in thirds · 182 pieces, 392 stickers', category: 'face', subGroup: 'Footballs', badge: '32 faces' },
  { id: 'verypuzzle-speed-tuttminx', title: 'VeryPuzzle Speed Tuttminx', subtitle: 'Tuttminx with hollow faces and curved cuts · 12 pentagons turn in fifths, 20 hexagons in thirds · 182 pieces', category: 'face', subGroup: 'Footballs', badge: '32 faces' },
  { id: 'verypuzzle-wandering-tuttminx', title: 'VeryPuzzle Wandering Tuttminx', subtitle: 'Tuttminx with a flower-shaped gear on every face, rolled along by pins on the corners · 32 faces, 32 flowers', category: 'face', subGroup: 'Footballs', badge: 'Gears' },
  { id: 'verypuzzle-lovebird', title: 'VeryPuzzle Lovebird', subtitle: 'Tuttminx with corners only, shaped like pairs of birds on the hexagons · 60 pieces', category: 'face', subGroup: 'Footballs', badge: 'Corners' },
  { id: 'verypuzzle-void-tuttminx', title: 'VeryPuzzle Void Tuttminx', subtitle: 'Lee Tutt · the Tuttminx without face centres, one looks right through · 12 pentagons and 20 hexagons turn · 150 pieces', category: 'face', subGroup: 'Footballs', badge: '32 faces' },
  { id: 'verypuzzle-truncated-icosidodecahedron', title: 'VeryPuzzle Truncated Icosidodecahedron', subtitle: '12 decagons, 20 hexagons and 30 squares, all of them turn · 62 axes', category: 'curvy', subGroup: 'Truncated icosidodecahedra', badge: '62 faces' },
  { id: 'verypuzzle-void-truncated-icosidodecahedron', title: 'VeryPuzzle Void Truncated Icosidodecahedron', subtitle: 'The same without the middles of its decagons and hexagons · 62 axes', category: 'curvy', subGroup: 'Truncated icosidodecahedra', badge: '62 faces' },
  { id: 'zepuzzles-hexecontaminx', title: 'ZePuzzles Hexecontaminx', subtitle: 'Jacob Keener · pentakis dodecahedron with sixty faces · all 32 corners turn, curved cuts', category: 'curvy', subGroup: 'Pentakis dodecahedra', badge: '32 corners' },
] as const satisfies readonly IcosaEntry[];

export type IcosaId = (typeof ICOSA_PUZZLES)[number]['id'];
export const isIcosaId = (id: string | null): id is IcosaId => ICOSA_PUZZLES.some((p) => p.id === id);
