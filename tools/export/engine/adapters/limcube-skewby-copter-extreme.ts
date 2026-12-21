/**
 * LimCube Skewby Copter Extreme (src/skewbyextreme): every cut passes through the centre, edge caps (37.5 degree cones) turn about
 * the 12 edge axes and corner halves about the 8 body diagonals, each stopping wherever a cut lines up (stops are computed from the
 * state by the engine). A turn is possible exactly when no piece lies across its cut.
 *
 * Tokens: `<turn>+` / `<turn>-` = the engine's next stop clockwise / anticlockwise (`ExtremeState.stops`), plus the full
 * turns (edge 180, corner 120 / 120'), which the app also offers whether or not a stop list reaches them.
 */
import { buildModel, CUBE_ROTATIONS, type PieceKind } from '../../../../src/skewbyextreme/pieces';
import { FACE_NORMAL, FACES, TURNS, type CubeFace, type TurnName, insideBounds, isEdge } from '../../../../src/skewbyextreme/geometry';
import { COLORS } from '../../../../src/skewbyextreme/config';
import { labelFor, turnFor } from '../../../../src/skewbyextreme/notation';
import { ExtremeState } from '../../../../src/skewbyextreme/state';
import { mat3Vec, type Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn as rotate } from '../helpers';

const MODEL = buildModel();

/**
 * Centre of each sticker of each shape, in the shape's standard frame: the mean of a sample of the sphere inside the shape's
 * region, each point projected radially onto the cube surface, per cube face (the sticker's face). The sample is closed under
 * the 24 cube rotations, so equivalent stickers (the three of a corner, mirror cells) get centres that are exact images of one
 * another (a plain spiral sample is only symmetric to ~1e-3, which makes distinct positions look like near duplicates).
 */
function stickerCentres(): Vec3[][] {
  const N = 50000;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const base: Vec3[] = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    base.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  const pts: Vec3[] = CUBE_ROTATIONS.flatMap((g) => base.map((p) => mat3Vec(g, p)));
  return MODEL.shapes.map((shape) => {
    const acc = shape.stickerFaces.map(() => ({ s: [0, 0, 0] as [number, number, number], n: 0 }));
    for (const p of pts) {
      if (!insideBounds(shape.region.bounds, p)) continue;
      const m = Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
      const q: Vec3 = [p[0] / m, p[1] / m, p[2] / m];
      shape.stickerFaces.forEach((f, k) => {
        const nf = FACE_NORMAL[f as CubeFace];
        if (q[0] * nf[0] + q[1] * nf[1] + q[2] * nf[2] > 1 - 1e-9) {
          acc[k].s[0] += q[0];
          acc[k].s[1] += q[1];
          acc[k].s[2] += q[2];
          acc[k].n++;
        }
      });
    }
    return acc.map((a, k) => {
      if (a.n < 20) throw new Error(`too few samples for a ${shape.kind} sticker on ${shape.stickerFaces[k]}: ${a.n}`);
      return [a.s[0] / a.n, a.s[1] / a.n, a.s[2] / a.n] as Vec3;
    });
  });
}
const CENTRES = stickerCentres();

const STICKERS = MODEL.pieces.flatMap((p) =>
  p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: FACES.indexOf(s.color),
    centre: CENTRES[p.shape][k],
    normal: FACE_NORMAL[s.face],
  })),
);

/**
 * Tokens are turns by a fixed angle, not "the next stop": the stop list depends on the state, so next-stop-clockwise and
 * next-stop-anticlockwise are not inverses of each other. The angles are the stops the engine itself lists from the solved
 * puzzle (edge turns: 54.74, 70.53, 109.47, 125.26, 180 degrees; corner turns: 60, 120, 180), clockwise and anticlockwise.
 * Turning further than 180 clockwise is the same rotation as turning less anticlockwise, so it is not a separate token.
 * Legality is the engine's own `turnCheck` (no piece lies across the cut), the only thing that blocks a turn in the app.
 */
const SOLVED = ExtremeState.solved(MODEL);
const RAD = Math.PI / 180;
function stopDegrees(turn: TurnName): number[] {
  const byRounded = new Map<number, number>();
  for (const st of SOLVED.stops(turn, 1, 50)) {
    const d = Math.abs(st.angle) / RAD;
    if (d <= 180 + 1e-6) byRounded.set(Math.round(d * 1e4), d);
  }
  return [...byRounded.values()].sort((x, y) => x - y);
}
const EDGE_DEGREES = stopDegrees('UF');
const CORNER_DEGREES = stopDegrees('UFR');
if (EDGE_DEGREES.length !== 5 || CORNER_DEGREES.length !== 3) {
  throw new Error(`unexpected solved-state stops: edge ${EDGE_DEGREES}, corner ${CORNER_DEGREES}`);
}

type Tok = { readonly turn: TurnName; readonly dir: 1 | -1; readonly degrees: number };
const TOKS = new Map<string, Tok>();
const inverse: Record<string, string> = {};
for (const t of TURNS) {
  for (const degrees of isEdge(t) ? EDGE_DEGREES : CORNER_DEGREES) {
    const half = Math.abs(degrees - 180) < 1e-6;
    const cw = labelFor(t, 1, degrees);
    const ccw = labelFor(t, -1, degrees);
    TOKS.set(cw, { turn: t, dir: 1, degrees });
    if (half) {
      inverse[cw] = cw;
    } else {
      TOKS.set(ccw, { turn: t, dir: -1, degrees });
      inverse[cw] = ccw;
      inverse[ccw] = cw;
    }
  }
}

export const adapter: EngineAdapter<ExtremeState> = {
  id: 'limcube-skewby-copter-extreme',
  title: 'LimCube Skewby Copter Extreme',
  app: 'skewbyextreme',
  colours: FACES.map((f) => COLORS[f]),
  tokens: [...TOKS.keys()],
  inverse,
  solved: () => ExtremeState.solved(MODEL),
  apply(state, token) {
    const tok = TOKS.get(token)!;
    if (!state.canTurn(tok.turn)) return null;
    const next = state.clone();
    next.apply(turnFor(tok.turn, tok.dir, tok.degrees));
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: move(m, s.centre), normal: rotate(m, s.normal) };
    });
  },
  notes: [
    'tokens are fixed-angle turns (edge cap 54.74/70.53/109.47/125.26/180, corner 60/120/180, both ways), the stop angles the engine lists from the solved puzzle; legality is ExtremeState.canTurn',
    'stop angles that only appear in some jumbled states (e.g. 38.94, 15.79 degrees) are not tokens: the continuous turn is discretised to the solved-state stops',
    'no hidden state: pieces turn about a fixed core, so a piece orientation is fully visible in its stickers',
    'sticker centre = centroid of the piece region on its face (sampled over a sphere sample closed under the 24 cube rotations), not a polygon',
  ],
};
export type { PieceKind };
