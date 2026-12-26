/**
 * Master Pyraminx notation, as speedsolvers and csTimer write it. All turns are thirds of a revolution,
 * clockwise as seen from the vertex; ' is counter-clockwise, and 2 (two thirds) is the same as '.
 *
 *   u l r b       only the tip
 *   U L R B       the two layers nearest the vertex
 *   Uw Lw Rw Bw   the three layers nearest the vertex
 *   2U 3U         one inner layer on its own (the second or third from the vertex)
 *
 * Capitals and small letters are different moves. There are no whole-puzzle turns.
 *
 * Brackets group: (R Uw)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { type Move, VERTEX_NAMES, invertMove } from './geometry';

/** A turn's name without its direction. */
export function partName(m: Pick<Move, 'v' | 'from' | 'to'>): string {
  const name = VERTEX_NAMES[m.v];
  if (m.from === m.to) return m.from === 1 ? name.toLowerCase() : `${m.from}${name}`;
  return m.to === 2 ? name : `${name}w`;
}

export const formatMove = (m: Move): string => partName(m) + (m.k === 1 ? '' : "'");

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:([23]?)([ULRBulrb])(w?)([1-3]?)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

/** `moves` repeated `times`, undone if `undo`. */
function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Move[][];
}

/** The layers a letter with its prefix and w turns, or null when that is not a move. */
function layersOf(prefix: string, name: string, wide: boolean): { from: number; to: number } | null {
  if (name !== name.toUpperCase()) return prefix || wide ? null : { from: 1, to: 1 };
  if (wide) return prefix === '' || prefix === '3' ? { from: 1, to: 3 } : { from: 1, to: 2 };
  if (!prefix) return { from: 1, to: 2 };
  return { from: Number(prefix), to: Number(prefix) };
}

/** Parse a sequence. Throws on anything it does not understand. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/[’′]/g, "'").trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  const refuse = (at: number): never => {
    throw new Error(`cannot read "${src.slice(at).trim()}": use U L R B, Uw, 2U, 3U or u l r b (tips), with ' or 2`);
  };
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src) ?? refuse(at);
    const [, prefix, name, wide, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const v = VERTEX_NAMES.indexOf(name.toUpperCase());
      const layers = layersOf(prefix, name, wide === 'w') ?? refuse(at);
      // thirds of a turn: 1 clockwise, 2 counter-clockwise, 3 nothing
      let thirds = (suffix ? Number(suffix) : 1) % 3;
      if (prime) thirds = (3 - thirds) % 3;
      if (thirds) push([{ v, ...layers, k: thirds === 1 ? 1 : -1 }]);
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
