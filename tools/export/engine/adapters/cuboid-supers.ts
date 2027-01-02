/**
 * The super cuboids that cuboids.ts leaves out: those with circles in their faces (WitEden, Calvin's) and the TomZ Super
 * 4×4×6 with its framed stickers. Same engine, same tokens, same legality (CuboidState.checkMove, which knows the
 * circles); only the stickers need more than a box face.
 *
 * Circles. A circle piece and the ring piece round it share a cubie, so the middles of their box faces coincide. The
 * engine says for every sticker whether it lies inside or outside the round cut (`circle.stickerDisc`): an inside
 * sticker is put half a unit nearer the axis of its face, an outside one half a unit further from it, in the piece's
 * own frame, and carried by the piece's orientation. The stickers on sides that only show when the puzzle is out of
 * shape (`inner`) are left out: the engine's own solved test does not read them.
 *
 * Framed stickers. A sticker with coloured strips along some sides is one colour per look (`U|F,R` = white with strips
 * towards F and R), and where its strips do not lie evenly round it, it carries a tangent: the sum of the strips'
 * directions, or for two opposite strips their line without a sign.
 *
 * A rectangular sticker carries the direction of its long side, as in cuboids.ts.
 */
import { CUBOID_CATALOG, type CuboidSpec } from '../../../../src/cuboids/catalog';
import { FACE_NORMAL, FACES, boxCenter, boxSize, rotateVec } from '../../../../src/cuboids/geometry';
import { buildCuboidModel } from '../../../../src/cuboids/model';
import { CuboidState, type TurnAmount } from '../../../../src/cuboids/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const AMOUNTS: ReadonlyArray<[string, TurnAmount]> = [['', 1], ["'", -1], ['2', 2]];
/** How far a sticker inside or outside a circle is moved towards or away from the axis, in the engine's doubled units. */
const SHIFT = 0.5;

function signFree(v: Vec3): Vec3 {
  const k = v.findIndex((x) => Math.abs(x) > 1e-9);
  return k >= 0 && v[k] < 0 ? [-v[0] + 0, -v[1] + 0, -v[2] + 0] : v;
}
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};

interface Extra {
  readonly colour: number;
  /** Added to the middle of the box face, in the piece's home frame. */
  readonly shift: Vec3 | null;
  /** From the strips, in the piece's home frame; `line`: without a sign. */
  readonly tangent: Vec3 | null;
  readonly line: boolean;
}

function superAdapter(spec: CuboidSpec): EngineAdapter<CuboidState> {
  let made: ReturnType<typeof build> | null = null;
  const get = () => (made ??= build(spec));
  return {
    id: `cuboid-${spec.id}`,
    title: `${spec.name} (cuboid catalog)`,
    app: 'cuboids',
    get colours() {
      return get().colours;
    },
    get tokens() {
      return get().tokens;
    },
    get inverse() {
      return get().inverse;
    },
    get notes() {
      return get().notes;
    },
    solved: () => CuboidState.solved(get().model),
    apply: (state, token) => get().apply(state, token),
    stickers: (state) => get().stickers(state),
  };
}

