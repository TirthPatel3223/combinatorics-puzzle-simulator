/**
 * Every cuboid of the catalog (src/cuboids/catalog.ts), one adapter each: slice turns of a quarter each way and a
 * half turn, legality from CuboidState.checkMove (the engine's bandaging rules), never re-implemented here.
 *
 * Frames: a sticker sits on its piece's current box face. A rectangular sticker turned 90° about its normal keeps its
 * centre but is physically different, so it carries the direction of its long side as a tangent (sign-free); square
 * stickers carry none (a plain square turned in place looks the same).
 *
 * Left out: the cuboids with circles, whose stickers are not rectangles, and the TomZ Super 4×4×6, whose centres show which way
 * they point.
 */
import { CUBOID_CATALOG, type CuboidSpec } from '../../../../src/cuboids/catalog';
import { AXIS_INDEX, FACE_AXIS, FACE_NORMAL, FACES, boxCenter, boxSize, rotateVec } from '../../../../src/cuboids/geometry';
import { buildCuboidModel } from '../../../../src/cuboids/model';
import { CuboidState, type TurnAmount } from '../../../../src/cuboids/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const AMOUNTS: ReadonlyArray<[string, TurnAmount]> = [['', 1], ["'", -1], ['2', 2]];

function signFree(v: Vec3): Vec3 {
  const k = v.findIndex((x) => Math.abs(x) > 1e-9);
  return v[k] < 0 ? [-v[0] + 0, -v[1] + 0, -v[2] + 0] : v;
}

function cuboidAdapter(spec: CuboidSpec): EngineAdapter<CuboidState> {
  const model = buildCuboidModel(spec);
  const home = CuboidState.solved(model);
  const byToken = new Map<string, { slice: string; amount: TurnAmount }>();
  for (const slice of home.catalog.primary) {
    for (const [suffix, amount] of AMOUNTS) byToken.set(slice.token + suffix, { slice: slice.token, amount });
  }
  const tokens = [...byToken.keys()];
  const inverse: Record<string, string> = {};
  for (const t of tokens) {
    const { slice, amount } = byToken.get(t)!;
    inverse[t] = amount === 2 ? t : amount === 1 ? `${slice}'` : slice;
  }
  return {
    id: `cuboid-${spec.id}`,
    title: `${spec.name} (cuboid catalog)`,
    app: 'cuboids',
    colours: [...FACES],
    tokens,
    inverse,
    solved: () => CuboidState.solved(model),
    apply(state, token) {
      const { slice, amount } = byToken.get(token)!;
      if (!state.checkMove(slice, amount).ok) return null;
      return state.clone().apply({ token: slice, amount }, false);
    },
    stickers(state): StickerFrame[] {
      const out: StickerFrame[] = [];
      model.pieces.forEach((piece, p) => {
        const box = state.boxes[p];
        const c = boxCenter(box);
        const size = boxSize(box);
        piece.stickers.forEach((st, k) => {
          const n = rotateVec(state.ori[p], FACE_NORMAL[st.face]);
          const centre: Vec3 = [c[0] + (n[0] * size[0]) / 2, c[1] + (n[1] * size[1]) / 2, c[2] + (n[2] * size[2]) / 2];
          // the sticker's two in-plane extents
          const axis = n.findIndex((x) => Math.abs(x) > 0.5);
          const others = [0, 1, 2].filter((i) => i !== axis);
          let tangent: Vec3 | undefined;
          if (size[others[0]] !== size[others[1]]) {
            const long = size[others[0]] > size[others[1]] ? others[0] : others[1];
            tangent = signFree([long === 0 ? 1 : 0, long === 1 ? 1 : 0, long === 2 ? 1 : 0]);
          }
          out.push({ key: `${p}:${k}`, colour: FACES.indexOf(st.color), centre, normal: n, ...(tangent ? { tangent } : {}) });
        });
      });
      return out;
    },
    notes: [`rule ${spec.rule}, family ${spec.family}`, 'no fixed core: whole-puzzle orientation is part of the state'],
  };
}

void AXIS_INDEX;
void FACE_AXIS;
export const adapters: EngineAdapter<CuboidState>[] = CUBOID_CATALOG.filter((s) => !s.circles && !s.framed).map(cuboidAdapter);
