import { type Vec3 } from '../puzzle/vec';
import { CORNERS, FACES, FACE_NORMAL } from './geometry';

/**
 * The 14 pieces that turns carry around. A pronged corner is a carrier with three edge tabs and the gear on top of it; a
 * centre is a carrier with two blocks and the sun on top of it. Tall corners are one solid part.
 */
export interface Piece {
  readonly id: number;
  readonly kind: 'pronged' | 'tall' | 'centre';
  readonly name: string;
  /** Vertex or face normal it starts at. */
  readonly home: Vec3;
}
const of = (pronged: boolean) => CORNERS.filter((c) => c.pronged === pronged);
export const PIECES: readonly Piece[] = [
  ...of(true).map((c) => ({ kind: 'pronged' as const, name: c.name, home: c.vertex })),
  ...of(false).map((c) => ({ kind: 'tall' as const, name: c.name, home: c.vertex })),
  ...FACES.map((f) => ({ kind: 'centre' as const, name: f, home: FACE_NORMAL[f] })),
].map((p, id) => ({ id, ...p }));
export const PRONGED_IDS = [0, 1, 2, 3] as const;
export const TALL0 = 4;
export const CENTRE0 = 8;
/** 3 on each gear, 6 on its tabs, 3 on each tall corner, a sun and 2 blocks on each centre. */
export const STICKER_COUNT = 4 * (3 + 6) + 4 * 3 + 6 * 3;
