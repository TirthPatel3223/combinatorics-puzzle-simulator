/**
 * MF8 Heaven's Eyes, Big Dipper and Cullinan Cube (src/sunfamily): the Sunminx's pieces dealt out to another core of twelve
 * faces. A face turns in tenths of a revolution and is blocked while a piece lies across its layer, exactly as on the
 * Sunminx.
 *
 * Tokens: every face by one tenth each way, `R+` and `R-` as the app writes them.
 *
 * Stickers follow mf8-sunminx.ts: every shape's middle (averaged over the turns that carry the shape to itself) put on the
 * plane of each of its faces, with that face's normal, both in the shape's own frame; the engine's `pose` of the piece's
 * place carries them. A place is one number in the engine (equal numbers are the same place and orientation), so the
 * frames of a place are worked out once. Hidden plastic never blocks and has no sticker.
 * The engine puts a piece at the average of where the charts of the faces that hold it would have it (they differ by up to
 * 1.5 degrees): the frames are those of that average.
 */
import { GROUP } from '../../../../src/megaminx/geometry';
import { type Vec3, add, dot, mat3Vec, scale } from '../../../../src/puzzle/vec';
import { FACES as SUN_FACES, signature } from '../../../../src/sunminx/geometry';
import { SHAPES, shapeSamples } from '../../../../src/sunminx/pieces';
import type { SunSpec } from '../../../../src/sunfamily/spec';
import { BIG_DIPPER } from '../../../../src/sunfamily/specs/big-dipper';
import { CULLINAN } from '../../../../src/sunfamily/specs/cullinan';
import { HEAVENS_EYES } from '../../../../src/sunfamily/specs/heavens-eyes';
import { type Model, type Move, SunState, createModel } from '../../../../src/sunfamily/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move } from '../helpers';

let centres: Vec3[][] | null = null;
/** Per shape and sticker: a point of the sticker in the shape's own frame. */
function centresOf(): Vec3[][] {
  return (centres ??= SHAPES.map((shape, s) => {
    const same = GROUP.filter((g) => signature(move(g, shape.seed)) === signature(shape.seed));
    const sum = same.reduce((a, g) => add(a, move(g, shapeSamples()[s].centre)), [0, 0, 0] as Vec3);
    const c = scale(sum, 1 / same.length);
    return shape.faces.map((f) => add(c, scale(SUN_FACES[f].n, 1 - dot(SUN_FACES[f].n, c))));
  }));
}

function sun(spec: SunSpec): EngineAdapter<SunState> {
  let made: { model: Model; moves: Map<string, Move>; inverse: Record<string, string>; shown: number[]; known: Map<number, { centre: Vec3; normal: Vec3 }[]> } | null = null;
  const get = () => {
    if (made) return made;
    const model = createModel(spec);
    const moves = new Map<string, Move>();
    const inverse: Record<string, string> = {};
    model.geometry.faces.forEach((face, f) => {
      moves.set(`${face.name}+`, { face: f, k: 1 });
      moves.set(`${face.name}-`, { face: f, k: -1 });
      inverse[`${face.name}+`] = `${face.name}-`;
      inverse[`${face.name}-`] = `${face.name}+`;
    });
    const shown = model.pieces.flatMap((p, id) => (p.colors.length ? [id] : []));
    return (made = { model, moves, inverse, shown, known: new Map() });
  };
  return {
    id: spec.id,
    title: spec.name,
    app: 'sunfamily',
    colours: spec.faces.map((f) => `${f.name} ${f.color}`),
    get tokens() {
      return [...get().moves.keys()];
    },
    get inverse() {
      return get().inverse;
    },
    get notes() {
      const { model, shown } = get();
      return [
        `${spec.name} (${spec.solid}): ${shown.length} pieces with stickers, ${model.stickerCount} stickers; ${model.pieces.length - shown.length} hidden pieces never block and are left out`,
        'tokens: tenth turns of the 12 faces, both ways; a face is blocked while a piece lies across its layer',
        'a piece is reported where the engine draws it: at the average of the places the charts of its faces give it',
      ];
    },
    solved: () => SunState.solved(get().model),
    apply(state, token) {
      const next = state.clone();
      return next.apply(get().moves.get(token)!) === null ? null : next;
    },
    stickers(state): StickerFrame[] {
      const { model, shown, known } = get();
      const out: StickerFrame[] = [];
      for (const id of shown) {
        const place = state.place(id);
        const piece = model.pieces[id];
        let frames = known.get(place);
        if (!frames) {
          const pose = model.pose(place);
          frames = SHAPES[piece.shape].faces.map((f, k) => ({ centre: add(mat3Vec(pose.m, centresOf()[piece.shape][k]), pose.t), normal: mat3Vec(pose.m, SUN_FACES[f].n) }));
          known.set(place, frames);
        }
        frames.forEach((fr, k) => out.push({ key: `${id}:${k}`, colour: piece.colors[k], centre: fr.centre, normal: fr.normal, part: SHAPES[piece.shape].kind }));
      }
      return out;
    },
  };
}

export const adapters: EngineAdapter<SunState>[] = [HEAVENS_EYES, BIG_DIPPER, CULLINAN].map(sun);
