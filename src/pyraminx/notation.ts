/**
 * WCA notation. U L R B turn the layer at that vertex a third of a revolution clockwise as seen from
 * the vertex; u l r b turn only its tip. ' is counter-clockwise, and 2 (two thirds) is the same as '.
 * Capitals and small letters are different moves. There are no whole-puzzle turns.
 *
 * Brackets group: (R U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { type Move, VERTEX_NAMES, invertMove } from './geometry';

export const formatMove = (m: Move): string =>
  (m.tip ? VERTEX_NAMES[m.v].toLowerCase() : VERTEX_NAMES[m.v]) + (m.k === 1 ? '' : "'");

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:([ULRBulrb])([1-3]?)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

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
    if (!t) throw new Error(`cannot read "${src.slice(at).trim()}": use U L R B (layers) or u l r b (tips), with ' or 2`);
    const [, name, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const v = VERTEX_NAMES.indexOf(name.toUpperCase());
      // thirds of a turn: 1 clockwise, 2 counter-clockwise, 3 nothing
      let thirds = (suffix ? Number(suffix) : 1) % 3;
      if (prime) thirds = (3 - thirds) % 3;
      if (thirds) push([{ v, tip: name !== name.toUpperCase(), k: thirds === 1 ? 1 : -1 }]);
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
