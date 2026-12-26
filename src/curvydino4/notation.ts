/**
 * Notation. The 20 corners are lettered A to T (geometry.ts) and turn a third of a circle, clockwise as seen
 * from outside:
 *
 *   A   the corner's outer layer        A' the same anticlockwise (A2 is A' too)
 *   2A  its inner layer alone (a slice)
 *   Aw  both layers together, the same as A 2A
 *
 * Brackets group: (A B)3 repeats, (...)' undoes a group, [X, Y] is the commutator X Y X' Y'. After a closing
 * bracket a number is a count unless a corner letter follows it directly: (A B) 2C ends in a slice.
 */

import { AXIS_NAMES, type Move, invertMove } from './geometry';

export const formatMove = (m: Move): string =>
  `${m.layer === 'inner' ? '2' : ''}${AXIS_NAMES[m.axis]}${m.layer === 'both' ? 'w' : ''}${m.k < 0 ? "'" : ''}`;

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:(2?)([A-T])(w?)([12]?)('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?((?:\d+(?![\dA-T]))?)\s*('?)|(\])\s*((?:\d+(?![\dA-T]))?)\s*('?)|(,))/y;

function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

/** Parse a sequence. Throws on anything it does not understand. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/[’′]/g, "'").trim();
  const stack: { kind: string; parts: Move[][] }[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) {
      const word = src.slice(at).trimStart().split(/\s/)[0];
      throw new Error(`cannot read "${word}": write corners A to T as A, 2A or Aw, with ' to turn back`);
    }
    const [, slice, name, wide, twice, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      if (slice && wide) throw new Error(`cannot read "2${name}w": write ${name}, 2${name} or ${name}w`);
      const back = (twice === '2') !== (prime === "'");
      push([{ axis: AXIS_NAMES.indexOf(name), layer: slice ? 'inner' : wide ? 'both' : 'outer', k: back ? -1 : 1 }]);
    } else if (open !== undefined) {
      stack.push({ kind: open, parts: [[]] });
    } else if (comma !== undefined) {
      if (top().kind !== '[' || top().parts.length > 1) throw new Error('unexpected ","');
      top().parts.push([]);
    } else if (close !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '(') throw new Error('unmatched ")"');
      push(power(frame.parts[0], times ? Number(times) : 1, !!undoFirst !== !!undo));
    } else if (end !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '[') throw new Error('unmatched "]"');
      const [x, y] = frame.parts;
      push(power(y ? [...x, ...y, ...invertSequence(x), ...invertSequence(y)] : x, endTimes ? Number(endTimes) : 1, !!endUndo));
    }
  }
  if (stack.length !== 1) throw new Error('unmatched bracket');
  return stack[0].parts[0];
}
