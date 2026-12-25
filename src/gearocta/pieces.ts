import type { Vec3 } from '../puzzle/vec';
import { dot } from '../puzzle/vec';
import { CORNERS, CORNER_AXIS, CORNER_SLOTS, type CornerId, EDGE_SLOTS, FACE_SLOTS } from './geometry';

export interface FaceColor {
  readonly id: string;
  readonly name: string;
  readonly color: number;
}
/**
 * Storer's black puzzle (and Jaap's, which agrees face by face): around the corner R, clockwise from outside,
 * red, green, white, yellow; opposite them blue, orange, grey, pink.
 */
export const FACE_COLORS: Readonly<Record<string, FaceColor>> = {
  UFR: { id: 'UFR', name: 'Red', color: 0xe8141c },
  URB: { id: 'URB', name: 'Green', color: 0x16a34a },
  DBR: { id: 'DBR', name: 'White', color: 0xf4f4f2 },
  DRF: { id: 'DRF', name: 'Yellow', color: 0xffe11a },
  DLB: { id: 'DLB', name: 'Blue', color: 0x1878e0 },
  DFL: { id: 'DFL', name: 'Orange', color: 0xf47a10 },
  ULF: { id: 'ULF', name: 'Grey', color: 0x9da2a8 },
  UBL: { id: 'UBL', name: 'Pink', color: 0xf0468f },
};
export const FACES = FACE_SLOTS.map((s) => ({ ...FACE_COLORS[s.id], dir: s.dir }));
export const faceAt = (d: Vec3): number => FACES.reduce((b, f, i) => (dot(f.dir, d) > dot(FACES[b].dir, d) ? i : b), 0);

export type PieceKind = 'corner' | 'edge' | 'face';
export interface Piece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly home: number;
  readonly name: string;
}
/** 6 corner gears, 12 edge gears, 8 face pieces. */
export const PIECES: readonly Piece[] = [
  ...CORNER_SLOTS.map((s, home) => ({ kind: 'corner' as const, home, name: s.id })),
  ...EDGE_SLOTS.map((s, home) => ({ kind: 'edge' as const, home, name: s.id })),
  ...FACE_SLOTS.map((s, home) => ({ kind: 'face' as const, home, name: s.id })),
].map((p, id) => ({ id, ...p }));
export const EDGE0 = 6;
export const FACE0 = 18;
export const STICKER_COUNT = 6 * 4 + 12 * 2 + 8;

/** The corner whose layer a spot on the puzzle belongs to. */
export function nearestCorner(at: Vec3): CornerId {
  return CORNERS.reduce((b, c) => (dot(CORNER_AXIS[c], at) > dot(CORNER_AXIS[b], at) ? c : b));
}
