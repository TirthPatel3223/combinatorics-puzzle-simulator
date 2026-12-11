/**
 * WCA Square-1 notation (regulation 12c): `(x,y)` turns the top x and the bottom y steps of 30°, each
 * clockwise as seen from its own face, and `/` turns the half right of the slice by 180°.
 */

import { type Move, SLASH, type Square1State, turn } from './state';

export function formatMove(m: Move): string {
  return m.kind === 'slash' ? '/' : `(${m.top},${m.bottom})`;
}

/** Neighbouring turns are one turn. Turns that add up to nothing disappear, and so do doubled slashes. */
export function mergeMoves(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (m.kind === 'slash') {
      if (last?.kind === 'slash') out.pop();
      else out.push(m);
      continue;
    }
    let next: Move = m;
    if (last?.kind === 'turn') {
      out.pop();
      next = turn(last.top + m.top, last.bottom + m.bottom);
    }
    if (next.kind === 'turn' && (next.top || next.bottom)) out.push(next);
  }
  return out;
}

export function formatSequence(moves: readonly Move[]): string {
  return mergeMoves(moves).map(formatMove).join(' ');
}

const TOKEN = /\/|\(\s*([+-]?\d+)\s*,\s*([+-]?\d+)\s*\)|([+-]?\d+)\s*,\s*([+-]?\d+)/y;

/** Read `(1,0) / (-3,3) /`; brackets are optional, as in `1,0/-3,3/`. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/−/g, '-').replace(/[\\|]/g, '/');
  const moves: Move[] = [];
  let at = 0;
  while (at < src.length) {
    if (/\s/.test(src[at])) {
      at++;
      continue;
    }
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`Cannot read "${src.slice(at, at + 8)}". Write turns as (x,y) and the slice as /`);
    at = TOKEN.lastIndex;
    if (m[0] === '/') {
      moves.push(SLASH);
      continue;
    }
    const top = Number(m[1] ?? m[3]);
    const bottom = Number(m[2] ?? m[4]);
    if (Math.abs(top) > 12 || Math.abs(bottom) > 12) throw new Error('A turn is at most 12 steps');
    moves.push(turn(top, bottom));
  }
  if (!moves.length) throw new Error('Type some moves, e.g. (1,0) / (3,0) /');
  return moves;
}

/** Throws, naming the move, if a slash in the sequence would be blocked from this position. */
export function checkSequence(from: Square1State, moves: readonly Move[]): void {
  const state = from.clone();
  moves.forEach((m, i) => {
    if (m.kind === 'slash' && !state.canSlash()) {
      throw new Error(`Move ${i + 1} (/) is blocked: a corner lies across the slice`);
    }
    state.apply(m);
  });
}
