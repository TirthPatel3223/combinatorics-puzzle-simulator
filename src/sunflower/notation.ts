/**
 * Parse and format LanLan Sunflower Cube notation.
 *
 * Axis names (24 edge-pairs named `<Edge><Corner>`):
 *   Top 8: UFR, UFL, URF, URB, UBR, UBL, ULF, ULB
 *   Mid 8: FRU, FRD, FLU, FLD, BRU, BRD, BLU, BLD
 *   Bot 8: DFR, DFL, DRF, DRB, DBR, DBL, DLF, DLB
 *
 * Modifiers:
 *   - optional stop index: 1 (default shallow ~62.8°, omitted), 2 (deep ~148.6°), 3..5, or *
 *   - optional prime `'` for counter-clockwise (default is clockwise looking from outside)
 *   - grouping & repeat syntax: `(A B) X 3`, `[A, B]'`
 */

import { ALIGN_TOL } from './config';
import { AXIS_NAMES } from './geometry';
import type { Stop, SunflowerState, Turn, TurnDir } from './state';

/** Standard stop angles (radians): ~62.80° (shallow) and ~148.60° (deep). */
export const SHALLOW_RAD = 1.096057;
export const DEEP_RAD = 2.593564;
const STOP_MATCH_TOL = 0.08;

const isShallowStop = (s: Stop) => Math.abs(s.angle - SHALLOW_RAD) < STOP_MATCH_TOL;
const isDeepStop = (s: Stop) => Math.abs(s.angle - DEEP_RAD) < STOP_MATCH_TOL;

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
      const tok = /^([A-Za-z]{3})([12345]|\*)?(')?/.exec(cleaned.slice(pos));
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
export function resolveMove(state: SunflowerState, move: Move): Turn | null {
  if (!state.canTurn(move.axis)) return null;
  const stops = state.stops(move.axis, move.dir);
  if (stops.length === 0) return null;
  if (move.stop.kind === 'star') {
    const extra = stops.find((s) => !isShallowStop(s) && !isDeepStop(s));
    return (extra ?? stops[0]).turn;
  }
  if (move.stop.index === 1) {
    return stops.find(isShallowStop)?.turn ?? null;
  }
  if (move.stop.index === 2) {
    return stops.find(isDeepStop)?.turn ?? null;
  }
  const extras = stops.filter((s) => !isShallowStop(s) && !isDeepStop(s));
  const idx = move.stop.index - 3;
  return idx >= 0 && idx < extras.length ? extras[idx].turn : null;
}

/** Name a `Turn` executed from `state` in the given turn direction. */
export function nameTurn(state: SunflowerState, turn: Turn, preferredDir?: TurnDir): Move {
  const dir: TurnDir = preferredDir ?? (turn.angle > 0 ? 1 : -1);
  const mag = Math.abs(turn.angle);
  const stops = state.stops(turn.axis, dir);
  let best: Stop | null = null;
  let bestDiff = Infinity;
  for (const st of stops) {
    const d = Math.abs(st.angle - mag);
    if (d < bestDiff) {
      bestDiff = d;
      best = st;
    }
  }
  if (best && bestDiff < ALIGN_TOL * 10) {
    if (isShallowStop(best)) return { axis: turn.axis, stop: { kind: 'index', index: 1 }, dir };
    if (isDeepStop(best)) return { axis: turn.axis, stop: { kind: 'index', index: 2 }, dir };
    const extras = stops.filter((s) => !isShallowStop(s) && !isDeepStop(s));
    const idx = extras.indexOf(best);
    if (idx >= 0) return { axis: turn.axis, stop: { kind: 'index', index: 3 + idx }, dir };
  }
  return { axis: turn.axis, stop: { kind: 'star' }, dir };
}
