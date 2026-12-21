/**
 * The WitEden / Oskar Mixup catalog (src/mixup/catalog.ts), one adapter per model, the Son-Mum variants left out
 * (another adapter handles those). The engine is MixupState: slice turns of one step (a quarter turn for outer
 * and wide slices, 45° or 30° for the middle slices), legality from MixupState.checkTurn (straddle + collision),
 * never re-implemented here.
 *
 * Tokens: `<slice>` is one step, `<slice>'` the opposite step, for every slice of the model.
 *
 * Frames: a sticker is the face of its piece's solid body that carries its home normal; its centre is that face's
 * centroid, moved by the piece's current orientation. There is no fixed core: whole-puzzle orientation is part of
 * the state.
 *
 * Hidden pose: a rotation about a sticker's normal is invisible in (centre, normal) when the piece has a single
 * sticker whose centre lies on its normal (a centre piece). If the piece's body is m-fold symmetric about that axis
 * the pose is only defined modulo 360/m, so such stickers carry a tangent encoding the angle times m (the harness
 * only needs it to be a function of the pose that moves with the sticker); turned by a symmetry of the piece, the
 * same physical state gets the same frame. Pieces whose stickers fix their pose carry no tangent.
 */
import type { Vec3 } from '../../../../src/puzzle/vec';
import { MIXUP_CATALOG, type MixupSpec } from '../../../../src/mixup/catalog';
import { axisTurnMat3, rotateVec3 } from '../../../../src/mixup/orient';
import { MixupState } from '../../../../src/mixup/state';
import type { PieceDef } from '../../../../src/mixup/pieces';
import type { FaceId } from '../../../../src/mixup/config';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const COLOURS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'L', 'R'];

interface HomeSticker {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  /** m-fold symmetry order about the normal when a tangent is needed, else 0. */
  readonly fold: number;
  /** a unit vector in the sticker plane (home frame), only when fold > 0 */
  readonly ref?: Vec3;
}

const close = (a: Vec3, b: Vec3, eps = 1e-6): boolean => Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps && Math.abs(a[2] - b[2]) < eps;

function sameVertexSet(a: readonly Vec3[], b: readonly Vec3[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p) => b.some((q) => close(p, q, 1e-6)));
}

/** Smallest k (in 15° ticks, dividing 24) with the piece's bodies invariant under a turn by k ticks about the axis. */
function symmetryTicks(piece: PieceDef, axis: 0 | 1 | 2, sign: 1 | -1): number {
  const bodies = [piece.poly, piece.solidPoly, ...(piece.mech ? [piece.mech] : [])];
  for (let k = 1; k < 24; k++) {
    if (24 % k !== 0) continue;
    const rot = axisTurnMat3(axis, sign * k);
    if (bodies.every((b) => sameVertexSet(b.vertices.map((v) => rotateVec3(rot, v)), b.vertices))) return k;
  }
  return 24;
}

function homeStickers(state: MixupState): HomeSticker[] {
  const out: HomeSticker[] = [];
  state.pieces.forEach((piece, p) => {
    const found: Array<Omit<HomeSticker, 'fold' | 'ref'> & { onAxis: boolean }> = [];
    piece.stickers.forEach((st, k) => {
      let best = piece.solidPoly.faces[0];
      let bestDot = -Infinity;
      for (const f of piece.solidPoly.faces) {
        const d = f.plane.n[0] * st.normal[0] + f.plane.n[1] * st.normal[1] + f.plane.n[2] * st.normal[2];
        if (d > bestDot) {
          bestDot = d;
          best = f;
        }
      }
      if (bestDot < 0.99) return; // the renderer skips these too: no visible sticker
      const centre = polygonCentroid(best.verts.map((vi) => piece.solidPoly.vertices[vi]));
      const n = best.plane.n;
      const cx = [centre[1] * n[2] - centre[2] * n[1], centre[2] * n[0] - centre[0] * n[2], centre[0] * n[1] - centre[1] * n[0]];
      const onAxis = Math.hypot(cx[0], cx[1], cx[2]) < 1e-7;
      found.push({ piece: p, key: `${p}:${k}`, colour: COLOURS.indexOf(st.face), centre, normal: n, onAxis });
    });
    // the stickers fix the pose unless there is a single one with its centre on its normal
    const free = found.length === 1 && found[0].onAxis;
    for (const f of found) {
      let fold = 0;
      let ref: Vec3 | undefined;
      if (free) {
        const axis = f.normal.findIndex((x) => Math.abs(x) > 0.5) as 0 | 1 | 2;
        const sign: 1 | -1 = f.normal[axis] > 0 ? 1 : -1;
        const k = symmetryTicks(piece, axis, sign);
        if (k < 24) {
          fold = 24 / k;
          ref = axis === 0 ? [0, 1, 0] : [1, 0, 0];
        }
      }
      out.push({ piece: f.piece, key: f.key, colour: f.colour, centre: f.centre, normal: f.normal, fold, ...(ref ? { ref } : {}) });
    }
  });
  return out;
}

