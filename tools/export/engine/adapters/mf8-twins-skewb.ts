/**
 * MF8 Twins Cube, Skewb version (src/twinsskewb): every cut passes through the centre, edge parts turn about the 12 edge
 * axes and corner halves about the 8 body diagonals, each stopping wherever a cut lines up (stops are computed from the
 * state by the engine). A turn is possible exactly when no piece lies across its cut.
 *
 * Tokens: fixed-angle turns at the stops the engine lists from the solved puzzle, clockwise and anticlockwise.
 */
import { CUBE_ROTATIONS, buildModel, type PieceKind } from '../../../../src/twinsskewb/pieces';
import { FACE_NORMAL, FACES, TURNS, type Bound, type CubeFace, type TurnName, faceOf, insideBounds, isEdge } from '../../../../src/twinsskewb/geometry';
import { COLORS } from '../../../../src/twinsskewb/config';
import { labelFor, turnFor } from '../../../../src/twinsskewb/notation';
import { TwinsState } from '../../../../src/twinsskewb/state';
import { type Mat3, type Vec3, mat3Transpose, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn as rotate } from '../helpers';

const MODEL = buildModel();

/**
 * Centre of each sticker of each shape, in the shape's standard frame: the mean of a fixed spherical grid of points
 * inside the shape's region, each projected radially onto the cube surface, per cube face (the sticker's face).
 */
function stickerCentres(): Vec3[][] {
  const N = 400000;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const pts: Vec3[] = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const a = golden * i;
    pts.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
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
    const raw = acc.map((a, k) => {
      if (a.n < 20) throw new Error(`too few samples for a ${shape.kind} sticker on ${shape.stickerFaces[k]}: ${a.n}`);
      return [a.s[0] / a.n, a.s[1] / a.n, a.s[2] / a.n] as Vec3;
    });
    // Symmetrise: a rotation g that maps the region onto itself carries sticker k's centre onto the centre of the
    // sticker on face g(f). Sampling noise would otherwise make one place look like two (near_frames).
    const stab = CUBE_ROTATIONS.filter((g) => mapsOnto(shape.region.bounds, g));
    return shape.stickerFaces.map((f, k) => {
      const sum: [number, number, number] = [0, 0, 0];
      for (const g of stab) {
        const f2 = faceOf(mat3Vec(g, FACE_NORMAL[f as CubeFace]))!;
        const k2 = shape.stickerFaces.indexOf(f2);
        if (k2 < 0) throw new Error(`stabiliser maps a ${shape.kind} sticker off its stickers`);
        const c = mat3Vec(mat3Transpose(g), raw[k2]); // g^-1 * centre of the sticker on g(f)
        sum[0] += c[0];
        sum[1] += c[1];
        sum[2] += c[2];
      }
      return [sum[0] / stab.length, sum[1] / stab.length, sum[2] / stab.length] as Vec3;
    });
  });
}

/** Does the cube rotation g carry the set of bounds onto itself (the region is the same)? */
function mapsOnto(bounds: readonly Bound[], g: Mat3): boolean {
  return bounds.every((b) => {
    const n = mat3Vec(g, b.n);
    return bounds.some(
      (o) => o.side === b.side && Math.abs(o.c - b.c) < 1e-9 && Math.hypot(o.n[0] - n[0], o.n[1] - n[1], o.n[2] - n[2]) < 1e-6,
    );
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
 * next-stop-anticlockwise are not inverses of each other (a part left between two stops has no stop at its own angle).
 * The angles are the stops the engine itself lists from the solved puzzle, clockwise and anticlockwise. Legality is the
 * engine's own turnCheck (no piece lies across the cut), the only thing that blocks a turn in the app.
 */
const SOLVED = TwinsState.solved(MODEL);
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
if (!EDGE_DEGREES.some((d) => Math.abs(d - 180) < 1e-6) || !CORNER_DEGREES.some((d) => Math.abs(d - 120) < 1e-6)) {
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
    if (half) inverse[cw] = cw;
    else {
      TOKS.set(ccw, { turn: t, dir: -1, degrees });
      inverse[cw] = ccw;
      inverse[ccw] = cw;
    }
  }
}

export const adapter: EngineAdapter<TwinsState> = {
  id: 'mf8-twins-skewb',
  title: 'MF8 Twins Skewb',
  app: 'twinsskewb',
  colours: FACES.map((f) => COLORS[f]),
  tokens: [...TOKS.keys()],
  inverse,
  solved: () => TwinsState.solved(MODEL),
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
    'tokens are fixed-angle turns (the stop angles the engine lists from the solved puzzle, both ways); legality is TwinsState.canTurn',
    'stop angles that only appear in some jumbled states (e.g. 15.79 degrees) are not tokens: the continuous turn is discretised to the solved-state stops',
    'no hidden state: pieces turn about a fixed core, so a piece orientation is fully visible in its stickers',
    'sticker centre = centroid of the piece region on its face (sampled, symmetrised over the shape stabiliser), not a polygon',
  ],
};
export type { PieceKind };
