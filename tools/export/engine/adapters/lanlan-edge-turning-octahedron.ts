/**
 * The LanLan Edge-Turning Octahedron (src/eto): twelve edges that turn by half turns and jumble. Pieces are found as convex
 * cells with one interned rotation each; a turn is refused when pieces would run into each other on the way.
 *
 * Tokens, per edge, as the app makes them:
 *   `UF`          the half turn (`halfTurn`: whichever way round is free; both ways end the same).
 *   `UF+` / `UF-` to the next stop short of half a turn, clockwise / anticlockwise (`stops(...)[0]`): the angle depends on
 *                 the state. Where the first stop is the half turn itself the token is not legal, since `UF` names it.
 *
 * Stickers: the engine's polygons on the pieces that show (`model.surface` of them): the middle of the polygon and its
 * normal. The twelve edge pieces screwed to the core and the core itself carry none.
 * Tangent: a piece with one sticker gets a direction in its plane, folded by the piece's own symmetry about the line from
 * the middle of the puzzle through the sticker (tetra-family.ts), so that it shows when it rests turned in place.
 */
import { FACES } from '../../../../src/eto/config';
import { etoModel } from '../../../../src/eto/pieces';
import { EtoState, type EtoTurn } from '../../../../src/eto/state';
import { type Vec3, mat3Vec, normalize } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';
import { foldOf, momentDirection } from './tetra-family';

interface Home {
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly fold: number;
}
const HALF = Math.PI;

let made: { homes: Home[][]; known: Map<number, StickerFrame[]>[]; moves: Map<string, (s: EtoState) => EtoTurn | null>; tokens: string[]; inverse: Record<string, string>; notes: string[] } | null = null;
function get() {
  if (made) return made;
  const model = etoModel();
  const moves = new Map<string, (s: EtoState) => EtoTurn | null>();
  const tokens: string[] = [];
  const inverse: Record<string, string> = {};
  const token = (name: string, back: string, move: (s: EtoState) => EtoTurn | null) => {
    moves.set(name, move);
    tokens.push(name);
    inverse[name] = back;
  };
  const partial = (g: number, dir: 1 | -1) => (s: EtoState) => {
    const stop = s.stops(g, dir)[0];
    return stop && stop.angle < HALF - 1e-5 ? stop.turn : null;
  };
  for (const g of model.grips) {
    token(g.id, g.id, (s) => s.halfTurn(g.index, 1));
    token(`${g.id}+`, `${g.id}-`, partial(g.index, 1));
    token(`${g.id}-`, `${g.id}+`, partial(g.index, -1));
  }
  let tangents = 0;
  const homes: Home[][] = [];
  for (let i = 0; i < model.surface; i++) {
    const piece = model.pieces[i];
    homes.push(piece.stickers.map((s, k): Home => {
      const centre = polygonCentroid(s.verts);
      const fold = piece.stickers.length === 1 ? foldOf(piece.atom.vertices, normalize(centre), 1e-6 * model.k) : 0;
      if (fold) tangents++;
      return { key: `${i}:${k}`, colour: s.face, centre, normal: s.normal, fold };
    }));
  }
  const notes = [
    `${model.surface} pieces with stickers, ${homes.reduce((n, h) => n + h.length, 0)} stickers; the 12 edge pieces on the core and the core carry none`,
    'tokens: the half turn of every edge, and + / - to the next stop short of it (the angle depends on the state); legality from the engine (collisions on the way)',
    `${tangents} pieces with a single sticker carry a tangent, folded by the piece's symmetry`,
    'no fixed core is assumed: stickers are reported as the engine stores them',
  ];
  return (made = { homes, known: homes.map(() => new Map()), moves, tokens, inverse, notes });
}

export const adapter: EngineAdapter<EtoState> = {
  id: 'lanlan-edge-turning-octahedron',
  title: 'LanLan Edge-Turning Octahedron',
  app: 'eto',
  colours: FACES.map((f) => `${f.key} #${f.color.toString(16).padStart(6, '0')}`),
  get tokens() {
    return get().tokens;
  },
  get inverse() {
    return get().inverse;
  },
  get notes() {
    return get().notes;
  },
  solved: () => EtoState.solved(etoModel()),
  apply(state, token) {
    const turn = get().moves.get(token)?.(state);
    if (!turn || !state.allows(turn)) return null;
    const next = state.clone();
    next.apply(turn);
    return next;
  },
  stickers(state) {
    const { homes, known } = get();
    const model = etoModel();
    const out: StickerFrame[] = [];
    for (let i = 0; i < homes.length; i++) {
      const orient = state.orients[i];
      let list = known[i].get(orient);
      if (!list) {
        const m = state.matrix(i);
        const turned = homes[i].some((h) => h.fold) ? model.pieces[i].atom.vertices.map((p) => mat3Vec(m, p)) : [];
        list = homes[i].map((h): StickerFrame => {
          const centre = mat3Vec(m, h.centre);
          const tangent = h.fold ? momentDirection(turned, normalize(centre), h.fold) : null;
          return { key: h.key, colour: h.colour, centre, normal: mat3Vec(m, h.normal), ...(tangent ? { tangent } : {}), part: model.pieces[i].kind };
        });
        known[i].set(orient, list);
      }
      for (const s of list) out.push(s);
    }
    return out;
  },
};
