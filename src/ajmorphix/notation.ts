/**
 * AJ Clover Mastermorphix Plus notation.
 *
 * A disc is named by its face and the face it lies beside, using the colours of the fixed corners:
 * `GR` is the disc on the green face beside red.
 *   - `GR+` / `GR-` = to the next stop clockwise / anticlockwise, seen from outside
 *   - `GR2+`, `GR3-` = to the second, third stop
 * `GR` on its own means `GR+`. Brackets, inverses and repeats work: `(GR+ RG2-) X 3`, `[GR+ BY-]'`.
 */

import { AXIS_NAMES } from './geometry';
import type { AjMorphixState, Turn, TurnDir } from './state';

export interface Move {
  readonly axis: number;
  /** 1 = the next stop, 2 = the one after it... */
  readonly index: number;
  /** -1 clockwise (`+`), 1 anticlockwise (`-`). */
  readonly dir: TurnDir;
}

const AXIS_BY_LOWER = new Map<string, number>(AXIS_NAMES.map((n, i) => [n.toLowerCase(), i]));

export function formatMove(m: Move): string {
  return `${AXIS_NAMES[m.axis]}${m.index > 1 ? m.index : ''}${m.dir < 0 ? '+' : '-'}`;
}

/**
 * The same stop count the other way. It undoes the move wherever the way back has as many stops, which
 * a jumbled puzzle does not promise; undo itself uses the exact angle instead.
 */
export function invertMove(m: Move): Move {
  return { ...m, dir: m.dir > 0 ? -1 : 1 };
}

/** Parse a move sequence with brackets, inverses and repeat counts. */
export function parseSequence(input: string): Move[] {
  const cleaned = input.replace(/′/g, "'").replace(/−/g, '-');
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
        pos++;
        let inner = parseBlock(ch === '(' ? ')' : ']');
        skipWs();
        let invert = false;
        let reps = 1;
        if (cleaned[pos] === "'") {
          invert = true;
          pos++;
        }
        skipWs();
        const mul = /^[xX*]\s*(\d+)/.exec(cleaned.slice(pos));
        if (mul) {
          reps = Math.max(1, parseInt(mul[1], 10));
          pos += mul[0].length;
        }
        if (cleaned[pos] === "'" && !invert) {
          invert = true;
          pos++;
        }
        if (invert) inner = [...inner].reverse().map(invertMove);
        for (let r = 0; r < reps; r++) seq.push(...inner);
        continue;
      }

      const tok = /^([A-Za-z]{2})([1-9])?([+\-])?/.exec(cleaned.slice(pos));
      if (!tok) throw new Error(`Unexpected text near "${cleaned.slice(pos, pos + 16)}"`);
      pos += tok[0].length;
      const axis = AXIS_BY_LOWER.get(tok[1].toLowerCase());
      if (axis === undefined) throw new Error(`Unknown disc "${tok[1]}"`);
      seq.push({ axis, index: tok[2] ? parseInt(tok[2], 10) : 1, dir: tok[3] === '-' ? 1 : -1 });
    }
    return seq;
  };

  return parseBlock();
}

/** The turn a parsed move means in `state`, or null if it is blocked or that stop does not exist. */
export function resolveMove(state: AjMorphixState, move: Move): Turn | null {
  return state.stops(move.axis, move.dir)[move.index - 1]?.turn ?? null;
}

/** Name a turn made from `state` (call before applying it). */
export function nameTurn(state: AjMorphixState, turn: Turn, preferredDir?: TurnDir): Move {
  const dir: TurnDir = preferredDir ?? (turn.angle > 0 ? 1 : -1);
  const stops = state.stops(turn.axis, dir);
  const along = ((dir * turn.angle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  let best = 0;
  for (let i = 1; i < stops.length; i++) {
    if (Math.abs(stops[i].angle - along) < Math.abs(stops[best].angle - along)) best = i;
  }
  return { axis: turn.axis, index: best + 1, dir };
}