function build(spec: CuboidSpec) {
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

  const colours: string[] = [...FACES];
  const colourOf = (name: string): number => {
    let i = colours.indexOf(name);
    if (i < 0) i = colours.push(name) - 1;
    return i;
  };
  let [shifted, tangents] = [0, 0];
  const extras: Extra[][] = model.pieces.map((piece, p) => {
    const box = home.boxes[p];
    const c = boxCenter(box);
    const size = boxSize(box);
    return piece.stickers.map((st, k): Extra => {
      const n = FACE_NORMAL[st.face];
      // where the sticker lies from the axis of its face
      const at: Vec3 = [c[0] + (n[0] * size[0]) / 2, c[1] + (n[1] * size[1]) / 2, c[2] + (n[2] * size[2]) / 2];
      const along = at[0] * n[0] + at[1] * n[1] + at[2] * n[2];
      const radial: Vec3 = [at[0] - along * n[0], at[1] - along * n[1], at[2] - along * n[2]];
      const side = piece.circle?.stickerDisc[k];
      let shift: Vec3 | null = null;
      if (side && Math.hypot(...radial) > 1e-9) {
        const u = unit(radial);
        const s = side === 'in' ? -SHIFT : SHIFT;
        shift = [u[0] * s, u[1] * s, u[2] * s];
        shifted++;
      }
      const strips = st.strips ?? [];
      let tangent: Vec3 | null = null;
      let line = false;
      if (strips.length) {
        const sum = strips.reduce((a, t): Vec3 => [a[0] + FACE_NORMAL[t.side][0], a[1] + FACE_NORMAL[t.side][1], a[2] + FACE_NORMAL[t.side][2]], [0, 0, 0] as Vec3);
        if (Math.hypot(...sum) > 1e-9) tangent = unit(sum);
        else if (strips.length === 2) [tangent, line] = [FACE_NORMAL[strips[0].side], true];
        if (tangent) tangents++;
      }
      // the strips' own colours, by where they lie from the sticker: turned with it, they name the same look
      const look = strips.length ? `${st.color}|${strips.map((t) => t.color).sort().join(',')}` : st.color;
      return { colour: colourOf(look), shift, tangent, line };
    });
  });

  const notes = [
    `rule ${spec.rule}, family ${spec.family}${spec.circles ? `, circles (${spec.circles.style}) on ${Object.keys(spec.circles.faces).join(' ')}` : ''}${spec.framed ? ', framed stickers' : ''}`,
    ...(shifted ? [`${shifted} stickers lie inside or outside a round cut and are moved ${SHIFT} towards or away from the axis of their face, so that a circle piece and its ring piece do not share a point`] : []),
    ...(tangents ? [`${tangents} stickers carry a tangent from their strips`] : []),
    ...(model.pieces.some((p) => p.inner?.length) ? ['the stickers on sides that only show out of shape are not exported (the solved test does not read them)'] : []),
    'no fixed core: whole-puzzle orientation is part of the state',
  ];

  return {
    model,
    colours,
    tokens,
    inverse,
    notes,
    apply(state: CuboidState, token: string): CuboidState | null {
      const { slice, amount } = byToken.get(token)!;
      if (!state.checkMove(slice, amount).ok) return null;
      return state.clone().apply({ token: slice, amount }, false);
    },
    stickers(state: CuboidState): StickerFrame[] {
      const out: StickerFrame[] = [];
      model.pieces.forEach((piece, p) => {
        const box = state.boxes[p];
        const c = boxCenter(box);
        const size = boxSize(box);
        const ori = state.ori[p];
        piece.stickers.forEach((st, k) => {
          const x = extras[p][k];
          const n = rotateVec(ori, FACE_NORMAL[st.face]);
          let centre: Vec3 = [c[0] + (n[0] * size[0]) / 2, c[1] + (n[1] * size[1]) / 2, c[2] + (n[2] * size[2]) / 2];
          if (x.shift) {
            const s = rotateVec(ori, x.shift);
            centre = [centre[0] + s[0], centre[1] + s[1], centre[2] + s[2]];
          }
          let tangent: Vec3 | undefined;
          if (x.tangent) {
            const t = rotateVec(ori, x.tangent);
            tangent = x.line ? signFree(t) : t;
          } else {
            const axis = n.findIndex((v) => Math.abs(v) > 0.5);
            const others = [0, 1, 2].filter((i) => i !== axis);
            if (size[others[0]] !== size[others[1]]) {
              const long = size[others[0]] > size[others[1]] ? others[0] : others[1];
              tangent = [long === 0 ? 1 : 0, long === 1 ? 1 : 0, long === 2 ? 1 : 0];
            }
          }
          out.push({ key: `${p}:${k}`, colour: x.colour, centre, normal: n, ...(tangent ? { tangent } : {}) });
        });
      });
      return out;
    },
  };
}

export const adapters: EngineAdapter<CuboidState>[] = CUBOID_CATALOG.filter((s) => s.circles || s.framed).map(superAdapter);
