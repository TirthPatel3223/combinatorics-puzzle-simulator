/**
 * The DaYan Tangram Cube and Tangram Cube Extreme (src/puzzle, the app's first engine). Two corner layers turn about one
 * body diagonal (by 120 degrees on the Tangram Cube, 60 on the Extreme), three edges flip by 180. One rotation per piece,
 * out of the group the five turns generate; a turn is refused while a piece lies across its cut.
 *
 * Tokens: U U' D D' (one step of a corner layer each way) and F R L (the flips, each its own undoing).
 *
 * Stickers: every face of a piece that lies on the surface of the solved cube: the middle of that polygon and the face's
 * normal, in the colour of the cube face, carried by the piece's rotation. The pieces the turns never reach stay where they
 * are, so the puzzle is held one way.
 */
import { CUT_S } from '../../../../src/config';
import { type PuzzleModel, createModel } from '../../../../src/puzzle/model';
import { type Move, formatMove, invertMove } from '../../../../src/puzzle/moves';
import { FACE_IDS, cubeFaceOf } from '../../../../src/puzzle/pieces';
import { PuzzleState } from '../../../../src/puzzle/state';
import type { VariantId } from '../../../../src/puzzle/variants';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

interface Home {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
}

function tangram(id: string, title: string, variant: VariantId): EngineAdapter<PuzzleState> {
  let made: { model: PuzzleModel; homes: Home[]; moves: Map<string, Move>; inverse: Record<string, string> } | null = null;
  const get = () => {
    if (made) return made;
    const model = createModel(variant, CUT_S);
    const homes: Home[] = [];
    model.pieces.forEach((p, piece) => {
      p.poly.faces.forEach((f, k) => {
        if (!p.outerPlanes.has(f.planeIndex)) return;
        const face = cubeFaceOf(f.plane);
        if (face === null) return;
        homes.push({ piece, key: `${piece}:${k}`, colour: FACE_IDS.indexOf(face), centre: polygonCentroid(f.verts.map((v) => p.poly.vertices[v])), normal: f.plane.n });
      });
    });
    const moves = new Map<string, Move>();
    const inverse: Record<string, string> = {};
    for (const axis of ['U', 'D'] as const)
      for (const amount of [1, -1]) {
        const m: Move = { axis, amount };
        moves.set(formatMove(m), m);
        inverse[formatMove(m)] = formatMove(invertMove(m));
      }
    for (const axis of ['F', 'R', 'L'] as const) {
      moves.set(axis, { axis, amount: 1 });
      inverse[axis] = axis;
    }
    return (made = { model, homes, moves, inverse });
  };
  return {
    id,
    title,
    app: 'tangram',
    colours: FACE_IDS.map((f) => `${f}`),
    get tokens() {
      return [...get().moves.keys()];
    },
    get inverse() {
      return get().inverse;
    },
    get notes() {
      const { model, homes } = get();
      return [
        `${model.variant.name}: ${model.pieces.length} pieces, ${homes.length} stickers, a corner layer steps by ${360 / model.variant.cornerOrder} degrees`,
        'tokens: U U\' D D\' and the flips F R L; a turn is refused while a piece lies across its cut (isLegal)',
        'the engine\'s solved test wants every piece exactly home: the puzzle is held one way',
      ];
    },
    solved: () => PuzzleState.solved(get().model),
    apply(state, token) {
      const m = get().moves.get(token)!;
      if (!state.isLegal(m)) return null;
      const next = state.clone();
      next.apply(m);
      return next;
    },
    stickers(state): StickerFrame[] {
      return get().homes.map((h) => {
        const m = state.pieceMatrix(h.piece);
        return { key: h.key, colour: h.colour, centre: mat3Vec(m, h.centre), normal: mat3Vec(m, h.normal) };
      });
    },
  };
}

export const adapters: EngineAdapter<PuzzleState>[] = [tangram('tangram-cube', 'DaYan Tangram Cube', 'original'), tangram('tangram-cube-extreme', 'DaYan Tangram Cube Extreme', 'extreme')];
