/**
 * How turns are written. A layer is named by its side, face or corner; `2F` is the layer under `F`.
 *
 *   - `U` = one plain turn clockwise seen from outside, `U'` the other way, `U2` two
 *   - `UF+` / `UF-` on the jumbling puzzles = clockwise / anticlockwise to the next angle where a neighbour's cut lines up,
 *     `UF2+` = to the second one
 *
 * Brackets, inverses and repeats work: `(U F) x 3`, `[U F]'`.
 */

import { cycleOf } from './spec';
import type { State, Turn, TurnDir } from './state';

export interface Move {
  readonly grip: number;
  /** Plain turns (1, 2, ...), or 0 for a turn to a stop. */
  readonly steps: number;
  /** Which stop, from 1. */
  readonly stop: number;
  /** -1 clockwise, 1 anticlockwise. */
  readonly dir: TurnDir;
}

/** Any puzzle whose turns are written this way. */
export interface Named {
  readonly spec: { readonly grips: readonly { readonly name: string; readonly degrees: number; readonly cycle?: number; /** On a thread a full turn does not lead back, and half a turn is not the same both ways. */ readonly rise?: number }[]; readonly jumbles?: boolean };
}

const TAU = 2 * Math.PI;

export function formatMove(model: Named, m: Move): string {
  const g = model.spec.grips[m.grip];
  const { name } = g;
  if (!m.steps) return `${name}${m.stop > 1 ? m.stop : ''}${m.dir < 0 ? '+' : '-'}`;
  return `${name}${m.steps > 1 ? m.steps : ''}${m.dir > 0 && (g.rise || 2 * m.steps !== cycleOf(g)) ? "'" : ''}`;
}

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 });

export function parseSequence(model: Named, input: string): Move[] {
  const text = input.replace(/[′’]/g, "'").replace(/−/g, '-');
  const { grips, jumbles } = model.spec;
  const names = grips.map((g) => g.name).sort((a, b) => b.length - a.length);
  const token = new RegExp(`^(${names.join('|')})(?:(\\d{1,2})?([+-])|(\\d{1,2})?(')?)`);
  let pos = 0;
  const skip = () => {
    while (/[\s,]/.test(text[pos] ?? '')) pos++;
  };
  const block = (close?: string): Move[] => {
    const seq: Move[] = [];
    for (skip(); pos < text.length; skip()) {
      const ch = text[pos];
      if (ch === close) {
        pos++;
        return seq;
      }
      if (ch === '(' || ch === '[') {
        pos++;
        let inner = block(ch === '(' ? ')' : ']');
        const tail = /^\s*(')?\s*(?:[xX*]\s*(\d+))?/.exec(text.slice(pos))!;
        pos += tail[0].length;
        if (tail[1]) inner = inner.reverse().map(invertMove);
        for (let r = tail[2] ? Math.min(99, Math.max(1, Number(tail[2]))) : 1; r > 0; r--) seq.push(...inner);
        continue;
      }
      const t = token.exec(text.slice(pos));
      const after = t ? text[pos + t[0].length] : undefined;
      if (!t || (after !== undefined && /[A-Za-z0-9]/.test(after))) throw new Error(`Unexpected text near "${text.slice(pos, pos + 16)}"`);
      pos += t[0].length;
      const grip = grips.findIndex((g) => g.name === t[1]);
      if (t[3]) {
        if (!jumbles) throw new Error(`"${t[0]}": this puzzle has no jumbling stops`);
        seq.push({ grip, steps: 0, stop: Math.max(1, Number(t[2] ?? 1)), dir: t[3] === '+' ? -1 : 1 });
        continue;
      }
      if (!grips[grip].degrees) throw new Error(`Write ${t[1]}+ or ${t[1]}-: this layer turns to stops`);
      if (grips[grip].rise) {
        const steps = Number(t[4] ?? 1);
        if (steps) seq.push({ grip, steps, stop: 0, dir: t[5] ? 1 : -1 });
        continue;
      }
      const n = cycleOf(grips[grip]);
      const k = (Number(t[4] ?? 1) * (t[5] ? -1 : 1) + 10 * n) % n;
      if (k) seq.push(2 * k > n ? { grip, steps: n - k, stop: 0, dir: 1 } : { grip, steps: k, stop: 0, dir: -1 });
    }
    if (close) throw new Error(`Missing "${close}"`);
    return seq;
  };
  return block();
}

/** The turn a move means in a state, or null if it is blocked or there is no such stop. */
export function resolveMove(state: State, m: Move): Turn | null {
  if (!state.canTurn(m.grip)) return null;
  if (m.steps) return m.steps % state.leastSteps(m.grip) || !state.clears(m.grip, -m.dir * m.steps) ? null : state.step(m.grip, -m.dir * m.steps);
  return state.stops(m.grip, m.dir)[m.stop - 1]?.turn ?? null;
}

/** Names a turn made from `state` (call before applying it). */
export function nameTurn(state: State, turn: Turn, dir?: TurnDir): Move {
  const { degrees } = state.model.spec.grips[turn.grip];
  const full = degrees ? (cycleOf(state.model.spec.grips[turn.grip]) * degrees * TAU) / 360 : TAU;
  const signed = turn.angle - full * Math.round(turn.angle / full);
  if (degrees) {
    const k = (signed * 360) / TAU / degrees;
    if (Math.abs(k - Math.round(k)) < 1e-6) return { grip: turn.grip, steps: Math.max(1, Math.abs(Math.round(k))), stop: 0, dir: signed > 0 ? 1 : -1 };
  }
  const way: TurnDir = dir ?? (signed > 0 ? 1 : -1);
  const along = (((way * turn.angle) % TAU) + TAU) % TAU;
  const stops = state.stops(turn.grip, way);
  let best = 0;
  stops.forEach((s, i) => {
    if (Math.abs(s.angle - along) < Math.abs(stops[best].angle - along)) best = i;
  });
  return { grip: turn.grip, steps: 0, stop: best + 1, dir: way };
}
