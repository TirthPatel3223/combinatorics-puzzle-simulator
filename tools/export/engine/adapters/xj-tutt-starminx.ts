/**
 * The XJ Tutt Starminx (src/tuttstarminx): a truncated icosahedron whose twenty hexagons each turn the part beyond a
 * plane cut. A part is stuck while a piece lies across its cut. After a third of a turn every cut is in line again; at
 * 44.5 and 75.5 degrees three of the overlapping parts are, which jumbles.
 *
 * Tokens, per part (A1 to D5), as the app writes them:
 *   `A1` / `A1'`   a third of a turn clockwise / anticlockwise.
 *   `A1+` / `A1-`  to the next stop clockwise / anticlockwise (`stops(part, dir)[0]`); the angle depends on the state.
 *                  Where the next stop is the third itself the token is not legal, since `A1` names it.
 *
 * Stickers: the outer faces of every coloured piece: the middle of the polygon and its normal, carried by the piece's
 * rotation. The engine tells all 32 faces apart (its solved test takes any of the 60 ways of holding the puzzle), so each
 * face has its own colour here, whatever the plastic shows. A piece with one sticker whose middle lies on the line of its
 * normal also carries a tangent, folded by the turns about that line that keep the piece's shape.
 */
import { type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../../../src/puzzle/vec';
import { GROUP, HEX_MAP, TURNS } from '../../../../src/tuttstarminx/geometry';
import { COLOURED, PIECES, SHAPES } from '../../../../src/tuttstarminx/pieces';
import { StarminxState, type Turn } from '../../../../src/tuttstarminx/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const THIRD = (2 * Math.PI) / 3;
const isThird = (angle: number): boolean => Math.abs(Math.abs(angle) - THIRD) < 1e-6;

type Pick = (s: StarminxState) => Turn | null;
const MOVES = new Map<string, Pick>();
const INVERSE: Record<string, string> = {};
TURNS.forEach((name, part) => {
  const third = (dir: 1 | -1): Pick => (s) => (s.canTurn(part) ? { part, angle: -dir * THIRD } : null);
  const next = (dir: 1 | -1): Pick => (s) => {
    const stop = s.stops(part, dir)[0];
    return stop && !isThird(stop.angle) ? { part, angle: stop.angle } : null;
  };
  MOVES.set(name, third(1));
  MOVES.set(`${name}'`, third(-1));
  MOVES.set(`${name}+`, next(1));
  MOVES.set(`${name}-`, next(-1));
  INVERSE[name] = `${name}'`;
  INVERSE[`${name}'`] = name;
  INVERSE[`${name}+`] = `${name}-`;
  INVERSE[`${name}-`] = `${name}+`;
});

interface Home {
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly ref?: Vec3;
  readonly fold: number;
}
let homes: Home[][] | null = null;
/** Per shape: its stickers in the shape's own frame. */
function homesOf(): Home[][] {
  return (homes ??= SHAPES.map((shape, s) => {
    // the caps of the shape's own piece: the first piece of that shape stands in the shape's frame turned by its home
    const own = PIECES.find((p) => p.shape === s)!;
    const first = GROUP.indexOf(own.home);
    const caps = new Set(own.caps);
    return shape.stickers.map((st): Home => {
      const centre = polygonCentroid(st.polygon);
      if (shape.stickers.length > 1 || length(cross(centre, st.normal)) > 1e-6) return { centre, normal: st.normal, fold: 0 };
      // turns about the sticker's line that carry the piece's caps to themselves, counted where the piece stands
      const at = mat3Vec(GROUP[first], st.normal);
      const fold = GROUP.filter((g, i) => length(sub(mat3Vec(g, at), at)) < 1e-6 && HEX_MAP[i].filter((h, from) => caps.has(from) && caps.has(h)).length === caps.size).length;
      return { centre, normal: st.normal, ref: normalize(sub(st.polygon[0], centre)), fold };
    });
  }));
}
const planeOf = (n: Vec3): [Vec3, Vec3] => {
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  return [u, cross(n, u)];
};

export const adapter: EngineAdapter<StarminxState> = {
  id: 'xj-tutt-starminx',
  title: 'XJ Tutt Starminx',
  app: 'tuttstarminx',
  colours: Array.from({ length: 32 }, (_, f) => (f < 12 ? `pentagon ${f + 1}` : `hexagon ${TURNS[f - 12]}`)),
  tokens: [...MOVES.keys()],
  inverse: INVERSE,
  get notes() {
    const tangents = COLOURED.filter((i) => homesOf()[PIECES[i].shape].some((h) => h.fold)).length;
    return [
      `${COLOURED.length} pieces with stickers of ${PIECES.length}; the others are inside and never show`,
      'tokens: a third of a turn of every part each way, and + / - to the next stop clockwise / anticlockwise (the angle depends on the state); a part is stuck while a piece lies across its cut',
      `every face has its own colour, as the engine tells all 32 apart; ${tangents} pieces whose sticker's middle lies on its normal's line also carry a tangent, folded by their symmetry`,
      'no fixed core is assumed: the engine calls the puzzle solved whichever of the 60 ways it is held',
    ];
  },
  solved: () => StarminxState.solved(),
  apply(state, token) {
    const turn = MOVES.get(token)?.(state);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn);
    return next;
  },
  stickers(state): StickerFrame[] {
    const out: StickerFrame[] = [];
    for (const i of COLOURED) {
      const piece = PIECES[i];
      const m = state.matrix(i);
      homesOf()[piece.shape].forEach((h, k) => {
        const normal = mat3Vec(m, h.normal);
        let tangent: Vec3 | undefined;
        if (h.ref) {
          const [u, w] = planeOf(normal);
          const t = mat3Vec(m, h.ref);
          const phi = h.fold * Math.atan2(dot(t, w), dot(t, u));
          tangent = add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi)));
        }
        out.push({ key: `${i}:${k}`, colour: piece.faces[k], centre: mat3Vec(m, h.centre), normal, ...(tangent ? { tangent } : {}), part: piece.kind });
      });
    }
    return out;
  },
};
