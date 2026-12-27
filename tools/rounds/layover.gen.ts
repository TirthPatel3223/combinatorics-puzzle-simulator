/**
 * Writes the app's final meshes for tools/assorted/lay.py: fit-out/assorted/mesh/<id>.json. `wrong` is the same puzzle with its
 * cuts moved by 0.05: the pieces of a circle grow about its middle, the balls of the UFO stand farther out.
 *   npx vitest run --config tools/rounds/vitest.config.ts tools/rounds/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ROUNDS } from '../../src/rounds/ids';
import { CIRCLE } from '../../src/rounds/puzzles/circles';
import { EIGHTHS, RING, ballAt } from '../../src/rounds/puzzles/ufo';
import { buildParts } from '../../src/rounds/render/csg';
import { specOf } from '../../src/rounds/specs';

const OUT = 'fit-out/assorted/mesh';
mkdirSync(OUT, { recursive: true });
it.each(ROUNDS.map((p) => [p.id] as const))('%s', async (id) => {
  const { parts, colors } = specOf(id);
  const built = await buildParts(id, async () => {
    const wasm = await Module();
    wasm.setup();
    return wasm;
  });
  const dump = (move: (p: number[], part: number) => number[]) => built.map((b, k) => ({
    p: Array.from({ length: b.positions.length / 3 }, (_, i) => move([...b.positions.slice(3 * i, 3 * i + 3)], k)).flat().map((x) => +x.toFixed(4)),
    i: Array.from(b.indices),
    c: Array.from(b.paint),
  }));
  const wrong = dump((p, k) => {
    if (k >= parts.length || parts[k].housing) return p;
    if (id === 'verypuzzle-seven-star-ufo') {
      const at = ballAt(EIGHTHS[k].ball);
      return p.map((x, i) => x + (0.05 * at[i]) / RING);
    }
    const [x] = parts[k].center;
    if (Math.abs(x) < 0.2) return p;
    const middle = Math.sign(x) * 0.5;
    const by = 1 + 0.05 / CIRCLE;
    return [middle + by * (p[0] - middle), p[1], by * p[2]];
  });
  const kinds = [...new Set(parts.map((p) => p.kind))];
  writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ poses: {}, group: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 1, 0, 0, 0, -1]], colors, kinds: built.map((_, k) => (k < parts.length ? kinds.indexOf(parts[k].kind) : kinds.length)), right: dump((p) => p), wrong }));
});
