import type { ColorId } from './config';
import { FACE_COLOR, type FaceId, type GridPos } from './geometry';

/**
 * Piece inventory of the CrazyBad 4×4×5 Cuboid (Center-Shifted):
 *
 *   - 56 pieces in the 4×4×4 core (grid coordinates ix, iy, iz ∈ {-3, -1, +1, +3}, skipping the
 *     8 hidden internal 2×2×2 cells where |ix|=|iy|=|iz|=1):
 *       * Bottom core layer (iy = -3): 4 corners (3 stickers), 8 edges (2 stickers), 4 centres (1 sticker)
 *       * Lower-mid core ring (iy = -1): 4 edges (2 stickers), 8 centres (1 sticker)
 *       * Upper-mid core ring (iy = +1): 4 edges (2 stickers), 8 centres (1 sticker)
 *       * Top core layer (iy = +3, cap-host layer):
 *           4 corners (2 side stickers; +Y face is covered by the cap layer),
 *           8 edges (1 side sticker; +Y face is covered by the cap layer),
 *           4 hidden core centres (0 stickers; +Y face carries the 4 cap centres and keeps the core solid).
 *
 *   - 16 pieces in the extended 5th cap layer (iy = +5, ix, iz ∈ {-3, -1, +1, +3}):
 *       * 4 cap corners (3 stickers: +Y Orange + 2 side colours)
 *       * 8 cap edges (2 stickers: +Y Orange + 1 side colour)
 *       * 4 cap centres (1 sticker: +Y Orange)
 *
 * Total: 72 pieces, 112 exterior stickers (16 on U, 16 on D, 20 on each of R, L, F, B).
 */

export type PieceKind =
  | 'core-corner'
  | 'core-edge'
  | 'core-centre'
  | 'core-hidden-centre'
  | 'cap-corner'
  | 'cap-edge'
  | 'cap-centre';

export interface PieceSticker {
  /** Face of the piece in its solved home orientation. */
  readonly face: FaceId;
  readonly color: ColorId;
}

export interface PieceDef {
  readonly id: number;
  readonly kind: PieceKind;
  readonly isCap: boolean;
  /** True for the 16 core pieces whose +Y face holds a cap-track slot (iy === +3 in solved state). */
  readonly isCapHost: boolean;
  /** Exact solved position in doubled-cubie integer coords ({-3,-1,+1,+3} or iy=+5). */
  readonly homePos: GridPos;
  /** Stickers in the piece's own local (solved) frame. */
  readonly stickers: readonly PieceSticker[];
  /** Human-readable identifier (e.g. "cap-UFR", "core-DFR"). */
  readonly name: string;
}

const CORE_COORDS = [-3, -1, 1, 3] as const;

function coordTag(ix: number, iy: number, iz: number): string {
  const x = ix === 3 ? 'R' : ix === -3 ? 'L' : ix === 1 ? 'r' : 'l';
  const y = iy === 5 ? 'Uc' : iy === 3 ? 'U' : iy === -3 ? 'D' : iy === 1 ? 'u' : 'd';
  const z = iz === 3 ? 'F' : iz === -3 ? 'B' : iz === 1 ? 'f' : 'b';
  return `${y}${z}${x}`;
}

function buildPieces(): readonly PieceDef[] {
  const pieces: PieceDef[] = [];

  // 1. The 56 pieces of the 4×4×4 core.
  for (const iy of CORE_COORDS) {
    for (const iz of CORE_COORDS) {
      for (const ix of CORE_COORDS) {
        const extX = Math.abs(ix) === 3;
        const extY = Math.abs(iy) === 3;
        const extZ = Math.abs(iz) === 3;
        const extCount = (extX ? 1 : 0) + (extY ? 1 : 0) + (extZ ? 1 : 0);
        if (extCount === 0) continue; // hidden 2×2×2 core cavity

        const stickers: PieceSticker[] = [];
        if (ix === 3) stickers.push({ face: 'R', color: FACE_COLOR.R });
        if (ix === -3) stickers.push({ face: 'L', color: FACE_COLOR.L });
        // The +Y face of the core (iy === +3) is permanently covered by the 16 cap pieces -> no sticker!
        if (iy === -3) stickers.push({ face: 'D', color: FACE_COLOR.D });
        if (iz === 3) stickers.push({ face: 'F', color: FACE_COLOR.F });
        if (iz === -3) stickers.push({ face: 'B', color: FACE_COLOR.B });

        const isCapHost = iy === 3;
        const kind: PieceKind =
          extCount === 3
            ? 'core-corner'
            : extCount === 2
              ? 'core-edge'
              : isCapHost
                ? 'core-hidden-centre'
                : 'core-centre';

        pieces.push({
          id: pieces.length,
          kind,
          isCap: false,
          isCapHost,
          homePos: [ix, iy, iz],
          stickers,
          name: `core-${coordTag(ix, iy, iz)}`,
        });
      }
    }
  }

  // 2. The 16 cap pieces of the extended 5th layer (iy = +5).
  for (const iz of CORE_COORDS) {
    for (const ix of CORE_COORDS) {
      const extX = Math.abs(ix) === 3;
      const extZ = Math.abs(iz) === 3;
      const sideCount = (extX ? 1 : 0) + (extZ ? 1 : 0);
      const stickers: PieceSticker[] = [{ face: 'U', color: FACE_COLOR.U }];
      if (ix === 3) stickers.push({ face: 'R', color: FACE_COLOR.R });
      if (ix === -3) stickers.push({ face: 'L', color: FACE_COLOR.L });
      if (iz === 3) stickers.push({ face: 'F', color: FACE_COLOR.F });
      if (iz === -3) stickers.push({ face: 'B', color: FACE_COLOR.B });

      const kind: PieceKind = sideCount === 2 ? 'cap-corner' : sideCount === 1 ? 'cap-edge' : 'cap-centre';
      pieces.push({
        id: pieces.length,
        kind,
        isCap: true,
        isCapHost: false,
        homePos: [ix, 5, iz],
        stickers,
        name: `cap-${coordTag(ix, 5, iz)}`,
      });
    }
  }

  return pieces;
}

export const PIECES: readonly PieceDef[] = buildPieces();
export const CORE_PIECE_COUNT = 56;
export const CAP_PIECE_COUNT = 16;
export const PIECE_COUNT = PIECES.length; // 72
export const STICKER_COUNT = PIECES.reduce((acc, p) => acc + p.stickers.length, 0); // 112
