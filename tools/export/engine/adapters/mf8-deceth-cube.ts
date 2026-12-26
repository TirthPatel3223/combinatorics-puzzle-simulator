/**
 * MF8 DeCETH Cube (src/deceth): deeper-cut edge turner. Twelve flat cuts e.x = 0.5; a cap (or the middle slice) turns
 * 180 degrees, or to the next jumble stop. A turn is legal only when no piece, visible or hidden, crosses the cut.
 */
import { COLORS } from '../../../../src/deceth/config';
import { EDGES, FACES, FACE_NORMAL, type EdgeName } from '../../../../src/deceth/geometry';
import { formatTurn, parseTurns, resolveTurn } from '../../../../src/deceth/notation';
import { type DecethPiece, buildModel } from '../../../../src/deceth/pieces';
import { DecethState } from '../../../../src/deceth/state';
import { type Vec3, add, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const model = buildModel();

// Caps of all 12 edges; the middle slice of an axis is the same part from either end, so list one edge per axis.
const SLICE_EDGES: EdgeName[] = ['UF', 'UR', 'UB', 'UL', 'FR', 'FL'];
const BASES = [...EDGES.map((e) => e as string), ...SLICE_EDGES.map((e) => `${e}&2`)];
const TOKENS = BASES.flatMap((b) => [b, `${b}+`, `${b}-`]);
const INVERSE: Record<string, string> = {};
for (const t of TOKENS) INVERSE[t] = t.endsWith('+') ? `${t.slice(0, -1)}-` : t.endsWith('-') ? `${t.slice(0, -1)}+` : t;

const NOTATED = new Map(
  TOKENS.map((t) => {
    const r = parseTurns(t);
    if (!r.ok || r.turns.length !== 1 || formatTurn(r.turns[0]) !== t) throw new Error(`bad token ${t}`);
    return [t, r.turns[0]] as const;
  }),
);

const STICKERS = model.pieces.flatMap((p: DecethPiece) =>
  p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: FACES.indexOf(s.face),
    centre: polygonCentroid(s.polygon),
    normal: FACE_NORMAL[s.face],
  })),
);

// Hidden triangles show no sticker but jam jumbled turns: expose each as a pseudo-sticker whose frame moves with it.
const HIDDEN = model.pieces
  .filter((p) => p.kind === 'hidden')
  .map((p) => {
    const vs = p.poly.vertices;
    const c = scale(vs.reduce((s, v) => add(s, v), [0, 0, 0] as Vec3), 1 / vs.length);
    const n = normalize(c);
    const t = normalize(sub(vs[0], c));
    return { piece: p.id, key: `h:${p.id}`, centre: c, normal: n, tangent: t };
  });
const HIDDEN_COLOUR = FACES.length;

export const adapter: EngineAdapter<DecethState> = {
  id: 'mf8-deceth-cube',
  title: 'MF8 DeCETH Cube',
  app: 'deceth',
  colours: [...FACES.map((f) => COLORS[f]), 'hidden'],
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => DecethState.solved(model),
  apply(state, token) {
    const r = resolveTurn(state, NOTATED.get(token)!);
    if (!r.ok) return null;
    const next = state.clone();
    next.apply(r.turn, false);
    // drop the per-piece vertex cache the engine filled while checking the turn: the harness keeps many states
    return new DecethState(model, next.orient);
  },
  stickers(state): StickerFrame[] {
    const out: StickerFrame[] = STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: move(m, s.centre), normal: turn(m, s.normal) };
    });
    for (const h of HIDDEN) {
      const m = state.matrix(h.piece);
      out.push({ key: h.key, colour: HIDDEN_COLOUR, centre: move(m, h.centre), normal: turn(m, h.normal), tangent: turn(m, h.tangent) });
    }
    return out;
  },
  notes: [
    'tokens: 12 cap turns x {180 half turn, next stop clockwise +, next stop anticlockwise -}, plus the middle slice of the 6 axes (UF UR UB UL FR FL) x the same three',
    'legality and stops come from the engine (turnCheck / stops); a missing stop is reported as blocked',
    '24 hidden shell triangles are exported as pseudo-stickers (colour "hidden") with a full frame, since they can jam a later jumbled turn',
    'visible centre and corner stickers carry no tangent (turning one about its own normal is invisible)',
  ],
};
