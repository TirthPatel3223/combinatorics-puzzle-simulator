import { ChunkMeter, chunkSizes } from '../puzzle/jumble';
import { distance, dot, mat3Vec } from '../puzzle/vec';
import type { EtoModel } from './pieces';
import type { EtoState } from './state';

/** Two pieces that touch along an edge or face when solved, and the kind of pair they are. */
interface Pair {
  readonly a: number;
  readonly b: number;
  readonly kind: string;
}

const cache = new WeakMap<EtoModel, Pair[]>();
export function neighbours(model: EtoModel): readonly Pair[] {
  let out = cache.get(model);
  if (out) return out;
  const kinds = model.pieces.map((p) => p.kind);
  out = [];
  for (let a = 0; a < model.surface; a++) {
    for (let b = a + 1; b < model.surface; b++) {
      const near = model.pieces[a].atom.vertices.filter((v) => model.pieces[b].atom.vertices.some((w) => distance(v, w) < 1e-6));
      // Two shared corners make an edge; count it only if both lie on the outside.
      const outer = near.filter((v) => model.pieces[a].stickers.some((s) => s.verts.some((w) => distance(v, w) < 1e-6)));
      if (outer.length >= 2) out.push({ a, b, kind: [kinds[a], kinds[b]].sort().join('-') });
    }
  }
  cache.set(model, out);
  return out;
}

export interface Mixing {
  /** Largest group of pieces still in one frame, as a share of all pieces. */
  readonly chunk: number;
  /** Share of solved neighbours still side by side: overall, and for the kind of pair that is worst off. */
  readonly together: number;
  readonly worstPair: { readonly kind: string; readonly share: number; readonly of: number };
  /** On the calmest face: how much of it the commonest sticker colour covers, by count. */
  readonly calmestFace: number;
  readonly byKind: ReadonlyMap<string, readonly [number, number]>;
}

export function measure(state: EtoState): Mixing {
  const { model } = state;
  const meter = new ChunkMeter(model.group);
  const labels = Array.from({ length: model.surface }, (_, i) => meter.label(state.matrix(i)));
  const byKind = new Map<string, [number, number]>();
  let kept = 0;
  const pairs = neighbours(model);
  for (const p of pairs) {
    const row = byKind.get(p.kind) ?? [0, 0];
    const together = state.orients[p.a] === state.orients[p.b];
    if (together) kept++;
    byKind.set(p.kind, [row[0] + (together ? 1 : 0), row[1] + 1]);
  }
  let worst = { kind: '', share: 0, of: 0 };
  for (const [kind, [k, n]] of byKind) if (k / n > worst.share) worst = { kind, share: k / n, of: n };
  // Colours seen in each of the solved face directions (a jumbled piece counts where it faces most nearly).
  const seen = model.faces.map(() => new Map<number, number>());
  for (let i = 0; i < model.surface; i++) {
    const m = state.matrix(i);
    for (const s of model.pieces[i].stickers) {
      const n = [0, 3, 6].map((r) => m[r] * s.normal[0] + m[r + 1] * s.normal[1] + m[r + 2] * s.normal[2]);
      let f = 0;
      let best = -2;
      model.faces.forEach((p, j) => {
        const d = p.n[0] * n[0] + p.n[1] * n[1] + p.n[2] * n[2];
        if (d > best) [best, f] = [d, j];
      });
      seen[f].set(s.face, (seen[f].get(s.face) ?? 0) + 1);
    }
  }
  const calm = seen.map((m) => (m.size ? Math.max(...m.values()) / [...m.values()].reduce((a, b) => a + b, 0) : 0));
  return { chunk: chunkSizes(labels)[0] / labels.length, together: kept / pairs.length, worstPair: worst, calmestFace: Math.max(...calm), byKind };
}

/**
 * The side that kept its shape best: the share of its stickers that are on pieces out of shape. 0 = a whole face.
 * Small chunks alone do not rule that out (measure's `calmestFace` looks at colours only).
 */
export function calmestSide(state: EtoState): number {
  const { model } = state;
  const all = model.faces.map(() => 0);
  const out = model.faces.map(() => 0);
  for (let i = 0; i < model.surface; i++) {
    const m = state.matrix(i);
    const isOut = state.flush(i).includes(-1);
    for (const s of model.pieces[i].stickers) {
      const cos = model.faces.map((f) => dot(f.n, mat3Vec(m, s.normal)));
      const side = cos.indexOf(Math.max(...cos));
      all[side]++;
      if (isOut) out[side]++;
    }
  }
  return Math.min(...out.map((n, f) => (all[f] ? n / all[f] : 1)));
}
