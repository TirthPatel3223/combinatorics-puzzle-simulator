/**
 * What a scramble of the Dual Octahedron looks like, by colours alone: a twisted face triangle looks like an
 * untwisted one, so pieces and pairs are judged by what they show, not by their orientations.
 */
import { type OctaModel, octaModel } from '../../src/octahedra/pieces';
import type { OctaState } from '../../src/octahedra/state';
import { type Vec3, distance, mat3Vec } from '../../src/puzzle/vec';

/** A sticker's place on the solved puzzle. */
export interface Slot {
  readonly piece: number;
  readonly face: number;
  readonly at: Vec3;
  readonly verts: readonly Vec3[];
  /** Named by the number of stickers on its piece: corner, edge or triangle. */
  readonly kind: 'corner' | 'edge' | 'triangle';
}

export function slots(model: OctaModel): Slot[] {
  return model.pieces.slice(0, model.surface).flatMap((p) =>
    p.stickers.map((s): Slot => {
      const at = s.verts[0].map((_, i) => s.verts.reduce((a, v) => a + v[i], 0) / s.verts.length) as unknown as Vec3;
      const kind = p.stickers.length === 4 ? 'corner' : p.stickers.length === 2 ? 'edge' : 'triangle';
      return { piece: p.id, face: s.face, at, verts: s.verts, kind };
    }),
  );
}

/** Slots that share a side on one face. */
export function seams(model: OctaModel): [number, number][] {
  const all = slots(model);
  const out: [number, number][] = [];
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      if (all[a].face !== all[b].face) continue;
      if (all[a].verts.filter((v) => all[b].verts.some((w) => distance(v, w) < 1e-6)).length >= 2) out.push([a, b]);
    }
  }
  return out;
}

/** The colour (solved face) now shown in every slot. */
export function colours(state: OctaState): number[] {
  const { model } = state;
  const all = slots(model);
  const out = new Array<number>(all.length).fill(-1);
  for (const s of all) {
    const to = mat3Vec(state.matrix(s.piece), s.at);
    const j = all.findIndex((t) => distance(t.at, to) < 1e-6);
    out[j] = s.face;
  }
  return out;
}

const cache = new WeakMap<OctaModel, { all: Slot[]; pairs: [number, number][] }>();
/** Share of slots showing their own colour, and of seams with one colour on both sides, kind by kind. */
export function seen(state: OctaState): Record<string, number> {
  const model = state.model ?? octaModel('diansheng-dual-octahedron');
  let c = cache.get(model);
  if (!c) cache.set(model, (c = { all: slots(model), pairs: seams(model) }));
  const now = colours(state);
  const count = new Map<string, [number, number]>();
  const add = (key: string, yes: boolean) => {
    const row = count.get(key) ?? [0, 0];
    count.set(key, [row[0] + (yes ? 1 : 0), row[1] + 1]);
  };
  c.all.forEach((s, i) => add(`home:${s.kind}`, now[i] === s.face));
  for (const [a, b] of c.pairs) add(`same:${[c.all[a].kind, c.all[b].kind].sort().join('-')}`, now[a] === now[b]);
  return Object.fromEntries([...count].sort().map(([k, [y, n]]) => [k, y / n]));
}
