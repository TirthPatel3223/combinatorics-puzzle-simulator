/**
 * Clover Octahedron Fragmentation notation. A disc is named by its edge, the vertex it is near first: `UF` is
 * the disc on the edge from U to F that is near U, `FU` the one near F.
 *
 *   - `UF` = half a turn (`UF'` is the same turn, played the other way)
 *   - `UF+` / `UF-` = to the next stop clockwise / anticlockwise, seen from outside: the next angle where a
 *     neighbour's cut lines up, such as 94.5° or 132.7° from solved
 *   - `UF2+`, `UF3-` = to the second, third stop
 *
 * Brackets, inverses and repeats work: `(UF FU) X 3`, `[UF+ UR UF-]'`.
 */

import { AXIS_NAMES } from './geometry';
import { type CloverOctState, type Turn, type TurnDir, halfTurn } from './state';

export interface Move {
  readonly axis: number;
  /** 0 = 120Â°, 1 = the next stop, 2 = the one after it... */
  readonly index: number;
  /** -1 clockwise, 1 anticlockwise. */
  readonly dir: TurnDir;
}

export function formatMove(m: Move): string {
  const name = AXIS_NAMES[m.axis];
  if (m.index === 0) return m.dir < 0 ? name : `${name}'`;
  return `${name}${m.index > 1 ? m.index : ''}${m.dir < 0 ? '+' : '-'}`;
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
  const cleaned = input.replace(/â€²/g, "'").replace(/âˆ’/g, '-');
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

      const tok = /^([UDRLFB]{2})(?:([1-9]\d?)?([+-])|(['\u2019]))?/i.exec(cleaned.slice(pos));
      if (!tok) throw new Error(`Unexpected text near "${cleaned.slice(pos, pos + 16)}"`);
      pos += tok[0].length;
      const axis = AXIS_NAMES.indexOf(tok[1].toUpperCase());
      if (axis < 0) throw new Error(`There is no edge "${tok[1]}"`);
      if (tok[3]) seq.push({ axis, index: tok[2] ? parseInt(tok[2], 10) : 1, dir: tok[3] === '-' ? 1 : -1 });
      else seq.push({ axis, index: 0, dir: tok[4] ? 1 : -1 });
    }
    return seq;
  };

  return parseBlock();
}

/** The turn a parsed move means in `state`, or null if it is blocked or that stop does not exist. */
export function resolveMove(state: CloverOctState, move: Move): Turn | null {
  if (move.index === 0) return state.canTurn(move.axis) ? halfTurn(state.model, move.axis, move.dir) : null;
  return state.stops(move.axis, move.dir)[move.index - 1]?.turn ?? null;
}

const TAU = 2 * Math.PI;

/** Name a turn made from `state` (call before applying it). */
export function nameTurn(state: CloverOctState, turn: Turn, preferredDir?: TurnDir): Move {
  const { axis } = turn;
  const signed = turn.angle - TAU * Math.round(turn.angle / TAU);
  if (Math.abs(Math.abs(signed) - Math.PI) < 1e-6) return { axis, index: 0, dir: preferredDir ?? (turn.angle > 0 ? 1 : -1) };
  const dir: TurnDir = preferredDir ?? (signed > 0 ? 1 : -1);
  const stops = state.stops(axis, dir);
  const along = (((dir * turn.angle) % TAU) + TAU) % TAU;
  let best = 0;
  for (let i = 1; i < stops.length; i++) {
    if (Math.abs(stops[i].angle - along) < Math.abs(stops[best].angle - along)) best = i;
  }
  return { axis, index: best + 1, dir };
}
