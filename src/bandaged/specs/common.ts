import type { Look, ScramblePlan, Spec } from '../spec';

/** Stickers on black plastic, as on the other puzzles of the app. Lengths in cubies. */
export const STICKERS: Look = { plastic: '#17181b', radius: 0.07, gap: 0.008, border: 0.075, corner: 0.09, lift: 0.012 };
/**
 * The bandaged cubes: flat stickers on solid pieces that stand close together. The real ones mostly have thick tiles on rounded single
 * cubies; the plain look is wanted here. The big cubies of the small cubes get finer borders, so that the black lines are as wide on all.
 */
export const bandagedLook = (n: number): Look => {
  const k = Math.min(1, (n + 1) / 5);
  return { ...STICKERS, radius: 0.03 * k, gap: 0.004 * k, border: 0.075 * k, corner: { share: 0.07, most: 0.1 } };
};
/** Coloured plastic without stickers. */
export const SOLID: Look = { plastic: '#2b2d31', radius: 0.07, gap: 0.006, border: 0, corner: 0, lift: 0, paint: true };

/** The same without stickers, for cubes whose pieces should not look rounded. */
export const SOLID_BLOCKS: Look = { ...SOLID, radius: 0.045, gap: 0.004 };

/** Colours in the order U R F D L B. */
export const CALVIN = ['#f2622a', '#0b84d6', '#f3f3f0', '#c9202f', '#1c9c66', '#f6d51f'] as const;
export const [ORANGE, BLUE, WHITE, RED, GREEN, YELLOW] = CALVIN;

export type Draft = Omit<Spec, 'id' | 'scramble'> & { readonly scramble?: Partial<ScramblePlan> };

/**
 * Cubes and cuboids: crisp edges, only softened, as on the plain ones (src/cuboids). The real puzzles are often rounder; the sharper
 * look is wanted here. The stickers nearly fill their pieces, and their corners are rounded in proportion, so that thin ones stay rectangles.
 */
export const BOX: Look = { ...STICKERS, radius: 0.04, border: 0.065, corner: { share: 0.07, most: 0.1 } };
/** Without stickers only the rounding shows where the cuts are, so it is a little wider. */
export const SOLID_BOX: Look = { ...SOLID, radius: 0.05 };
