/**
 * MFJS MeiLong Skewb Mixup I, II and III (src/skewbmixup1, one engine, `variant` 1 / 2 / 3).
 *
 * Moves (each one a primitive step a person makes, labels from the app's own notation.labelFor):
 *   - Skewb corner turns of 8 corners: 60 degree steps `UFR+60` / `UFR-60` and the 120 degree turns `UFR` / `UFR'`.
 *     The 120 degree turn is kept besides two 60 degree steps because the engine legalises them differently while
 *     another corner is skewed (a 60 step is refused with "finish X first", a 120 turn is not).
 *   - circle turns of the 12 face-pair circles, one step each way: I `UB` (180, its own inverse), II `UB` / `UB'` (90),
 *     III `UB` / `UB'` (60). Larger multiples are products of steps through the same aligned circle.
 * Legality: Mixup1State.turnCheck (blockers, active skewed corner, aligned circles), never re-implemented.
 *
 * Frames: each piece shows its stickers on its local faces; world frame = engine pose matrix x local frame.
 *   centre piece: 1 sticker, local (0,0,1); corner piece: 3 stickers on local U / F / R (centroid of the corner
 *   triangle of the face); sector (half / quarter / third circle): 1 sticker on local F, centroid of the wedge of the
 *   face circle between the app's own cut walls. No tangent: a centre piece is 4-fold symmetric (so its pose is
 *   indistinguishable by sticker, and equally so for the engine's pocket / sample tests), every other sticker is off its
 *   own axis so its frame fixes the piece's pose. No hidden state: the pose of each piece is its only state.
 */
import { FACE_COLORS, FACE_IDS, type MixupVariant, PATTERN, VARIANT_INFO } from '../../../../src/skewbmixup1/config';
import { ALL_TURNS, CORNERS, FACE_NORMAL, isCircleTurn, type TurnName } from '../../../../src/skewbmixup1/geometry';
import { type AppliedTurn, labelFor, turnFor } from '../../../../src/skewbmixup1/notation';
import { buildModel } from '../../../../src/skewbmixup1/pieces';
import { Mixup1State } from '../../../../src/skewbmixup1/state';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

/** Centroid on the face plane z = 1 of sector `s` (of `variant`) of the face circle, local frame of a sector piece. */
function sectorCentroid(variant: MixupVariant, s: number): Vec3 {
  const t = PATTERN.sphereCenterFactor;
  const c = 0.5 * t;
  const C: Vec3 = [c, c, t];
  const a = normalize(C);
  const u = normalize([1, 1, -1]);
  const v = cross(a, u);
  const rFace = Math.sqrt(PATTERN.sphereRadius ** 2 - (t - 1) ** 2);
  const centre: Vec3 = [c, c, 1];
  const apex = scale(a, 1 / a[2]); // where the circle axis pierces the face plane
  const th0 = (s * Math.PI) / variant;
  const th1 = ((s + 1) * Math.PI) / variant;
  const pts: Vec3[] = [apex];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const th = th0 + ((th1 - th0) * i) / N;
    const d = sub(scale(v, Math.cos(th)), scale(u, Math.sin(th)));
    const e = sub(d, scale(a, d[2] / a[2])); // direction of the wedge wall within the face plane
    // |apex + mu e - centre|^2 = rFace^2, mu > 0
    const w = sub(apex, centre);
    const A = dot(e, e);
    const B = 2 * dot(w, e);
    const Cc = dot(w, w) - rFace * rFace;
    const mu = (-B + Math.sqrt(B * B - 4 * A * Cc)) / (2 * A);
    pts.push(add(apex, scale(e, mu)));
  }
  return polygonCentroid(pts);
}

function mixupAdapter(variant: MixupVariant): EngineAdapter<Mixup1State> {
  const info = VARIANT_INFO[variant];
  const model = buildModel(variant);
  const step = info.circleStepDeg;

  interface Tok { turn: TurnName; dir: 1 | -1; degrees: number }
  const byToken = new Map<string, Tok>();
  const inverse: Record<string, string> = {};
  for (const name of ALL_TURNS) {
    if (isCircleTurn(name)) {
      if (variant === 1) {
        const t = labelFor(name, 1, 180, variant);
        byToken.set(t, { turn: name, dir: 1, degrees: 180 });
        inverse[t] = t;
      } else {
        const p = labelFor(name, 1, step, variant);
        const m = labelFor(name, -1, step, variant);
        byToken.set(p, { turn: name, dir: 1, degrees: step });
        byToken.set(m, { turn: name, dir: -1, degrees: step });
        inverse[p] = m;
        inverse[m] = p;
      }
    } else {
      for (const degrees of [60, 120]) {
        const p = labelFor(name, 1, degrees, variant);
        const m = labelFor(name, -1, degrees, variant);
        byToken.set(p, { turn: name, dir: 1, degrees });
        byToken.set(m, { turn: name, dir: -1, degrees });
        inverse[p] = m;
        inverse[m] = p;
      }
    }
  }
  const tokens = [...byToken.keys()];

  // one local sticker frame per (piece, sticker)
  const cornerFace: Record<string, Vec3> = { U: [2 / 3, 1, 2 / 3], F: [2 / 3, 2 / 3, 1], R: [1, 2 / 3, 2 / 3] };
  const STICKERS = model.pieces.flatMap((p) =>
    p.stickers.map((st, k) => {
      let centre: Vec3;
      if (p.kind === 'center') centre = [0, 0, 1];
      else if (p.kind === 'corner') centre = cornerFace[st.localFace];
      else centre = sectorCentroid(variant, p.shape - 2);
      return { piece: p.id, key: `${p.id}:${k}`, colour: FACE_IDS.indexOf(st.color), centre, normal: FACE_NORMAL[st.localFace] };
    }),
  );

  return {
    id: info.tabId,
    title: info.name,
    app: 'skewbmixup1',
    colours: FACE_IDS.map((f) => FACE_COLORS[f]),
    tokens,
    inverse,
    solved: () => Mixup1State.solved(model),
    apply(state, token) {
      const t = byToken.get(token)!;
      const applied: AppliedTurn = turnFor(t.turn, t.dir, t.degrees, variant);
      if (!state.turnCheck(applied.turn, applied.steps60).ok) return null;
      const next = state.clone();
      next.apply(applied);
      return next;
    },
    stickers(state): StickerFrame[] {
      return STICKERS.map((s) => {
        const r = state.matrix(s.piece);
        return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
      });
    },
    notes: [
      `variant ${variant}: ${info.stickers} stickers on ${model.pieces.length} pieces; circle step ${step} degrees`,
      'tokens: 60 degree steps and 120 degree turns of the 8 corners, one circle step each way (I: 180, self-inverse)',
      'centre pieces carry no tangent (4-fold symmetric); no hidden state beyond piece poses',
    ],
  };
}

export const adapters: EngineAdapter<Mixup1State>[] = ([1, 2, 3] as const).map(mixupAdapter);
