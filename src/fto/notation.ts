/**
 * FTO notation (WCA / Gottlieb / Bencisco):
 *
 *   U F R L B D BR BL     single face layer, 120° clockwise seen from outside that face
 *   Uw / u, Rw / r, ...   two layers (face + middle slice)
 *   2U, 2R, ...           middle slice alone (parallel to that face)
 *   ' or 2                counter-clockwise 120° (2 thirds clockwise = 1 third counter-clockwise)
 *
 * Brackets group: (R U)3 repeats, (...)' undoes, [X, Y] = X Y X' Y'.
 * Names are matched longest-first, so write "B R" for B then R, not "BR".
 */

import { FACE_NAMES, type Move, faceIndex, invertMove } from './geometry';

export function partName(m: Pick<Move, 'face' | 'from' | 'to'>): string {
  const name = FACE_NAMES[m.face];
  if (m.from === 1 && m.to === 2) return `${name}w`;
  if (m.from === 2 && m.to === 2) return `2${name}`;
  return name;
}

export const formatMove = (m: Move): string => partName(m) + (m.k === 1 ? '' : "'");

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const NAME = [...FACE_NAMES].sort((a, b) => b.length - a.length).join('|');
const TOKEN = new RegExp(
  `\\s*(?:(2?)(${NAME})(w?)([12]?)\\s*('?)|([([])|(\\))\\s*('?)\\s*(?:[Xx×]\\s*)?(\\d*)\\s*('?)|(\\])\\s*(\\d*)\\s*('?)|(,))`,
  'iy',
);

function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Move[][];
}

function layersOf(prefix: string, name: string, wide: boolean): { from: number; to: number } | null {
  if (name === name.toLowerCase()) return prefix || wide ? null : { from: 1, to: 2 };
  if (name !== name.toUpperCase()) return null;
  if (wide) return prefix ? null : { from: 1, to: 2 };
  if (prefix === '2') return { from: 2, to: 2 };
  return { from: 1, to: 1 };
}

/** Parse a move sequence; throws on anything invalid. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/[’′]/g, "'").replace(/[−–]/g, '-').trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  const refuse = (at: number): never => {
    throw new Error(
      `cannot read "${src.slice(at).trim()}": use U F R L B D BR BL (with ' or 2, Uw/u for wide, 2U for slice)`,
    );
  };
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src) ?? refuse(at);
    const [, prefix, name, wide, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const face = faceIndex(name.toUpperCase());
      const layers = layersOf(prefix, name, wide.toLowerCase() === 'w') ?? refuse(at);
      let thirds = (suffix ? Number(suffix) : 1) % 3;
      if (prime) thirds = (3 - thirds) % 3;
      if (thirds) push([{ face, ...layers, k: thirds === 1 ? 1 : -1 }]);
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
