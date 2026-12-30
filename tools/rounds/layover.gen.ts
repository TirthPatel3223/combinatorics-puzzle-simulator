/**
 * Writes the app's final meshes for tools/assorted/lay.py: fit-out/assorted/mesh/<id>.json. `wrong` is the same puzzle with its
 * cuts moved by 0.05: the pieces of a circle grow about its middle, the balls of the UFO stand farther out. For VeryPuzzle's flat
 * puzzles the cutting circles are larger, the flakes of the Snow Mystery stand farther out, and so do the five-pointed corners of the
 * Super Star. `poses`: where the pieces are on photos of a turned puzzle.
 *   npx vitest run --config tools/rounds/vitest.config.ts tools/rounds/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ROUNDS, type RoundId } from '../../src/rounds/ids';
import { CIRCLE } from '../../src/rounds/puzzles/circles';
import { CROSSING_OF } from '../../src/rounds/puzzles/arecibo';
import { EIGHTHS, RING, ballAt } from '../../src/rounds/puzzles/ufo';
import type { Tile } from '../../src/rounds/puzzles/flat';
import { HEX_TILES, dome } from '../../src/rounds/puzzles/hexshaper';
import { outwards } from '../../src/rounds/puzzles/snow';
import { STARS } from '../../src/rounds/puzzles/superstar';
import { buildParts } from '../../src/rounds/render/csg';
import { ringPiece } from '../../src/rounds/render/rings';
import { PRINTS, type PrintId } from '../../src/rounds/puzzles/rings';
import { buildCrossing } from '../../src/rounds/render/crossing';
import { FLAT_FOOT, FLAT_TOP, flatPiece } from '../../src/rounds/render/flat';
import type { BuiltPart } from '../../src/rounds/render/mesh';
import { type Mat3, type Vec3, add, axisAngleMat3, dot, mat3Mul, mat3Vec, normalize, scale, sub } from '../../src/puzzle/vec';
import { specOf } from '../../src/rounds/specs';

/** Turns that lead from the solved puzzle to what a photo shows: grip and degrees clockwise. */
const TURNED: Record<string, Record<string, [string, number][]>> = {
  'verypuzzle-mini-geranium': { shop: [['B', 75]] },
  'verypuzzle-pocket-geranium': { shop: [['C', -40], ['A', -20]] },
  'verypuzzle-geranium': { shop: [['B', -11]] },
  'verypuzzle-hex-shaper': { turned: [['C', -120]] },
  'verypuzzle-snow-mystery': { half: [['L', 30]] },
  // Lifted by 2 mm in every 60°; `flat` is the same without, `one` with 1 mm, as the shops say.
  'oskar-screw-enigma': { two: [['R', -300]], three: [['R', -300], ['L', -120]] },
};
const posesOf = (id: RoundId) => Object.fromEntries(Object.entries(TURNED[id] ?? {}).map(([name, turns]) => {
  const { parts, grips } = specOf(id);
  const now = parts.map(({ center }) => ({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1] as Mat3, t: [0, 0, 0] as Vec3, c: center }));
  for (const [grip, degrees] of turns) {
    const { axis, at, holds, rise = 0, degrees: step } = grips.find((g) => g.name === grip)!;
    const m = axisAngleMat3(axis, (-degrees * Math.PI) / 180);
    for (const p of now) if (holds(p.c)) Object.assign(p, { m: mat3Mul(m, p.m), t: add(add(mat3Vec(m, sub(p.t, at)), at), scale(axis, (rise * degrees) / step)), c: add(mat3Vec(m, sub(p.c, at)), at) });
  }
  return [name, now.map(({ m, t }) => [...m, ...t])];
}));

const OUT = 'fit-out/assorted/mesh';
mkdirSync(OUT, { recursive: true });
it.each(ROUNDS.map((p) => [p.id] as const))('%s', async (id) => {
  const { parts, colors } = specOf(id);
  let built = await buildParts(id, async () => {
    const wasm = await Module();
    wasm.setup();
    return wasm;
  });
  // One looks through the Algol's sheets.
  if (id === 'verypuzzle-algol') built = built.slice(0, parts.length);
  const dump = (move: (p: number[], part: number) => number[], from: readonly BuiltPart[] = built) => from.map((b, k) => ({
    p: Array.from({ length: b.positions.length / 3 }, (_, i) => move([...b.positions.slice(3 * i, 3 * i + 3)], k)).flat().map((x) => +x.toFixed(4)),
    i: Array.from(b.indices),
    c: Array.from(b.paint),
  }));
  const larger = (t: Tile): Tile => ({ ...t, walls: t.walls.map((w) => ({ ...w, r: 1.05 })) });
  const FIFTH = Math.cos((20 * Math.PI) / 180);
  const own = (() => {
    if (id in PRINTS) return dump((p) => p, [...(parts as readonly Tile[]).map((t) => ringPiece({ ...t, walls: t.walls.map((w) => ({ ...w, r: 1.05 * (w.r ?? 1) })) }, PRINTS[id as PrintId].half, colors.length / 2)), ...built.slice(parts.length)]);
    // The two circles 5% closer together: every piece moves in, the frame stays.
    if (id === 'oskar-screw-enigma') return dump((p, k) => (k < parts.length ? [p[0] * 0.95, p[1], p[2]] : p));
    if (id === 'verypuzzle-snow-mystery') return dump((p, k) => (k < 12 ? add(p as unknown as Vec3, scale(outwards(k % 6), 0.05)) as unknown as number[] : p));
    if (id === 'verypuzzle-super-star') return dump((p) => {
      const at = p as unknown as Vec3;
      const near = STARS.slice(0, 12).reduce((a, b) => (dot(b.dir, at) > dot(a.dir, at) ? b : a));
      return add(at, scale(near.dir, 0.05 * Math.max(0, (dot(normalize(at), near.dir) - FIFTH) / (1 - FIFTH)))) as unknown as number[];
    });
    if (id === 'verypuzzle-hex-shaper') return dump((p) => p, [...HEX_TILES.map((t) => flatPiece(larger(t), dome, () => 0, true)), ...built.slice(HEX_TILES.length)]);
    if (id in CROSSING_OF) return dump((p) => p, buildCrossing(CROSSING_OF[id as keyof typeof CROSSING_OF], parts as readonly Tile[], colors.length, (t) => (t.housing ? t : larger(t))).slice(0, built.length));
    if ('walls' in parts[0] && id.startsWith('very')) return dump((p) => p, [...(parts as readonly Tile[]).map((t) => flatPiece(larger(t), FLAT_TOP, FLAT_FOOT)), ...built.slice(parts.length)]);
    return null;
  })();
  const wrong = own ?? dump((p, k) => {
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
  writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ poses: posesOf(id), names: kinds, group: [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 1, 0, 0, 0, -1]], colors, kinds: built.map((_, k) => (k < parts.length ? kinds.indexOf(parts[k].kind) : kinds.length)), right: dump((p) => p), wrong }));
});
