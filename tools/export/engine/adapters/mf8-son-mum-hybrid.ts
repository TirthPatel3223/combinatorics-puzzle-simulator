/**
 * The MF8 Son-Mum Hybrid 4x4+3x3 (src/mixup, `son-mum-hybrid`): a 4x4 son in every centre of a 3x3 mum. Made the way
 * mf8-son-mum.ts makes its five puzzles, which does not list this one.
 *
 * Tokens: every slice of the engine (`MixupState.slices`) one step either way, named as the app writes them. Legality is
 * the engine's own `tryTurn`. The engine's notes say the middle slabs can never turn here (two or more edge bars always
 * lie across them): those tokens are kept, and the export shows whether they are ever legal.
 *
 * Frames: the face polygon of the piece's solid whose normal is the sticker's, moved by the piece's orientation matrix.
 */
import { MIXUP_CATALOG } from '../../../../src/mixup/catalog';
import { ALL_FACES } from '../../../../src/mixup/config';
import { formatMove } from '../../../../src/mixup/notation';
import { rotateVec3 } from '../../../../src/mixup/orient';
import { MixupState } from '../../../../src/mixup/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

type Slice = MixupState['slices'][number]['id'];
interface Made {
  readonly moves: Map<string, { slice: Slice; steps: number }>;
  readonly inverse: Record<string, string>;
  readonly stickers: { piece: number; key: string; colour: number; centre: Vec3; normal: Vec3; part: string }[];
}
const spec = () => MIXUP_CATALOG.find((s) => s.id === 'son-mum-hybrid')!;
let made: Made | null = null;
function get(): Made {
  if (made) return made;
  const home = MixupState.solved(spec());
  const moves = new Map<string, { slice: Slice; steps: number }>();
  const inverse: Record<string, string> = {};
  for (const sl of home.slices) {
    for (const k of [1, -1]) {
      const name = formatMove({ slice: sl.id, steps: k }, sl.stepOrder);
      moves.set(name, { slice: sl.id, steps: k });
      inverse[name] = formatMove({ slice: sl.id, steps: -k }, sl.stepOrder);
    }
  }
  const stickers: Made['stickers'] = [];
  home.pieces.forEach((p, piece) => {
    p.stickers.forEach((s, k) => {
      let best = p.poly.faces[0];
      let bestDot = -Infinity;
      for (const f of p.poly.faces) {
        const d = f.plane.n[0] * s.normal[0] + f.plane.n[1] * s.normal[1] + f.plane.n[2] * s.normal[2];
        if (d > bestDot) [bestDot, best] = [d, f];
      }
      if (bestDot < 0.99) throw new Error(`son-mum-hybrid: piece ${p.label} has no face for sticker ${s.face}`);
      stickers.push({ piece, key: `${piece}:${k}`, colour: ALL_FACES.indexOf(s.face), centre: polygonCentroid(best.verts.map((vi) => p.poly.vertices[vi])), normal: s.normal, part: p.kind });
    });
  });
  return (made = { moves, inverse, stickers });
}

export const adapter: EngineAdapter<MixupState> = {
  id: 'son-mum-hybrid',
  title: 'MF8 Son-Mum Hybrid 4x4+3x3',
  app: 'mixup',
  colours: [...ALL_FACES],
  get tokens() {
    return [...get().moves.keys()];
  },
  get inverse() {
    return get().inverse;
  },
  solved: () => MixupState.solved(spec()),
  apply(state, token) {
    const t = get().moves.get(token)!;
    const next = state.clone();
    return next.tryTurn(t.slice, t.steps) ? next : null;
  },
  stickers(state): StickerFrame[] {
    return get().stickers.map((s) => {
      const m = state.getPieceMatrix(s.piece);
      return { key: s.key, colour: s.colour, centre: rotateVec3(m, s.centre), normal: rotateVec3(m, s.normal), part: s.part };
    });
  },
  notes: [
    'no fixed core: whole-cube orientation is part of the state, as the app stores it',
    'tokens: every slice one step each way; the engine documents that the middle slabs never turn on this puzzle (docs/mf8-son-mum-hybrid.md)',
    '8 corners, 12 edge bars, 6 x 16 son cells',
  ],
};
