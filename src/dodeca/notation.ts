import type { DodecaModel } from './model';
import type { DodecaState, Turn } from './state';

/**
 * Notation:
 *   F  R2  U'      one step clockwise (seen from outside), two steps, one anticlockwise
 *   UF+  UF-       (jumbling puzzles) to the next place where cuts line up, clockwise or anticlockwise
 *   UF+2           to the second such place
 *   U+  U-  U+7    (Megaminx Ball C1) a hexagon on to its next neighbour, 12 degrees, or to the seventh one from here
 * Edges and corners are named after their faces (UF, UFR), circles after their edge or face with a small letter,
 * layers of one face too: Uo its outer half, Ui its inner half, Um the middle layer.
 */
export interface Notated {
  readonly grip: number;
  readonly kind: 'step' | 'stop';
  /** Signed steps, or signed number of the stop. */
  readonly count: number;
}

export function notate(model: DodecaModel, label: string): Notated | null {
  const m = /^([A-Z]+[a-z]?)(?:([+\-−])([2-9]|1\d|)|([2-9]?)(['’]?)|(['’])([2-9]))$/.exec(label);
  if (!m) return null;
  const g = model.gripById.get(m[1]);
  if (!g) return null;
  if (m[2]) return model.spec.jumbles || g.stops ? { grip: g.index, kind: 'stop', count: (m[2] === '+' ? 1 : -1) * Number(m[3] || 1) } : null;
  if (g.order === 1) return null;
  const n = Number(m[4] || m[7] || 1);
  return { grip: g.index, kind: 'step', count: m[5] || m[6] ? -n : n };
}

export type Resolved = { readonly ok: true; readonly turn: Turn } | { readonly ok: false; readonly reason: string };
/** The exact turn a written move means in this state. */
export function resolveTurn(state: DodecaState, n: Notated): Resolved {
  const g = state.model.grips[n.grip];
  if (!state.canTurn(n.grip)) return { ok: false, reason: `${g.id} is blocked` };
  if (n.kind === 'step') {
    const turn = state.stepTurn(n.grip, n.count);
    return state.within(turn) ? { ok: true, turn } : { ok: false, reason: `${g.id} is at its stop` };
  }
  const turn = state.stops(n.grip, n.count > 0 ? 1 : -1)[Math.abs(n.count) - 1];
  return turn ? { ok: true, turn } : { ok: false, reason: `${g.id} has no such stop` };
}

/** Reads an algorithm and works out every turn; nothing is applied to `state`. */
export function resolveAlgorithm(state: DodecaState, text: string): { readonly turns: Turn[]; readonly error: string | null } {
  const words = text.replace(/[()[\],;]/g, ' ').split(/\s+/).filter(Boolean);
  const at = state.clone();
  const turns: Turn[] = [];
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
