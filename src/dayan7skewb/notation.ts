/**
 * A move is a corner named by its faces, clockwise as seen from that corner, with ′ for
 * counter-clockwise. Each corner has three layers: 1 the tip, 2 the ring under it, 3 the thick layer
 * down to the cut through the centre. A number in front of the name picks the layers that turn, UFR
 * alone being all three (the plain Skewb turn):
 *
 *   ufr   or 1UFR   the tip alone             UFR  or 1-3UFR  the half cube (Skewb turn)
 *   2UFR            the ring alone            1-2UFR          tip and ring (the Compy Cube's turn)
 *   3UFR            the thick layer alone     2-3UFR          everything but the tip
 *
 * A turn has order 3, so UFR2 is the same as UFR′.
 * Brackets group: (UFR ubl)3, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { CORNERS, type Depth, type Move, invertMove } from './geometry';

/** The layers (first, last) each depth carries. */
const LAYERS: Readonly<Record<Depth, readonly [number, number]>> = {
  half: [1, 3],
  compy: [1, 2],
  inner: [2, 3],
  slice: [3, 3],
  ring: [2, 2],
  tip: [1, 1],
};

export const formatMove = (m: Move): string => {
  const name = CORNERS[m.corner].name;
  const [a, b] = LAYERS[m.depth];
  const text = m.depth === 'tip' ? name.toLowerCase() : m.depth === 'half' ? name : a === b ? `${a}${name}` : `${a}-${b}${name}`;
  return text + (m.dir < 0 ? "'" : '');
};

/** Name of a depth in words. */
export const DEPTH_NAME: Readonly<Record<Depth, string>> = {
  half: 'half',
  compy: 'tip and ring',
  inner: 'ring and layer',
  slice: 'layer',
  ring: 'ring',
  tip: 'tip',
};

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

// A turn's own count sits against its name (UFR2), so that "UFR 2UFL" is a half turn then a slice.
const TOKEN =
  /\s*(?:(?:(\d)(?:-(\d))?(?=[A-Za-z]))?([UDFBRLudfbrl]{3})(\d*)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

/** The depth that carries layers `first` to `last`. */
function depthOf(first: number, last: number, name: string): Depth {
  for (const d of Object.keys(LAYERS) as Depth[]) if (LAYERS[d][0] === first && LAYERS[d][1] === last) return d;
  throw new Error(`no turn carries layers ${first}-${last} of ${name.toUpperCase()}: use 1, 2, 3, 1-2, 2-3 or 1-3`);
}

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
    const [, first, last, name, count, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const corner = cornerOf(name);
      if (corner < 0) throw new Error(`unknown corner "${name}"`);
      const lower = name === name.toLowerCase();
      if (!lower && name !== name.toUpperCase()) throw new Error(`write "${name}" in all capitals or all small letters`);
      if (first && lower) throw new Error(`write the layers as ${first}${last ? `-${last}` : ''}${name.toUpperCase()}`);
      const depth = depthOf(lower ? 1 : first ? Number(first) : 1, lower ? 1 : last ? Number(last) : first ? Number(first) : 3, name);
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
