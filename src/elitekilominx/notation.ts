/**
 * Notation. A face is named U F R BR BL L D DR DBR B DBL DL and turns clockwise as seen from outside
 * it by a fifth of a revolution: R, with ' for counter-clockwise and 2, 3, 4 for that many fifths (R3
 * is R2', R4 is R'). Names are read longest first, so write "B R" for the two faces B and R, not "BR".
 *
 *   R    the face's outer layer
 *   2R   its second layer alone (a slice)
 *   3R   its third layer alone (a slice)
 *
 * There are no wide turns (r, Rw), whole-puzzle turns (y) or Pochmann moves (R++); reading one fails
 * with a message that says so. Names are upper case.
 *
 * Brackets group: (R U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'. A
 * number against a face name after a bracket is the slice's 2 or 3, not a count: (R U) 2F ends in a slice.
 */

import { FACE_NAMES, type Move, faceIndex, invertMove } from './geometry';

const amount = (k: number): string => (k === 1 ? '' : k === -1 ? "'" : k > 0 ? String(k) : `${-k}'`);

export const formatMove = (m: Move): string => (m.layer ? String(m.layer + 1) : '') + FACE_NAMES[m.face] + amount(m.k);

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const NAME = [...FACE_NAMES].sort((a, b) => b.length - a.length).join('|');
const TOKEN = new RegExp(
  `\\s*(?:([23]?)(${NAME})(?![a-z+-])([1-5]?)\\s*('?)|([([])|(\\))\\s*('?)\\s*(?:[Xx×]\\s*)?((?:\\d+(?![\\dA-Z]))?)\\s*('?)|(\\])\\s*((?:\\d+(?![\\dA-Z]))?)\\s*('?)|(,))`,
  'y',
);

/** `moves` repeated `times`, undone if `undo`. */
function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Move[][];
}

/** Parse a sequence. Throws on anything it does not understand. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/[’′]/g, "'").replace(/[−–]/g, '-').trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) {
      const word = src.slice(at).trimStart().split(/\s/)[0];
      throw new Error(`cannot read "${word}": write face and slice turns (R, 2R, 3R, R', R2); no r, Rw, 4R, y or R++`);
    }
    const [, prefix, name, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const n = (suffix ? Number(suffix) : 1) % 5;
      const k = n === 0 ? 0 : n === 3 ? -2 : n === 4 ? -1 : n;
      if (k) push([{ face: faceIndex(name), k: prime ? -k : k, layer: prefix ? Number(prefix) - 1 : 0 }]);
    } else if (open !== undefined) {
      stack.push({ kind: open as '(' | '[', parts: [[]] });
    } else if (comma !== undefined) {
      if (top().kind !== '[' || top().parts.length > 1) throw new Error('unexpected ","');
      top().parts.push([]);
    } else if (close !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '(') throw new Error('unmatched ")"');
      push(power(frame.parts[0], times ? Number(times) : 1, !!(undoFirst || undo)));
    } else if (end !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '[') throw new Error('unmatched "]"');
      const [x, y] = frame.parts;
      const body = y ? [...x, ...y, ...invertSequence(x), ...invertSequence(y)] : x;
      push(power(body, endTimes ? Number(endTimes) : 1, !!endUndo));
    }
  }
  if (stack.length !== 1) throw new Error('unmatched bracket');
  return stack[0].parts[0];
}
