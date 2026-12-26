import type { OctaModel, Grip } from './pieces';
import type { OctaState, OctaTurn } from './state';

/**
 * Notation, the same for all ten puzzles:
 *   U  R'  F2      one step clockwise (seen from outside), one anticlockwise, two steps
 *   UFR  UF        a hexagon or an edge, named by the faces it lies between, letters in any order
 *   2UFR           the layer behind that cap; Uw  the deep layer together with its wheel; M E S  middle slices
 *   UF+  UF-       (jumbling edges) to the next place where cuts line up, clockwise or anticlockwise
 *   UF+2           to the second such place
 */
export interface Notated {
  readonly grip: number;
  readonly kind: 'step' | 'stop';
  /** Signed steps, or signed number of the stop. */
  readonly count: number;
}

export function notate(model: OctaModel, label: string): Notated | null {
  const m = /^(2?)([UDFBRLMES]+)(w?)(?:([+\-−])([2-9]?)|([2-9]?)(['’]?)|(['’])([2-9]))$/.exec(label);
  if (!m) return null;
  const g = gripNamed(model, m[1], m[2], m[3]);
  if (!g) return null;
  if (m[4]) return g.jumbles ? { grip: g.index, kind: 'stop', count: (m[4] === '+' ? 1 : -1) * Number(m[5] || 1) } : null;
  const n = Number(m[6] || m[9] || 1);
  return { grip: g.index, kind: 'step', count: m[7] || m[8] ? -n : n };
}

function gripNamed(model: OctaModel, two: string, letters: string, wide: string): Grip | undefined {
  const at = (c: string) => 'UDFBRL'.indexOf(c);
  const name = letters.length > 1 ? [...letters].sort((a, b) => at(a) - at(b)).join('') : letters;
  return model.gripById.get(two + name + wide);
}

export type Resolved = { readonly ok: true; readonly turn: OctaTurn } | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

/** The exact turn a written move means in this state. */
export function resolveTurn(state: OctaState, n: Notated): Resolved {
  const g = state.model.grips[n.grip];
  const check = state.check(n.grip);
  if (!check.ok) return { ok: false, reason: `${g.id} is blocked`, blockers: check.blockers };
  if (n.kind === 'step') return { ok: true, turn: state.stepTurn(n.grip, n.count) };
  const stops = state.stops(n.grip, n.count > 0 ? 1 : -1);
  const stop = stops[Math.abs(n.count) - 1];
  return stop ? { ok: true, turn: stop.turn } : { ok: false, reason: `${g.id} has no such stop`, blockers: [] };
}

/** Reads an algorithm and works out every turn; nothing is applied to `state`. */
export function resolveAlgorithm(state: OctaState, text: string): { readonly turns: OctaTurn[]; readonly error: string | null } {
  const words = text.replace(/[()[\],;]/g, ' ').split(/\s+/).filter(Boolean);
  const at = state.clone();
  const turns: OctaTurn[] = [];
  for (const [i, word] of words.entries()) {
    const n = notate(state.model, word);
    if (!n || n.count === 0) return { turns: [], error: `"${word}" is not a move of this puzzle.` };
    const r = resolveTurn(at, n);
    if (!r.ok) return { turns: [], error: `Move ${i + 1} (${word}): ${r.reason}.` };
    at.apply(r.turn);
    turns.push(r.turn);
  }
  return { turns, error: null };
}
