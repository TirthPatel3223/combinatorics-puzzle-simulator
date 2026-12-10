/**
 * Parse and format DaYan ShuangFeiYan Cube notation.
 *
 * Axis names:
 *   H corners (60° steps): Ufr, Ubl, Dfl, Dbr
 *   P pentagons (alignment stops): Uf, Ub, Df, Db, Fu, Fd, Bu, Bd, Rf, Rb, Lf, Lb
 *
 * Modifiers:
 *   - optional stop index: 1 (default, omitted), 2, 3, or * (extra stop if present)
 *   - optional prime `'` for counter-clockwise (default is clockwise looking from outside along the axis)
 *   - grouping & repeat syntax identical to the other puzzles: `(A B) X 3`, `[A B]'`
 */

import { AXIS_NAMES } from './geometry';
import { ALIGN_TOL } from './config';
import type { ShuangFeiYanState, Turn, TurnDir } from './state';

export type StopSpec =
  | { readonly kind: 'index'; readonly index: number }
  | { readonly kind: 'star' };

export interface Move {
  readonly axis: number;
  readonly stop: StopSpec;
  readonly dir: TurnDir;
}

const AXIS_BY_LOWER = new Map<string, number>(AXIS_NAMES.map((n, i) => [n.toLowerCase(), i]));

export function formatMove(m: Move): string {
  const base = AXIS_NAMES[m.axis];
  const suf = m.stop.kind === 'star' ? '*' : m.stop.index > 1 ? String(m.stop.index) : '';
  return `${base}${suf}${m.dir > 0 ? "'" : ''}`;
}

/** Expand brackets and repeat counts (`[A B] X 3` / `(A B)'`), then parse tokens. */
export function parseSequence(input: string): Move[] {
  const cleaned = input.replace(/′/g, "'").replace(/✱/g, '*');
  const out: Move[] = [];
  let pos = 0;

  const skipWs = () => {
    while (pos < cleaned.length && /[\s,]/.test(cleaned[pos])) pos++;
  };

  const parseBlock = (close?: string): Move[] => {
    const seq: Move[] = [];
    while (pos < cleaned.length) {
      skipWs();
      if (pos >= cleaned.length) break;
      const ch = cleaned[pos];
      if (ch === close) {
        pos++;
        break;
      }
      if (ch === '(' || ch === '[') {
        const end = ch === '(' ? ')' : ']';
        pos++;
        let inner = parseBlock(end);
        skipWs();
        let invert = false;
        let reps = 1;
        if (cleaned[pos] === "'") {
          invert = true;
          pos++;
        }
        skipWs();
        const mul = /^(?:[xX*]\s*(\d+))/.exec(cleaned.slice(pos));
        if (mul) {
          reps = Math.max(1, parseInt(mul[1], 10));
          pos += mul[0].length;
        }
        if (cleaned[pos] === "'" && !invert) {
          invert = true;
          pos++;
        }
        if (invert) {
          inner = [...inner].reverse().map((m) => ({ ...m, dir: (m.dir > 0 ? -1 : 1) as TurnDir }));
        }
        for (let r = 0; r < reps; r++) seq.push(...inner);
        continue;
      }
      // Match an axis token: 2 or 3 letters + optional stop digit / * + optional '
      const tok = /^([A-Za-z]{2,3})([12345]|\*)?(')?/.exec(cleaned.slice(pos));
      if (!tok) throw new Error(`Unexpected token near "${cleaned.slice(pos, pos + 16)}"`);
      pos += tok[0].length;
      const axis = AXIS_BY_LOWER.get(tok[1].toLowerCase());
      if (axis === undefined) throw new Error(`Unknown axis "${tok[1]}"`);
      const stop: StopSpec =
        tok[2] === '*'
          ? { kind: 'star' }
          : { kind: 'index', index: tok[2] ? parseInt(tok[2], 10) : 1 };
      const dir: TurnDir = tok[3] === "'" ? 1 : -1;
      seq.push({ axis, stop, dir });
    }
    return seq;
  };

  out.push(...parseBlock());
  return out;
}

/** Resolve a parsed `Move` on `state` into an executable `Turn`, or null if blocked / missing stop. */
export function resolveMove(state: ShuangFeiYanState, move: Move): Turn | null {
  if (!state.canTurn(move.axis)) return null;
  const stops = state.stops(move.axis, move.dir);
  if (stops.length === 0) return null;
  if (move.stop.kind === 'star') {
    const extra = stops.find((s) => s.unblocked === 1);
    return (extra ?? stops[0]).turn;
  }
  const idx = move.stop.index - 1;
  return idx >= 0 && idx < stops.length ? stops[idx].turn : null;
}

/** Name a `Turn` executed from `state` in the given turn direction. */
export function nameTurn(state: ShuangFeiYanState, turn: Turn, preferredDir?: TurnDir): Move {
  const dir: TurnDir = preferredDir ?? (turn.angle > 0 ? 1 : -1);
  const mag = Math.abs(turn.angle);
  const stops = state.stops(turn.axis, dir);
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < stops.length; i++) {
    const d = Math.abs(stops[i].angle - mag);
    if (d < bestDiff) {
      bestDiff = d;
      bestIdx = i;
    }
  }
  if (bestDiff < ALIGN_TOL * 10) {
    return { axis: turn.axis, stop: { kind: 'index', index: bestIdx + 1 }, dir };
  }
  return { axis: turn.axis, stop: { kind: 'star' }, dir };
}
