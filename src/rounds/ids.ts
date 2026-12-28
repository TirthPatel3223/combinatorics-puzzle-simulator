/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */
export const ROUNDS = [
  { id: 'kanyon-2-circle-puzzle', title: 'Kanyon 2-Circle Puzzle', subtitle: 'Two flat circles that share a lens of three pieces · 60° turns', badge: 'Flat' },
  { id: 'kanyon-wavy-2-circle-puzzle', title: 'Kanyon Wavy 2-Circle Puzzle', subtitle: 'The two circles with a wavy top: solved by colour and shape', badge: 'Flat' },
  { id: 'verypuzzle-seven-star-ufo', title: 'VeryPuzzle Seven Star UFO', subtitle: 'Seven 2×2 balls in a disc that swaps their halves', badge: '7 × 2×2' },
  { id: 'verypuzzle-mini-geranium', title: 'VeryPuzzle Mini Geranium', subtitle: 'Two crossing circles of 46 pieces · blocked while a piece lies across a rim', badge: '2 circles' },
  { id: 'verypuzzle-pocket-geranium', title: 'VeryPuzzle Pocket Geranium', subtitle: 'Three circles in a row, 60 pieces · blocked while a piece lies across a rim', badge: '3 circles' },
  { id: 'verypuzzle-geranium', title: 'VeryPuzzle Geranium', subtitle: 'Five circles round one pentagon, 71 pieces · stops in steps of 36°', badge: '5 circles' },
  { id: 'verypuzzle-geranium-plus', title: 'VeryPuzzle Geranium Plus', subtitle: 'The Geranium with every arm cut into a star and three bars · 86 pieces', badge: '5 circles' },
  { id: 'verypuzzle-geranium-v', title: 'VeryPuzzle Geranium V', subtitle: 'Five circles that show and five hidden ones, round a pink star · 116 pieces', badge: '5 + 5 circles' },
  { id: 'verypuzzle-geranium-w', title: 'VeryPuzzle Geranium W', subtitle: 'Eleven circles that show and ten hidden ones · 279 pieces', badge: '11 + 10 circles' },
  { id: 'verypuzzle-olympic-geranium', title: 'VeryPuzzle Olympic Geranium', subtitle: 'Five circles placed like the Olympic rings · 106 pieces', badge: '5 circles' },
  { id: 'verypuzzle-butterfly-geranium', title: 'VeryPuzzle Butterfly Geranium', subtitle: 'Six circles in the wings and one hidden in the body · 146 pieces', badge: '6 + 1 circles' },
  { id: 'verypuzzle-super-geranium', title: 'VeryPuzzle Super Geranium', subtitle: 'A Geranium with a second ring of circles · 156 pieces', badge: '10 circles' },
  { id: 'verypuzzle-super-geranium-plus', title: 'VeryPuzzle Super Geranium Plus', subtitle: 'The Super Geranium with every arm cut into a star and three bars · 186 pieces', badge: '10 circles' },
  { id: 'verypuzzle-hex-shaper', title: 'VeryPuzzle Hex Shaper', subtitle: 'Three circles in an inflated body · 60° turns that leave steps', badge: '3 circles' },
  { id: 'verypuzzle-eliac', title: 'VeryPuzzle Eliac', subtitle: 'Two circles, one turning by 90°, one by 180° · 55 pieces', badge: '2 circles' },
  { id: 'verypuzzle-snow-mystery', title: 'VeryPuzzle Snow Mystery', subtitle: 'A two-layer snowflake whose arms flip over between the layers', badge: '2 layers' },
  { id: 'verypuzzle-super-star', title: 'VeryPuzzle Super Star', subtitle: 'Twelve five-pointed and twenty six-pointed stars · 90 pieces', badge: '32 stars' },
  { id: 'arecibo', title: 'Arecibo', subtitle: 'Two circles that overlap by more than half, 69 pieces · 120° turns', badge: '2 circles' },
  { id: 'arecibo-plus', title: 'Arecibo Plus', subtitle: 'Three circles and a hidden one in the middle · 112 pieces', badge: '3 + 1 circles' },
  { id: 'rainbow-arecibo', title: 'Rainbow Arecibo', subtitle: 'Six circles in a ring that all share one hexagon · 139 pieces', badge: '6 circles' },
  { id: 'rainbow-arecibo-plus', title: 'Rainbow Arecibo Plus', subtitle: 'Seven circles, 60° turns, never blocked · 301 pieces', badge: '7 circles' },
  { id: 'pyramium', title: 'Pyramium', subtitle: 'Six circles piled up one on two on three · 90° turns, 83 pieces', badge: '6 circles' },
  { id: 'verypuzzle-algol', title: 'VeryPuzzle Algol', subtitle: 'Two circles of four shapes that jumble · 35 pieces', badge: '2 circles' },
] as const;

export type RoundId = (typeof ROUNDS)[number]['id'];
export const isRoundId = (id: string | null): id is RoundId => ROUNDS.some((p) => p.id === id);
