import type { EtoModel } from './pieces';
import type { EtoState, EtoTurn } from './state';

/**
 * Notation, as for the Curvy Copters:
 *   UF         the UF edge turned right over (180 degrees); UF' and UF2 mean the same
 *   UF+  UF-   to the next place where cuts line up, clockwise or anticlockwise (seen from outside)
 *   UF+2       to the second such place
 */
export interface Notated {
  readonly grip: number;
  /** 0 = half turn, otherwise the signed number of the stop. */
  readonly stop: number;
}

export function notate(model: EtoModel, word: string): Notated | null {
  const m = /^([UDFBRL]{2})(?:([+\-−])([2-9]?)|2|['’])?$/.exec(word);
  if (!m) return null;
  const at = (c: string) => 'UDFBRL'.indexOf(c);
  const g = model.gripById.get([...m[1]].sort((a, b) => at(a) - at(b)).join(''));
  if (!g) return null;
  return { grip: g.index, stop: m[2] ? (m[2] === '+' ? 1 : -1) * Number(m[3] || 1) : 0 };
}

export type Resolved = { readonly ok: true; readonly turn: EtoTurn } | { readonly ok: false; readonly reason: string };

/** The exact turn a written move means in this state. */
export function resolveTurn(state: EtoState, n: Notated): Resolved {
  const { id } = state.model.grips[n.grip];
  if (n.stop === 0) {
    const turn = state.halfTurn(n.grip);
    if (turn) return { ok: true, turn };
    return { ok: false, reason: state.canTurn(n.grip) ? `${id} cannot turn right over here` : `${id} is blocked` };
  }
  const stops = state.stops(n.grip, n.stop > 0 ? 1 : -1);
  const stop = stops[Math.abs(n.stop) - 1];
  return stop ? { ok: true, turn: stop.turn } : { ok: false, reason: stops.length || state.canTurn(n.grip) ? `${id} has no such stop here` : `${id} is blocked` };
}

/** Reads an algorithm and works out every turn; nothing is applied to `state`. */
export function resolveAlgorithm(state: EtoState, text: string): { readonly turns: EtoTurn[]; readonly error: string | null } {
  const words = text.replace(/[()[\],;]/g, ' ').split(/\s+/).filter(Boolean);
  const at = state.clone();
  const turns: EtoTurn[] = [];
  for (const [i, word] of words.entries()) {
    const n = notate(state.model, word);
    if (!n) return { turns: [], error: `"${word}" is not a move of this puzzle.` };
    const r = resolveTurn(at, n);
    if (!r.ok) return { turns: [], error: `Move ${i + 1} (${word}): ${r.reason}.` };
    at.apply(r.turn);
    turns.push(r.turn);
  }
  return { turns, error: null };
}
