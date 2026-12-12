/**
 * Notation: `U` `D` `F` `B` `R` `L` turn a layer a quarter clockwise (seen from that face), `'` makes it
 * counter-clockwise and `2` a half turn. A dial is written with a star: `*U` turns the wheel on the top
 * face one sector (30°) clockwise, `*U'` one sector the other way, `*U3` three sectors, `*U3'` three
 * the other way. `(R U)3` repeats a group.
 */

import { FACE_LETTERS, type Face } from './geometry';
import { type Move, dial, turn } from './state';

export function formatMove(m: Move): string {
  const letter = FACE_LETTERS[m.face];
  if (m.kind === 'turn') return letter + (m.quarters === 1 ? '' : m.quarters === 2 ? '2' : "'");
  const n = Math.abs(m.steps);
  return `*${letter}${n === 1 ? '' : n}${m.steps < 0 ? "'" : ''}`;
}

/** Neighbouring moves of one face are one move; those that add up to nothing disappear. */
export function mergeMoves(moves: readonly Move[]): Move[] {
  const out: Move[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.kind === m.kind && last.face === m.face) {
      out.pop();
      const merged =
        m.kind === 'turn' && last.kind === 'turn' ? turn(m.face, last.quarters + m.quarters) : dial(m.face, (last as { steps: number }).steps + (m as { steps: number }).steps);
      const nothing =
        (m.kind === 'turn' && last.kind === 'turn' && (last.quarters + m.quarters) % 4 === 0) ||
        (merged.kind === 'dial' && merged.steps === 0);
      if (!nothing) out.push(merged);
      continue;
    }
    out.push(m);
  }
  return out;
}

export const formatSequence = (moves: readonly Move[]): string => moves.map(formatMove).join(' ');

const LETTERS = 'UDFBRL';
const MOVE = /^(\*?)([UDFBRL])(\d*)(['′’]?)$/;

function parseToken(tok: string): Move {
  const m = MOVE.exec(tok);
  if (!m) throw new Error(`Cannot read "${tok}". Use U D F B R L (with ' or 2), or *U for a dial`);
  const face = LETTERS.indexOf(m[2]) as Face;
  const count = m[3] === '' ? 1 : Number(m[3]);
  const back = m[4] !== '';
  if (m[1] === '*') {
    if (count < 1 || count > 11) throw new Error(`A dial turns 1 to 11 sectors, not ${count}`);
    return dial(face, back ? -count : count);
  }
  if (count !== 1 && count !== 2) throw new Error(`"${tok}": a layer turns a quarter or a half, e.g. ${m[2]}, ${m[2]}' or ${m[2]}2`);
  if (count === 2 && back) return turn(face, 2);
  return turn(face, back ? 3 : count);
}

/** Read `R U R' U'`, `*U3 R2`, or `(R U R' U')3`. */
export function parseSequence(text: string): Move[] {
  let src = text.replace(/[−–]/g, '-').trim();
  // Expand groups from the inside out.
  for (let guard = 0; guard < 8 && src.includes('('); guard++) {
    src = src.replace(/\(([^()]*)\)\s*(\d*)/g, (_, body: string, n: string) => {
      const times = n === '' ? 1 : Number(n);
      if (times > 60) throw new Error('A group repeats at most 60 times');
      return Array<string>(times).fill(body).join(' ');
    });
  }
  if (src.includes('(') || src.includes(')')) throw new Error('Unbalanced brackets');
  const tokens = src.split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) throw new Error("Type some moves, e.g. R U R' U' or *U3");
  return tokens.map(parseToken);
}
