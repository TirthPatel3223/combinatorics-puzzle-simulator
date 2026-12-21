/**
 * Meffert's Geared Mixup cube (src/geared-mixup): 12 tokens (a quarter turn of each of the six faces, both ways),
 * never blocked, one shape. The shape-shifting (edges standing proud in centre slots, centres sunk) is part of the
 * state, not a blocking rule: every quarter turn is always legal. A face turn has order 8.
 *
 * The engine keeps, for each of 26 pieces, a slot and an orientation; `state.matrix(id)` is the piece's pose (a rotation
 * about the cube centre). A sticker's frame is therefore pose x prototype sticker (prototype = the piece as drawn in
 * render/pieces.ts, before any pose):
 *   corner (UFR prototype)  6 stickers [U chevron, F chevron, R chevron, U pin, F pin, R pin]; the chevron and pin
 *                           outlines come from stickers.ts (cornerSticker / pinSticker) on z = 1 and are carried to
 *                           the U and R faces by the same 3-fold maps the renderer uses.
 *   centre ('+' gear)       1 sticker on z = 1 in the slot frame, centred on the slot axis.
 *   edge ('T' gear)         2 roof stickers, normals (0, +-s, s) in the slot frame (s = 1/sqrt 2).
 * Stickers: 48 + 6 + 24 = 78.
 *
 * Hidden state: a centre's gear phase (ori 0..3) is not exported, because the '+' gear has 4-fold symmetry (turning it a
 * quarter looks the same) and the engine's move tables never read it. Edge orientation (4 values) and corner orientation
 * (24) are both visible through the sticker normals / positions.
 */
import { FACES } from '../../../../src/geared-mixup/geometry';
import { COLORS } from '../../../../src/geared-mixup/config';
import { PIECES } from '../../../../src/geared-mixup/model';
import { type Move, formatMove } from '../../../../src/geared-mixup/notation';
import { GearedMixupState } from '../../../../src/geared-mixup/state';
import { EDGE_BEVEL_YF_MM, centreSticker, cornerSticker, pinSticker } from '../../../../src/geared-mixup/stickers';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const MOVES: Move[] = FACES.flatMap((face) => ([1, -1] as const).map((amount) => ({ face, amount })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

const S = Math.SQRT1_2;

// Centroids in the prototype frame -------------------------------------------------------------------------------
const cornerOn = (c: readonly [number, number]) => {
  const [u, v] = c;
  return {
    F: [u, v, 1] as Vec3, // identity
    R: [1, u, v] as Vec3, // CYC (z, x, y)
    U: [v, 1, u] as Vec3, // CYC2 (y, z, x)
  };
};
const chevron = polygonCentroid(cornerSticker().map((p) => [p[0], p[1], 0] as Vec3));
const pin = polygonCentroid(pinSticker().map((p) => [p[0], p[1], 0] as Vec3));
const CH = cornerOn([chevron[0], chevron[1]]);
const PN = cornerOn([pin[0], pin[1]]);

/**
 * Edge roof sticker centroid: the roof plane (0, s, s).p = 1 cut from the '+' gear cone, between the crest plane and the
 * other roof (y >= 0). Taken as the centroid of that region of the gear outline projected from the cube centre onto the
 * roof. x is 0 by symmetry. Only a rigid, well-separated marker is needed.
 */
function edgeCentroid(): Vec3 {
  const MM = 2 / 60;
  const crest = (1 + EDGE_BEVEL_YF_MM * MM) * S;
  const poly = centreSticker();
  const inside = (a: number, b: number): boolean => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > b !== yj > b && a < ((xj - xi) * (b - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  let sy = 0;
  let sz = 0;
  let n = 0;
  const N = 400;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const a = -1 + (2 * (i + 0.5)) / N;
      const b = -1 + (2 * (j + 0.5)) / N;
      if (!inside(a, b)) continue;
      const t = Math.SQRT2 / (b + 1);
      if (t > crest || b < 0) continue;
      sy += t * b;
      sz += t;
      n++;
    }
  }
  if (n === 0) return [0, S, S];
  return [0, sy / n, sz / n];
}
const EC = edgeCentroid();

interface ProtoSticker {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
}

const STICKERS: ProtoSticker[] = PIECES.flatMap((p): ProtoSticker[] => {
  const col = (k: number) => FACES.indexOf(p.colors[k]);
  const mk = (k: number, centre: Vec3, normal: Vec3): ProtoSticker => ({ piece: p.id, key: `${p.id}:${k}`, colour: col(k), centre, normal });
  if (p.kind === 'corner') {
    return [
      mk(0, CH.U, [0, 1, 0]),
      mk(1, CH.F, [0, 0, 1]),
      mk(2, CH.R, [1, 0, 0]),
      mk(3, PN.U, [0, 1, 0]),
      mk(4, PN.F, [0, 0, 1]),
      mk(5, PN.R, [1, 0, 0]),
    ];
  }
  if (p.kind === 'centre') return [mk(0, [0, 0, 1], [0, 0, 1])];
  return [mk(0, EC, [0, S, S]), mk(1, [0, -EC[1], EC[2]], [0, -S, S])];
});

export const adapter: EngineAdapter<GearedMixupState> = {
  id: 'geared-mixup',
  title: "Meffert's Geared Mixup (Oskar van Deventer)",
  app: 'geared-mixup',
  colours: FACES.map((f) => `${f}:${COLORS[f]}`),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => GearedMixupState.solved(),
  apply(state, token) {
    const m = BY_TOKEN.get(token);
    if (!m) throw new Error(`unknown token ${token}`);
    const next = state.clone();
    next.apply(m);
    return next;
  },
  stickers(state): StickerFrame[] {
    const poses = PIECES.map((p) => state.matrix(p.id));
    return STICKERS.map((s) => {
      const r = poses[s.piece];
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    'quarter turns only (U, U prime ...); a face turn has order 8, so X4 is four tokens',
    'never blocked: the shape changes (edges proud, centres sunk) are state, not legality',
    'no fixed core: whole-cube orientation (e.g. U D prime) is part of the state, as the app stores it',
    "centre gear phase is not exported: the '+' gear is 4-fold symmetric and no move reads it",
    'edge roof sticker centres are the centroid of the gear outline projected onto the roof plane (rigid marker)',
  ],
};
