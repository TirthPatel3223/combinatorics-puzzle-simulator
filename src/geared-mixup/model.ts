import { CUBE_GROUP } from '../gear3/geometry';
import { dot, mat3Vec } from '../puzzle/vec';
import { CORNER_SLOTS, type Face, RADIAL_SLOTS } from './geometry';

export { CUBE_GROUP };

export type PieceKind = 'corner' | 'centre' | 'edge';

export interface GearedMixupPiece {
  readonly id: number;
  readonly kind: PieceKind;
  readonly name: string;
  /** Home slot: `0..7` in CORNER_SLOTS for corners, `0..17` in RADIAL_SLOTS for centres & edges. */
  readonly home: number;
  /** For corners: CUBE_GROUP index mapping UFR (+1,+1,+1) to this corner's home slot. */
  readonly homeOri: number;
  /**
   * Sticker colors in prototype order:
   *  - corner: `[U_chevron, F_chevron, R_chevron, U_pin, F_pin, R_pin]` (6 stickers)
   *  - centre: `[face]` (1 '+' sticker)
   *  - edge:   `[+y roof, -y roof]` (2 'T' stickers)
   */
  readonly colors: readonly Face[];
}

function cornerSlotOfOri(ori: number): number {
  const v = mat3Vec(CUBE_GROUP.elements[ori], [1, 1, 1]);
  return CORNER_SLOTS.findIndex((c) => dot(c.dir, v) > 2.5);
}

export const CORNER_SLOT_OF_ORI: readonly number[] = CUBE_GROUP.elements.map((_, i) => cornerSlotOfOri(i));

export const PIECES: readonly GearedMixupPiece[] = (() => {
  const out: GearedMixupPiece[] = [];
  // 8 solid geared corners (each carries 3 outer V-chevron stickers + 3 inner teardrop pin stickers = 6)
  for (let i = 0; i < CORNER_SLOTS.length; i++) {
    const slot = CORNER_SLOTS[i];
    const homeOri = CORNER_SLOT_OF_ORI.indexOf(i);
    const m = CUBE_GROUP.elements[homeOri];
    const protoNormals: readonly [number, number, number][] = [
      [0, 1, 0], // U
      [0, 0, 1], // F
      [1, 0, 0], // R
    ];
    const faceColors: Face[] = protoNormals.map((n) => {
      const w = mat3Vec(m, n);
      if (w[1] > 0.5) return 'U';
      if (w[1] < -0.5) return 'D';
      if (w[2] > 0.5) return 'F';
      if (w[2] < -0.5) return 'B';
      return w[0] > 0.5 ? 'R' : 'L';
    });
    const colors: Face[] = [...faceColors, ...faceColors];
    out.push({ id: out.length, kind: 'corner', name: slot.name, home: i, homeOri, colors });
  }
  // 18 geared radial pieces (6 '+' centres + 12 'T' edges)
  for (let i = 0; i < RADIAL_SLOTS.length; i++) {
    const slot = RADIAL_SLOTS[i];
    let colors: readonly Face[] = slot.faces;
    if (slot.kind === 'edge') {
      const yAxis: [number, number, number] = [slot.frame[1], slot.frame[4], slot.frame[7]];
      const f0 = slot.faces[0];
      const f1 = slot.faces[1];
      const n0 =
        f0 === 'U' ? [0, 1, 0] : f0 === 'D' ? [0, -1, 0] : f0 === 'F' ? [0, 0, 1] : f0 === 'B' ? [0, 0, -1] : f0 === 'R' ? [1, 0, 0] : [-1, 0, 0];
      colors = dot(yAxis, n0 as [number, number, number]) > 0 ? [f0, f1] : [f1, f0];
    }
    out.push({ id: out.length, kind: slot.kind, name: slot.name, home: i, homeOri: 0, colors });
  }
  return out;
})();
