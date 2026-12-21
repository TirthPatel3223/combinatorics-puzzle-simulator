/**
 * The MF8 Son-Mum family of the Mixup app (src/mixup): 3x3 V1, 3x3 V2 (Shallow Mixup), 4x4 V1, V2 and V3.
 *
 * Moves: every slice of the engine (`MixupState.slices`: outer layers, middle slabs, and on the 4x4s the thin inner
 * slices and wide turns) turned one step either way, named like the app's notation (`U`, `U'`, `E`, `E'` ...). Outer
 * layers step 90 deg, the middle ones 45 deg. Legality is `MixupState.checkTurn(slice, steps)`: the engine's own
 * straddle test (a piece crossing a cut plane of the slab blocks it) and, outside the plain Son-Mum V2 family, its
 * collision test at the target angle. Multi-step turns (`E2`, `U2` ...) are not tokens: the engine tests only the final
 * angle, but over ~60,000 legal multi-step turns met on random walks of all five puzzles every one equalled the same
 * number of single steps, each legal in turn (checked with a scratch test), so single steps reach the same shapes.
 *
 * Frames: a sticker is the face polygon of its piece's convex solid (the face whose normal is the sticker's), moved by the
 * piece's current orientation matrix. No tangent: the square son cells at a face centre look the same turned 90 deg
 * about their normal, and every other sticker centre is off its own normal axis so the pose is fixed by centre+normal.
 */
import { MIXUP_CATALOG, type MixupSpec } from '../../../../src/mixup/catalog';
import { ALL_FACES } from '../../../../src/mixup/config';
import { formatMove } from '../../../../src/mixup/notation';
import { rotateVec3 } from '../../../../src/mixup/orient';
import { MixupState } from '../../../../src/mixup/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const LIBRARY_ID: Record<string, string> = {
  '3x3-son-mum-v1': 'mf8-son-mum-cube-v1',
  'son-mum-v2': 'mf8-son-mum-v2',
  '4x4-son-mum-v1': 'mf8-son-mum-4x4-v1',
  '4x4-son-mum-v2': 'mf8-son-mum-4x4-v2',
  '4x4-son-mum-v3': 'mf8-son-mum-4x4-v3',
};

function sonMumAdapter(spec: MixupSpec): EngineAdapter<MixupState> {
  const home = MixupState.solved(spec);
  interface Tok {
    slice: (typeof home.slices)[number]['id'];
    steps: number;
  }
  const byToken = new Map<string, Tok>();
  const inverse: Record<string, string> = {};
  for (const sl of home.slices) {
    for (const k of [1, -1]) {
      const name = formatMove({ slice: sl.id, steps: k }, sl.stepOrder);
      byToken.set(name, { slice: sl.id, steps: k });
      inverse[name] = formatMove({ slice: sl.id, steps: -k }, sl.stepOrder);
    }
  }
  // every inverse must itself be a token
  for (const [t, inv] of Object.entries(inverse)) if (!byToken.has(inv)) throw new Error(`${spec.id}: no inverse token ${inv} of ${t}`);

  // sticker geometry in the solved frame: the convex solid's face with the sticker's outward normal
  const stickers: { piece: number; key: string; colour: number; centre: Vec3; normal: Vec3 }[] = [];
  home.pieces.forEach((p, piece) => {
    p.stickers.forEach((s, k) => {
      let best = p.poly.faces[0];
      let bestDot = -Infinity;
      for (const f of p.poly.faces) {
        const d = f.plane.n[0] * s.normal[0] + f.plane.n[1] * s.normal[1] + f.plane.n[2] * s.normal[2];
        if (d > bestDot) {
          bestDot = d;
          best = f;
        }
      }
      if (bestDot < 0.99) throw new Error(`${spec.id}: piece ${p.label} has no face for sticker ${s.face}`);
      stickers.push({
        piece,
        key: `${piece}:${k}`,
        colour: ALL_FACES.indexOf(s.face),
        centre: polygonCentroid(best.verts.map((vi) => p.poly.vertices[vi])),
        normal: s.normal,
      });
    });
  });

  return {
    id: LIBRARY_ID[spec.id],
    title: spec.name,
    app: 'mixup',
    colours: [...ALL_FACES],
    tokens: [...byToken.keys()],
    inverse,
    solved: () => MixupState.solved(spec),
    apply(state, token) {
      const t = byToken.get(token)!;
      const next = state.clone();
      return next.tryTurn(t.slice, t.steps) ? next : null;
    },
    stickers(state): StickerFrame[] {
      return stickers.map((s) => {
        const m = state.getPieceMatrix(s.piece);
        return { key: s.key, colour: s.colour, centre: rotateVec3(m, s.centre), normal: rotateVec3(m, s.normal) };
      });
    },
    notes: [
      'no fixed core: whole-cube orientation is part of the state, as the app stores it',
      'tokens: every slice turned one step each way (outer 90 deg, middle 45 deg); multi-step turns are compositions of these',
      'rigid multi-part pieces (Son-Mum V2 wings) keep one sticker per convex part; the parts always move together',
    ],
  };
}

export const adapters: EngineAdapter<MixupState>[] = MIXUP_CATALOG.filter((s) => LIBRARY_ID[s.id]).map(sonMumAdapter);
