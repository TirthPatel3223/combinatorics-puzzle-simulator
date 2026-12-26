/** Mixing of a Hexagram Octahedron position, shared by its test and tools/octahedra/hexagram-mixing.gen.ts. */
import { pieceKinds } from '../../src/octahedra/mixing';
import type { OctaState } from '../../src/octahedra/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';

export interface HexagramMixing {
  /** Per kind of piece: share still in its place, under the turn of the whole puzzle that leaves the most. */
  readonly home: Record<string, number>;
  /** Per kind: share of its stickers that lie on the face of their own colour, under the same best turn. */
  readonly colour: Record<string, number>;
}

export function hexagramMixing(state: OctaState): HexagramMixing {
  const { model } = state;
  const kinds = pieceKinds(model);
  const home: Record<string, number> = {};
  const colour: Record<string, number> = {};
  for (const kind of new Set(kinds)) {
    const ids = kinds.flatMap((k, i) => (k === kind ? [i] : []));
    let bestHome = 0;
    let bestColour = 0;
    for (const whole of model.group) {
      let h = 0;
      let c = 0;
      let n = 0;
      for (const i of ids) {
        const piece = model.pieces[i];
        const at = mat3Vec(state.matrix(i), piece.centroid);
        if (dot(at, mat3Vec(whole, piece.centroid)) > dot(piece.centroid, piece.centroid) - 1e-6) h++;
        for (const s of piece.stickers) {
          n++;
          // The face this sticker would belong on, were the whole puzzle turned by `whole`.
          if (dot(mat3Vec(state.matrix(i), s.normal), mat3Vec(whole, model.faces[s.face].n)) > 1 - 1e-6) c++;
        }
      }
      bestHome = Math.max(bestHome, h / ids.length);
      bestColour = Math.max(bestColour, c / n);
    }
    home[kind] = bestHome;
    colour[kind] = bestColour;
  }
  return { home, colour };
}
