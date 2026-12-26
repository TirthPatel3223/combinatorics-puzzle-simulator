import { ChunkMeter, chunkSizes } from '../puzzle/jumble';
import { type Vec3, distance, dot, mat3Vec } from '../puzzle/vec';
import type { TetraModel } from './pieces';
import { FACE_NORMALS } from './directions';
import type { TetraState } from './state';

/** Two pieces that touch along an edge or face when solved, and the kind of pair they are. */
interface Pair {
  readonly a: number;
  readonly b: number;
  readonly kind: string;
}

/** One letter per piece for its kind. */
export function pieceKinds(model: TetraModel): string[] {
  const keys = model.pieces.slice(0, model.surface).map((p) => p.kind);
  const names = [...new Set(keys)];
  return keys.map((k) => String.fromCharCode(65 + names.indexOf(k)));
}

const cache = new WeakMap<TetraModel, Pair[]>();
export function neighbours(model: TetraModel): readonly Pair[] {
  let out = cache.get(model);
  if (out) return out;
  const kinds = pieceKinds(model);
  out = [];
  for (let a = 0; a < model.surface; a++) {
    for (let b = a + 1; b < model.surface; b++) {
      const [pa, pb] = [model.pieces[a], model.pieces[b]];
      if (!pa.atom || !pb.atom) {
        // Round pieces: neighbours when tiles touch.
        const touch = pa.touch?.has(b) ?? false;
        if (touch) out.push({ a, b, kind: [kinds[a], kinds[b]].sort().join('') });
        continue;
      }
      const near = pa.atom.vertices.filter((v) => pb.atom!.vertices.some((w) => distance(v, w) < 1e-6));
      // Two shared corners make an edge; count it only if both lie on the outside.
      const outer = near.filter((v) => model.pieces[a].stickers.some((s) => s.verts.some((w) => distance(v, w) < 1e-6)));
      if (outer.length >= 2) out.push({ a, b, kind: [kinds[a], kinds[b]].sort().join('') });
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

export function measure(state: TetraState): Mixing {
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
  const faces = model.spec.round?.faces ?? FACE_NORMALS;
  const nearest = (n: Vec3) => faces.reduce((best, f, i) => (dot(f, n) > dot(faces[best], n) + 1e-9 ? i : best), 0);
  const seen = faces.map(() => new Map<number, number>());
  for (let i = 0; i < model.surface; i++) {
    const m = state.matrix(i);
    for (const s of model.pieces[i].stickers) {
      const f = nearest(mat3Vec(m, s.normal));
      for (const part of s.parts) seen[f].set(part.colour, (seen[f].get(part.colour) ?? 0) + 1);
    }
  }
  const calm = seen.map((m) => (m.size ? Math.max(...m.values()) / [...m.values()].reduce((a, b) => a + b, 0) : 0));
  return { chunk: chunkSizes(labels)[0] / labels.length, together: kept / pairs.length, worstPair: worst, calmestFace: Math.max(...calm), byKind };
}
