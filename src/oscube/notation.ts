/**
 * Notation: `U` `D` `F` `B` `R` `L` turn a layer a quarter clockwise (seen from that face), `'` makes it
 * counter-clockwise and `2` a half turn. `(R U R' U')3` repeats a group.
 */

import { FACE_LETTERS, type Face, type Move, turn } from './state';

export const formatMove = (m: Move): string => FACE_LETTERS[m.face] + (m.quarters === 1 ? '' : m.quarters === 2 ? '2' : "'");
export const formatSequence = (moves: readonly Move[]): string => moves.map(formatMove).join(' ');

/** Neighbouring turns of one layer are one turn; those that add up to nothing disappear. */
export function mergeMoves(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last?.face !== m.face) {
      out.push(m);
      continue;
    }
    out.pop();
    const quarters = (last.quarters + m.quarters) % 4;
    if (quarters) out.push(turn(m.face, quarters));
  }
  return out;
}

function parseToken(token: string): Move {
  const m = /^([UDFBRL])(2?)(['′’]?)$/.exec(token);
  if (!m) throw new Error(`Cannot read "${token}". Use U D F B R L, with ' or 2`);
  return turn(FACE_LETTERS.indexOf(m[1] as (typeof FACE_LETTERS)[number]) as Face, m[2] ? 2 : m[3] ? 3 : 1);
}

/** Reads `R U R' U'` or `(R U R' U')3`. */
export function parseSequence(text: string): Move[] {
  let src = text.trim();
  // Expand groups from the inside out.
  for (let guard = 0; guard < 8 && src.includes('('); guard++) {
    src = src.replace(/\(([^()]*)\)\s*(\d*)/g, (_, body: string, n: string) => {
      const times = n === '' ? 1 : Number(n);
      if (times > 60) throw new Error('A group repeats at most 60 times');
      return ` ${Array<string>(times).fill(body).join(' ')} `;
    });
  }
  if (/[()]/.test(src)) throw new Error('Unbalanced brackets');
  const tokens = src.split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) throw new Error("Type some moves, e.g. R U R' U'");
  if (tokens.length > 2000) throw new Error('That is too long: 2000 moves at most');
  return tokens.map(parseToken);
}
