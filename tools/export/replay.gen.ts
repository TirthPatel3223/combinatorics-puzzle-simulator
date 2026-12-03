/**
 * Replays solutions found by the solving pipeline on this app's own engine.
 *
 * The pipeline writes a JSON list of entries. This is an independent check: the pipeline already replays
 * every solution on the move tables it compiled from this model.
 *
 * Tangram Cube entries, { variant, scramble, solution }, are in the app's notation (scripts/solve.py
 * --replay-json there). Each scramble is applied to a solved puzzle, then the solution; the puzzle must be
 * solved again.
 *
 * Curvy Copter entries, { puzzle: 'curvy-copter' | 'curvy-copter-plus', scramble, solution }, list fixed
 * moves { edge, angle (degrees), cos, sin, name, token, undo } as the shape-graph export defines them
 * (tools/export/partial). Each is applied as an exact turn with the engine's legality check, and it must be
 * what the engine itself would do there: the turn one of the edge's tokens (UF+, UF-, UF) resolves to, or,
 * for a move flagged `undo`, the exact reverse turn the app's undo makes, cleared by turnCheck. Scramble and
 * solution together must leave the puzzle solved by colour. The token form is printed.
 *
 * Run: SOLUTIONS=<path to the JSON> npx vitest run --config tools/export/vitest.config.ts
 * (add `replay` to run this file alone, without the Tangram export).
 */
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CUT_S } from '../../src/config';
import { EDGES, type EdgeName } from '../../src/curvy/geometry';
import { type Notated, resolveTurn } from '../../src/curvy/notation';
import { buildModel } from '../../src/curvy/pieces';
import { CurvyState, type Turn } from '../../src/curvy/state';
import { createModel } from '../../src/puzzle/model';
import { parseAlgorithm } from '../../src/puzzle/moves';
import { PuzzleState } from '../../src/puzzle/state';
import type { VariantId } from '../../src/puzzle/variants';

interface TangramEntry {
  readonly variant: VariantId;
  readonly scramble: string;
  readonly solution: string;
}

interface FixedMove {
  readonly edge: EdgeName;
  readonly angle: number;
  readonly cos: number;
  readonly sin: number;
  readonly name?: string;
  readonly token?: string;
  readonly undo?: boolean;
}

interface CurvyEntry {
  readonly puzzle: 'curvy-copter' | 'curvy-copter-plus';
  readonly scramble: readonly FixedMove[];
  readonly solution: readonly FixedMove[];
}

type Entry = TangramEntry | CurvyEntry;

const path = process.env.SOLUTIONS;

const isCurvy = (e: Entry): e is CurvyEntry => 'puzzle' in e && String(e.puzzle).startsWith('curvy');

function replayTangram(e: TangramEntry, k: number): void {
  const model = createModel(e.variant, CUT_S);
  const scramble = parseAlgorithm(e.scramble, model.variant);
  const solution = parseAlgorithm(e.solution, model.variant);
  if (!scramble.ok || !solution.ok) throw new Error(`entry ${k}: cannot parse the notation`);
  const st = PuzzleState.solved(model);
  st.applyAll(scramble.moves);
  expect(st.isSolved(), `entry ${k}: the scramble leaves the puzzle solved`).toBe(scramble.moves.length === 0);
  st.applyAll(solution.moves);
  expect(st.isSolved(), `entry ${k}: the solution does not solve the scramble`).toBe(true);
}

/** Same rotation about the same edge: the angles agree modulo a full turn. */
function sameRotation(a: number, b: number): boolean {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d < 1e-9 || Math.abs(d - 2 * Math.PI) < 1e-9;
}

/** Play one fixed move with the engine's own checks; returns how a person would write it. */
function playCurvy(st: CurvyState, m: FixedMove, where: string): string {
  if (!EDGES.includes(m.edge)) throw new Error(`${where}: ${m.edge} is not an edge`);
  const angle = (m.angle * Math.PI) / 180;
  const tokens: Notated[] = [
    { edge: m.edge, kind: 'stop', dir: 1 },
    { edge: m.edge, kind: 'stop', dir: -1 },
    { edge: m.edge, kind: 'half', dir: 1 },
  ];
  for (const n of tokens) {
    const r = resolveTurn(st, n);
    if (!r.ok || !sameRotation(r.turn.angle, angle)) continue;
    st.apply(r.turn, true); // the engine's own legality check, again
    return n.kind === 'half' ? n.edge : `${n.edge}${n.dir > 0 ? '+' : '-'}`;
  }
  if (!m.undo) throw new Error(`${where}: ${m.name ?? m.edge} is not what any token of ${m.edge} turns to here`);
  // the exact reverse of a token turn (the app's undo): legal if the engine's turnCheck clears it
  if (!st.turnCheck(m.edge, angle).ok) throw new Error(`${where}: the exact reverse ${m.name ?? m.edge} is blocked`);
  const turn: Turn = { edge: m.edge, angle, c: m.cos, s: m.sin };
  st.apply(turn, true);
  return `${m.edge}${angle > 0 ? '+' : '-'}⁻¹`;
}

function replayCurvy(e: CurvyEntry, k: number): void {
  const model = buildModel(e.puzzle === 'curvy-copter' ? 'cc' : 'plus');
  const st = CurvyState.solved(model);
  const scramble = e.scramble.map((m, i) => playCurvy(st, m, `entry ${k}, scramble move ${i + 1}`));
  if (e.scramble.length) expect(st.isHome(), `entry ${k}: the scramble leaves every piece at home`).toBe(false);
  const solution = e.solution.map((m, i) => playCurvy(st, m, `entry ${k}, solution move ${i + 1}`));
  expect(st.isColourSolved(), `entry ${k}: the solution does not solve the scramble`).toBe(true);
  console.log(`entry ${k} (${e.puzzle}), ${scramble.length} + ${solution.length} moves:\n  scramble ${scramble.join(' ')}\n  solution ${solution.join(' ')}`);
}

it.skipIf(!path)('pipeline solutions solve their scrambles on the 3D engine', () => {
  const entries = JSON.parse(readFileSync(path!, 'utf8')) as Entry[];
  expect(entries.length).toBeGreaterThan(0);
  for (const [k, e] of entries.entries()) {
    if (isCurvy(e)) replayCurvy(e, k);
    else replayTangram(e, k);
  }
  console.log(`replayed ${entries.length} solutions on the 3D engine: all solved`);
});
