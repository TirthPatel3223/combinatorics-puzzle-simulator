/**
 * Notation. U D R L F B turn that half of the puzzle a quarter of a revolution clockwise as seen from its side; a tip is
 * named by the three faces it stands between, up or down first (ufr, dbl), and turns a third clockwise. ' is
 * counter-clockwise, 2 a half turn (for a tip two thirds, the same as ').
 *
 * Brackets group: (R U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { CORNER_NAMES, FACES, type Move, invertMove } from './geometry';

export const formatMove = (m: Move): string =>
  (m.tip ? CORNER_NAMES[m.i] : FACES[m.i].name) + (m.k === 1 ? '' : m.k === 2 ? '2' : "'");

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:([UDRLFB]|[ud][fb][rl])([1-3]?)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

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
    if (!t) throw new Error(`cannot read "${src.slice(at).trim()}": use U D R L F B, or a tip such as ufr, with ' or 2`);
    const [, name, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const tip = name.length > 1;
      const i = tip ? CORNER_NAMES.indexOf(name) : FACES.findIndex((f) => f.name === name);
      const full = tip ? 3 : 4;
      const steps = ((prime ? -1 : 1) * (suffix ? Number(suffix) : 1) + full) % full;
      if (steps) push([{ tip, i, k: steps === full - 1 ? -1 : (steps as 1 | 2) }]);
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