/** The tangent for a sticker of fold m: unit vector in the plane of the world normal at m times the in-plane angle. */
function foldTangent(n: Vec3, t: Vec3, m: number): Vec3 {
  // basis of the plane perpendicular to n, a function of n alone
  const refAxis: Vec3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u0: Vec3 = [refAxis[1] * n[2] - refAxis[2] * n[1], refAxis[2] * n[0] - refAxis[0] * n[2], refAxis[0] * n[1] - refAxis[1] * n[0]];
  const ul = Math.hypot(u0[0], u0[1], u0[2]);
  const u: Vec3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul];
  const w: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const phi = Math.atan2(t[0] * w[0] + t[1] * w[1] + t[2] * w[2], t[0] * u[0] + t[1] * u[1] + t[2] * u[2]);
  const c = Math.cos(m * phi);
  const s = Math.sin(m * phi);
  return [c * u[0] + s * w[0], c * u[1] + s * w[1], c * u[2] + s * w[2]];
}

function mixupAdapter(spec: MixupSpec): EngineAdapter<MixupState> {
  const home = MixupState.solved(spec);
  const stickersHome = homeStickers(home);
  const tokens: string[] = [];
  const inverse: Record<string, string> = {};
  const byToken = new Map<string, { slice: string; steps: number }>();
  for (const s of home.slices) {
    tokens.push(s.id, `${s.id}'`);
    inverse[s.id] = `${s.id}'`;
    inverse[`${s.id}'`] = s.id;
    byToken.set(s.id, { slice: s.id, steps: 1 });
    byToken.set(`${s.id}'`, { slice: s.id, steps: -1 });
  }
  const notes = [
    `family ${spec.family}, layers ${spec.layers.join('x')}, ${home.pieces.length} pieces`,
    'no fixed core: whole-puzzle orientation is part of the state',
    'legality: MixupState.checkTurn (straddle and collision)',
  ];
  return {
    id: spec.id,
    title: spec.name,
    app: 'mixup',
    colours: [...COLOURS],
    tokens,
    inverse,
    solved: () => MixupState.solved(spec),
    apply(state, token) {
      const { slice, steps } = byToken.get(token)!;
      const next = state.clone();
      return next.tryTurn(slice as never, steps) ? next : null;
    },
    stickers(state): StickerFrame[] {
      return stickersHome.map((h) => {
        const m = state.getPieceMatrix(h.piece);
        const normal = rotateVec3(m, h.normal);
        const centre = rotateVec3(m, h.centre);
        const frame: StickerFrame = { key: h.key, colour: h.colour, centre, normal };
        if (h.fold > 0 && h.ref) return { ...frame, tangent: foldTangent(normal, rotateVec3(m, h.ref), h.fold) };
        return frame;
      });
    },
    notes,
  };
}

export const adapters: EngineAdapter<MixupState>[] = MIXUP_CATALOG.filter((s) => !s.family.startsWith('sonmum')).map(mixupAdapter);
