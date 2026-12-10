/**
 * A move is a corner named by its faces, clockwise as seen from that corner, with ′ for
 * counter-clockwise. Capitals (UFR) turn the corner's half of the cube, small letters (ufr) just its
 * outer layer, and 2UFR the slice between the two, on its own. A turn has order 3, so UFR2 is the same
 * as UFR′.
 * Brackets group: (UFR ubl)3, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { CORNERS, type Depth, type Move, invertMove } from './geometry';

export const formatMove = (m: Move): string => {
  const name = CORNERS[m.corner].name;
  const text = m.depth === 'tip' ? name.toLowerCase() : m.depth === 'slice' ? `2${name}` : name;
  return text + (m.dir < 0 ? "'" : '');
};

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

// A turn's own count sits against its name (UFR2), so that "UFR 2UFL" is a half turn then a slice.
const TOKEN =
  /\s*(?:(2(?=[A-Z]))?([UDFBRLudfbrl]{3})(\d*)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

/** The corner named by three face letters in any order, or -1. */
function cornerOf(name: string): number {
  const key = [...name.toUpperCase()].sort().join('');
  return CORNERS.findIndex((c) => [...c.name].sort().join('') === key);
}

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
  const src = text.replace(/[’′]/g, "'").trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) throw new Error(`cannot read move at "${src.slice(at)}"`);
    const [, two, name, count, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const corner = cornerOf(name);
      if (corner < 0) throw new Error(`unknown corner "${name}"`);
      const lower = name === name.toLowerCase();
      if (!lower && name !== name.toUpperCase()) throw new Error(`write "${name}" in all capitals or all small letters`);
      if (two && lower) throw new Error(`write the slice as 2${name.toUpperCase()}`);
      const depth: Depth = two ? 'slice' : lower ? 'tip' : 'half';
      const n = (count ? Number(count) : 1) % 3;
      if (n) push([{ corner, depth, dir: (n === 2) !== !!prime ? -1 : 1 }]);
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
