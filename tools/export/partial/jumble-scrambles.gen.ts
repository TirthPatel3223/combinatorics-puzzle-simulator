/**
 * Scrambles of the jumbling puzzles, made by each app's own generator with its default options (what the Scramble button plays),
 * as test states for the solver in Cube_Solving_Pipeline. One format for every puzzle; a new one needs an entry in PUZZLES.
 *
 * `sources` holds the sha256 of every file the scrambles depend on (line endings made "\n"). The solver compares them with the
 * checkout and refuses scrambles whose generator has changed since, so a result can not be about scrambles the app no longer makes.
 *
 * For each scramble: its seed, its moves as [axis name, cos, sin], and every piece's kind and final rotation from the unmodified
 * engine (row-major). Several processes can write parts of one set (different seeds and files). Run (Git Bash):
 *   VARIANT=skewby-copter-plus JUMBLE_SCRAMBLES=50 SCRAMBLE_SEED=3026 SCRAMBLE_FILE=part0.json \
 *     npx vitest run --config tools/export/partial/vitest.config.ts jumble-scrambles
 * Output: tools/export/out/partial/<variant>/scrambles/<SCRAMBLE_FILE>
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { buildModel as buildCurvy } from '../../../src/curvy/pieces';
import { defaultScramble, generateCurvyScramble } from '../../../src/curvy/scramble';
import { mulberry32 } from '../../../src/puzzle/moves';
import { buildModel as buildSkewby } from '../../../src/skewbycopter/pieces';
import { DEFAULT_SCRAMBLE, generateScramble } from '../../../src/skewbycopter/scramble';
import { SkewbyState } from '../../../src/skewbycopter/state';

type Move = readonly [string, number, number];
interface Made {
  readonly moves: readonly Move[];
  readonly final: readonly (readonly number[])[];
}
interface Puzzle {
  /** Its folder in src/. */
  readonly folder: string;
  readonly options: unknown;
  readonly kinds: readonly number[];
  make(rng: () => number): Made;
}

const PUZZLES: Record<string, () => Puzzle> = {
  'skewby-copter-plus': () => {
    const model = buildSkewby();
    return {
      folder: 'skewbycopter',
      options: DEFAULT_SCRAMBLE,
      kinds: model.pieces.map((p) => p.shape),
      make: (rng) => {
        const turns = generateScramble(model, rng).turns;
        const state = SkewbyState.solved(model);
        for (const t of turns) state.apply(t);
        return { moves: turns.map((t) => [t.turn, t.c, t.s] as const), final: model.pieces.map((_, i) => [...state.matrix(i)]) };
      },
    };
  },
  'curvy-copter-plus': () => {
    const model = buildCurvy('plus');
    const options = defaultScramble(model);
    return {
      folder: 'curvy',
      options,
      kinds: model.pieces.map((p) => p.shape),
      make: (rng) => {
        const s = generateCurvyScramble(model, rng, options);
        return { moves: s.turns.map((t) => [t.edge, t.c, t.s] as const), final: model.pieces.map((_, i) => [...s.state.matrix(i)]) };
      },
    };
  },
};

const ROOT = join(__dirname, '..', '..', '..');
/** The app and its settings only show the puzzle; everything else in its folder can change a scramble. */
const SHOWN_ONLY = new Set(['app.ts', 'config.ts', 'samples.ts']);

function sources(folder: string): Record<string, string> {
  const own = readdirSync(join(ROOT, 'src', folder)).filter((f) => f.endsWith('.ts') && !SHOWN_ONLY.has(f));
  const files = [...own.map((f) => `src/${folder}/${f}`), 'src/puzzle/jumble.ts', 'src/puzzle/moves.ts', 'src/puzzle/vec.ts'];
  return Object.fromEntries(files.sort().map((f) => {
    const text = readFileSync(join(ROOT, f), 'utf8').replaceAll('\r\n', '\n');
    return [f, createHash('sha256').update(text, 'utf8').digest('hex')];
  }));
}

const COUNT = Number(process.env.JUMBLE_SCRAMBLES ?? 0);
const SEED = Number(process.env.SCRAMBLE_SEED ?? 3026);

it.skipIf(!COUNT)('writes scrambles made by an app for the solver tests', () => {
  const variant = process.env.VARIANT ?? '';
  if (!(variant in PUZZLES)) throw new Error(`VARIANT must be one of ${Object.keys(PUZZLES).join(', ')}`);
  const puzzle = PUZZLES[variant]();
  const before = sources(puzzle.folder);
  const scrambles = Array.from({ length: COUNT }, (_, k) => ({ seed: SEED + k, ...puzzle.make(mulberry32(SEED + k)) }));
  const out = join(ROOT, 'tools', 'export', 'out', 'partial', variant, 'scrambles');
  mkdirSync(out, { recursive: true });
  const { options, kinds } = puzzle;
  writeFileSync(join(out, process.env.SCRAMBLE_FILE ?? 'scrambles.json'),
    JSON.stringify({ format: 'jumble-scrambles/1', variant, sources: before, options, kinds, scrambles }) + '\n');
  const lengths = scrambles.map((s) => s.moves.length);
  console.log(`${variant}: ${COUNT} scrambles, ${lengths.reduce((a, b) => a + b, 0) / COUNT} moves on average`);
});
