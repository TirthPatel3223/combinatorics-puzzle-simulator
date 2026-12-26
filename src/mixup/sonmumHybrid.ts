import { type MixupSpec } from './catalog';
import { SON_B, SON_K, STICKER_INSET_MM } from './config';
import { type PieceDef } from './pieces';
import { faceFor, makePiece, son4CellPlanes } from './sonmum4';
import { buildSonMumV1Pieces } from './sonmumV1';

/**
 * MF8 Son-Mum Hybrid 4x4+3x3: a 4x4 son in every centre of a 3x3 mum, in [-1, 1]^3 cube units.
 *
 *   8 corners, 12 edge bars      the shell of the 3x3 V1 (`sonmumV1.ts`), layer planes at +-b
 *   6 x 16 son cells             the centres of the 4x4 V1 (`sonmum4.ts`), seams at 0 and +-a, b = 2a
 *
 * Only the layers of the 3x3 can turn. Every edge bar lies across the middle of at least one slab, and the
 * two outer layers of an axis have room for ten bars, not twelve: two or more always lie across the plane
 * through the centre of the cube, so it can never turn. The proof is in docs/mf8-son-mum-hybrid.md.
 */
export function buildSonMumHybridPieces(spec: MixupSpec, gapUnit = 0.12 / 33.0): readonly PieceDef[] {
  const b = spec.tCut;
  if (Math.abs(b - SON_B) > 1e-9) throw new Error('Son-Mum Hybrid spec must use tCut = SON_B');
  const pieces: PieceDef[] = buildSonMumV1Pieces(spec, gapUnit).filter((p) => p.kind !== 'son');
  for (const axis of [0, 1, 2] as const) {
    for (const sign of [-1, 1] as const) {
      const face = faceFor(axis, sign);
      for (const u of [0, 1, 2, 3] as const) {
        for (const v of [0, 1, 2, 3] as const) {
          pieces.push(makePiece(pieces.length, 'son', `Son-${face}-${u}${v}`, son4CellPlanes(axis, sign, u, v, b, SON_K), gapUnit, [face]));
        }
      }
    }
  }
  return pieces.map((p) => ({ ...p, stickerInsetMm: STICKER_INSET_MM }));
}
