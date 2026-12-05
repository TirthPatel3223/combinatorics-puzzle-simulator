/**
 * Scrambles made by the simulator's own scramble generator (`src/curvy/scramble.ts`: PLUS_SCRAMBLE on the Plus,
 * DEFAULT_SCRAMBLE on the Curvy Copter, the recipe the app's Scramble button uses), written as test states for
 * the solver in Cube_Solving_Pipeline. The solver never reads them to learn anything: they are test inputs only.
 *
 * For each scramble: its moves as applied (edge, kind, direction, angle, cos, sin), its text, whether it ends at
 * the cube shape, and the final state's orientation matrix per piece (row-major, the engine's `matrix(i)`). The
 * solver's side replays the moves with its own legality oracle and checks it reaches the same orientations.
 *
 * Run (Git Bash; one variant per run):
 *   SCRAMBLES=100 VARIANT=curvy-copter-plus npx vitest run --config tools/export/partial/vitest.config.ts scrambles
 * Output: tools/export/out/partial/<variant>/scrambles.json (SCRAMBLE_FILE changes the name; SCRAMBLE_SEED the
 * seeds, default 2026).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { buildModel } from '../../../src/curvy/pieces';
import { defaultScramble, generateCurvyScramble } from '../../../src/curvy/scramble';
import { mulberry32 } from '../../../src/puzzle/moves';
import { type CurvyVariant, VARIANTS } from './curvy';

function exportScrambles(variant: CurvyVariant, count: number, seed: number): void {
  const model = buildModel(VARIANTS[variant].model);
  const opts = defaultScramble(model);
  const out = join(__dirname, '..', 'out', 'partial', variant);
  mkdirSync(out, { recursive: true });
  const scrambles = [];
  for (let k = 0; k < count; k++) {
    const s = generateCurvyScramble(model, mulberry32(seed + k), opts);
    const orient: number[][] = [];
    for (let i = 0; i < model.pieces.length; i++) orient.push([...s.state.matrix(i)]);
    scrambles.push({
      seed: seed + k,
      text: s.text,
      moves: s.turns.map((t) => ({ edge: t.edge, kind: t.kind, dir: t.dir, angle: t.angle, c: t.c, s: t.s })),
      cube_shape: s.state.isCubeShape(),
      colour_solved: s.state.isColourSolved(),
      orient,
    });
  }
  const header = {
    format: 'curvy-scrambles/1',
    variant,
    options: opts,
    pieces: model.pieces.length,
    home: model.pieces.map((p) => [...p.home]),
    scrambles,
  };
  writeFileSync(join(out, process.env.SCRAMBLE_FILE ?? 'scrambles.json'), JSON.stringify(header) + '\n');
  const shaped = scrambles.filter((s) => s.cube_shape).length;
  const lens = scrambles.map((s) => s.moves.length);
  console.log(
    `${VARIANTS[variant].title}: ${count} scrambles (${JSON.stringify(opts)}), ${lens.reduce((a, b) => a + b, 0) / count} moves ` +
      `on average (${Math.min(...lens)}..${Math.max(...lens)}), ${shaped} end at the cube shape; written to ${out}`,
  );
}

const variant = process.env.VARIANT as CurvyVariant | undefined;

it.skipIf(!process.env.SCRAMBLES || !variant)('writes scrambles made by the simulator for the solver tests', () => {
  if (!variant || !(variant in VARIANTS)) throw new Error(`VARIANT must be one of ${Object.keys(VARIANTS).join(', ')}`);
  exportScrambles(variant, Number(process.env.SCRAMBLES), Number(process.env.SCRAMBLE_SEED ?? 2026));
});
