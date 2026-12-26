/**
 * How well a scramble of the LanLan 4x4 Octahedron mixes, for each kind of piece and of neighbouring pair on its own.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts lanlan4.mix
 */
import { it } from 'vitest';
import { neighbours, pieceKinds } from '../../src/octahedra/mixing';
import { octaModel } from '../../src/octahedra/pieces';
import { generateScramble } from '../../src/octahedra/scramble';
import { dot, mat3Vec } from '../../src/puzzle/vec';

const SEEDS = 300;

it('mixing by scramble length', () => {
  const model = octaModel('lanlan-4x4-octahedron');
  const kinds = pieceKinds(model);
  const pairs = neighbours(model);
  const names = [...new Set(kinds)];
  const pairNames = [...new Set(pairs.map((p) => p.kind))].sort();
  const count = (k: string) => kinds.filter((x) => x === k).length;
  console.log('kinds', names.map((k) => `${k}: ${count(k)} pieces`).join(', '), '| pairs', pairNames.map((k) => `${k} x${pairs.filter((p) => p.kind === k).length}`).join(', '));
  for (const turns of [10, 20, 30, 40, 50, 60, 80, 120, 300]) {
    const home = new Map<string, number>();
    const together = new Map<string, number>();
    const alike = new Map<string, number>();
    let calm = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { state } = generateScramble(model, seed, { turns, combos: 0, jumble: 0 });
      // The face each piece's one sticker shows on now.
      const at = Array.from({ length: model.surface }, (_, i) => {
        const n = mat3Vec(state.matrix(i), model.pieces[i].stickers[0].normal);
        return model.faces.findIndex((f) => dot(f.n, n) > 1 - 1e-6);
      });
      const colour = (i: number) => model.pieces[i].stickers[0].face;
      for (let i = 0; i < model.surface; i++) if (at[i] === colour(i)) home.set(kinds[i], (home.get(kinds[i]) ?? 0) + 1);
      // Neighbours in the solved puzzle that are still in one frame.
      for (const p of pairs) if (state.orients[p.a] === state.orients[p.b]) together.set(p.kind, (together.get(p.kind) ?? 0) + 1);
      // What is seen: neighbouring places that show the same colour.
      const place = Array.from({ length: model.surface }, (_, i) => {
        const c = mat3Vec(state.matrix(i), model.pieces[i].centroid);
        return model.pieces.findIndex((q) => Math.hypot(q.centroid[0] - c[0], q.centroid[1] - c[1], q.centroid[2] - c[2]) < 1e-5);
      });
      const inPlace = new Array<number>(model.surface);
      place.forEach((slot, i) => (inPlace[slot] = colour(i)));
      for (const p of pairs) if (inPlace[p.a] === inPlace[p.b]) alike.set(p.kind, (alike.get(p.kind) ?? 0) + 1);
      // The largest share of one colour on any face.
      const per = model.faces.map(() => new Map<number, number>());
      for (let i = 0; i < model.surface; i++) per[at[i]].set(colour(i), (per[at[i]].get(colour(i)) ?? 0) + 1);
      calm += Math.max(...per.map((m) => Math.max(...m.values()))) / 7;
    }
    const f = (m: Map<string, number>, k: string, of: number) => ((m.get(k) ?? 0) / (of * SEEDS)).toFixed(3);
    console.log(
      `${String(turns).padStart(3)} turns | on home face ${names.map((k) => f(home, k, count(k))).join(' ')}` +
        ` | still together ${pairNames.map((k) => f(together, k, pairs.filter((p) => p.kind === k).length)).join(' ')}` +
        ` | same colour side by side ${pairNames.map((k) => f(alike, k, pairs.filter((p) => p.kind === k).length)).join(' ')}` +
        ` | most one-colour face ${(calm / SEEDS).toFixed(2)}`,
    );
  }
});
