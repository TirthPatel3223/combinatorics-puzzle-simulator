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
  { id: 'pocket-quatrium', title: 'Pocket Quatrium', subtitle: 'Two printed circles that share a lens of seven pieces · 90° turns', badge: '2 circles' },
  { id: 'pocket-tritium', title: 'Pocket Tritium', subtitle: 'Three printed circles on the corners of a square, 48 pieces · 90° turns', badge: '3 circles' },
  { id: '9p-ring', title: '9P-ring', subtitle: 'Nine printed circles in seven bands of colour, 109 pieces · 90° turns', badge: '9 circles' },
  { id: 'bauhinium', title: 'Bauhinium', subtitle: 'A large circle turning by 180° and a small one turning by 72° · 28 pieces', badge: '2 circles' },
  { id: 'bauhinium-plus', title: 'Bauhinium Plus', subtitle: 'Two small circles that trade pieces through a large one · 72° and 180°', badge: '3 circles' },
  { id: 'curvystar', title: 'Curvystar (Mimosa)', subtitle: 'Two deeply crossing circles, 72° and 180° · 73 pieces of nine shapes', badge: '2 circles' },
  { id: 'oskar-screw-enigma', title: 'Oskar Screw-Enigma', subtitle: "Engel's Enigma on a thread: every 60° turn lifts or lowers a circle by 2 mm", badge: 'Threaded' },
] as const;

export type RoundId = (typeof ROUNDS)[number]['id'];
export const isRoundId = (id: string | null): id is RoundId => ROUNDS.some((p) => p.id === id);
