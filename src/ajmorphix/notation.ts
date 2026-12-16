/**
 * LanLan AJ Clover Mastermorphix Plus Cube notation (big-cube style).
 *
 * Edges: UF, UR, UB, UL, FR, FL, BR, BL, DF, DR, DB, DL.
 *   - `UF`          = shallow (outer) layer of edge UF, 180°
 *   - `UFw`         = deep turn: both layers of edge UF, 180°
 *   - `UF+` / `UF-` = first jumble stop clockwise / anticlockwise, seen from outside the edge
 *   - `UF2+` / `UF2-` = second jumble stop (a shape-shifted puzzle can have a third: `UF3+`)
 * The same suffixes follow `w` for the deep layer (`UFw+`, `UFw2-`).
 *
 * Brackets and repeats are supported: `(UF URw) X 3`, `[UF+ UR UF-]'`.
 */

import { ALIGN_TOL } from './config';
import { AXIS_NAMES, cutAxis, cutIndex, cutLayer, type Layer } from './geometry';
import type { AjMorphixState, Turn, TurnDir } from './state';

export type Move =
  | { readonly kind: 'half'; readonly cut: number }
  | { readonly kind: 'jumble'; readonly cut: number; readonly index: number; readonly dir: TurnDir };

const AXIS_BY_LOWER = new Map<string, number>(AXIS_NAMES.map((n, i) => [n.toLowerCase(), i]));

export function cutName(cut: number): string {
  return AXIS_NAMES[cutAxis(cut)] + (cutLayer(cut) === 1 ? 'w' : '');
}

export function formatMove(m: Move): string {
  const base = cutName(m.cut);
  if (m.kind === 'half') return base;
  return `${base}${m.index > 1 ? String(m.index) : ''}${m.dir < 0 ? '+' : '-'}`;
}

export function invertMove(m: Move): Move {
  if (m.kind === 'half') return m;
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

      const tok = /^([A-Za-z]{2})(w)?([1-9])?([+\-])?/.exec(cleaned.slice(pos));
      if (!tok) throw new Error(`Unexpected text near "${cleaned.slice(pos, pos + 16)}"`);
      pos += tok[0].length;
      const axis = AXIS_BY_LOWER.get(tok[1].toLowerCase());
      if (axis === undefined) throw new Error(`Unknown edge "${tok[1]}"`);
      const layer: Layer = tok[2] ? 1 : 0;
      const cut = cutIndex(axis, layer);
      const num = tok[3] ? parseInt(tok[3], 10) : undefined;
      const mod = tok[4];
      if (mod) {
        seq.push({ kind: 'jumble', cut, index: num ?? 1, dir: mod === '+' ? -1 : 1 });
      } else {
        if (num && num !== 2) throw new Error(`"${tok[0]}": add + or - for a jumble stop`);
        seq.push({ kind: 'half', cut });
      }
    }
    return seq;
  };

  return parseBlock();
}

/** The turn a parsed move means in `state`, or null if it is blocked or that stop does not exist. */
export function resolveMove(state: AjMorphixState, move: Move): Turn | null {
  if (!state.canTurn(move.cut)) return null;
  if (move.kind === 'half') {
    const half = state.stops(move.cut, -1).find((s) => s.isHalf);
    return half ? half.turn : null;
  }
  const jumbles = state.stops(move.cut, move.dir).filter((s) => !s.isHalf);
  return jumbles[move.index - 1]?.turn ?? null;
}

/** Name a turn made from `state` (call before applying it). */
export function nameTurn(state: AjMorphixState, turn: Turn, preferredDir?: TurnDir): Move {
  const mag = Math.abs(turn.angle);
  if (Math.abs(mag - Math.PI) < ALIGN_TOL * 10) return { kind: 'half', cut: turn.cut };
  const dir: TurnDir = preferredDir ?? (turn.angle > 0 ? 1 : -1);
  const jumbles = state.stops(turn.cut, dir).filter((s) => !s.isHalf);
  const along = ((dir * turn.angle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  let best = 0;
  for (let i = 1; i < jumbles.length; i++) {
    if (Math.abs(jumbles[i].angle - along) < Math.abs(jumbles[best].angle - along)) best = i;
  }
  return { kind: 'jumble', cut: turn.cut, index: best + 1, dir };
}
