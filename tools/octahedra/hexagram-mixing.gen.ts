/**
 * How well a random-turn scramble of the LimCube Hexagram Octahedron mixes, by kind of piece and by kind of
 * neighbouring pair, against its length.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts hexagram-mixing
 */
import { it } from 'vitest';
import { measure, pieceKinds } from '../../src/octahedra/mixing';
import { octaModel } from '../../src/octahedra/pieces';
import { defaultScramble, generateScramble } from '../../src/octahedra/scramble';
import { hexagramMixing } from './hexagram-measure';

it('measures the hexagram scramble', () => {
  const model = octaModel('limcube-hexagram-octahedron');
  const kinds = pieceKinds(model);
  const seeds = Array.from({ length: 200 }, (_, i) => 1000 + i);
  console.log('kinds', [...new Set(kinds)].map((k) => {
    const i = kinds.indexOf(k);
    return `${k}: ${kinds.filter((x) => x === k).length} pieces, ${model.pieces[i].stickers.length} stickers`;
  }).join('; '));
  for (const turns of [10, 20, 30, 40, 50, 60, 80, 120, 300]) {
    const t: Record<string, number> = {};
    const add = (k: string, v: number) => (t[k] = (t[k] ?? 0) + v / seeds.length);
    for (const seed of seeds) {
      const { state } = generateScramble(model, seed, { ...defaultScramble(model), turns });
      const m = hexagramMixing(state);
      for (const [k, v] of Object.entries(m.home)) add(`home ${k}`, v);
      for (const [k, v] of Object.entries(m.colour)) add(`colour ${k}`, v);
      const x = measure(state);
      for (const [k, [kept, of]] of x.byKind) add(`pair ${k}`, kept / of);
      add('chunk', x.chunk);
      add('calmest face', x.calmestFace);
    }
    console.log(turns, Object.entries(t).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' | '));
  }
});
