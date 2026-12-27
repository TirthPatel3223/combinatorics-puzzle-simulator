/** The puzzles of this engine as the library lists them. Kept apart from specs.ts, which only loads with a puzzle. */
export const ROUNDS = [
  { id: 'kanyon-2-circle-puzzle', title: 'Kanyon 2-Circle Puzzle', subtitle: 'Two flat circles that share a lens of three pieces · 60° turns', badge: 'Flat' },
  { id: 'kanyon-wavy-2-circle-puzzle', title: 'Kanyon Wavy 2-Circle Puzzle', subtitle: 'The two circles with a wavy top: solved by colour and shape', badge: 'Flat' },
  { id: 'verypuzzle-seven-star-ufo', title: 'VeryPuzzle Seven Star UFO', subtitle: 'Seven 2×2 balls in a disc that swaps their halves', badge: '7 × 2×2' },
] as const;

export type RoundId = (typeof ROUNDS)[number]['id'];
export const isRoundId = (id: string | null): id is RoundId => ROUNDS.some((p) => p.id === id);
