/**
 * Notation. A face turn is a single capital letter (R), clockwise as seen from that face, with ′ for
 * counter-clockwise and 2 for a half turn. A corner turn is its three faces (UFR), a deep turn, clockwise
 * as seen from that corner; small letters (ufr) turn just the tip. A corner turn has order 3, so UFR2 is
 * the same as UFR′. Brackets group: (R UFR)3, (...)' undoes a group, and [X, Y] is the commutator X Y X′ Y′.
 */

import type { FaceId } from './config';
import { CORNERS, type Move, invertMove } from './geometry';

export const formatMove = (m: Move): string => {
  const sign = m.dir < 0 ? "'" : '';
  if (m.kind === 'face') return m.face + sign;
  const name = CORNERS[m.corner].name;
  return (m.depth === 'tip' ? name.toLowerCase() : name) + sign;
};

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:([UDFBRL]{3}|[udfbrl]{3})\s*(\d*)\s*('?)|([UDFBRL])\s*(\d*)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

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
    const [, corner3, corner3Count, corner3Prime, face, faceCount, facePrime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (corner3 !== undefined) {
      const corner = cornerOf(corner3);
      if (corner < 0) throw new Error(`unknown corner "${corner3}"`);
      const lower = corner3 === corner3.toLowerCase();
      if (!lower && corner3 !== corner3.toUpperCase()) throw new Error(`write "${corner3}" in all capitals or all small letters`);
      const n = (corner3Count ? Number(corner3Count) : 1) % 3;
      if (n) push([{ kind: 'corner', corner, depth: lower ? 'tip' : 'deep', dir: (n === 2) !== !!corner3Prime ? -1 : 1 }]);
    } else if (face !== undefined) {
      const n = (faceCount ? Number(faceCount) : 1) % 4;
      const d = facePrime ? -1 : 1;
      // A quarter turn is one move; a half turn is two of the same direction; three is one the other way.
      if (n === 1 || n === 2) for (let k = 0; k < n; k++) push([{ kind: 'face', face: face as FaceId, dir: d }]);
      else if (n === 3) push([{ kind: 'face', face: face as FaceId, dir: -d as 1 | -1 }]);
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

/** Algorithms offered in the panel. The engine tests check what each one changes. */
export const EXAMPLES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Sexy move', text: 'R U R′ U′' },
  { name: 'Corner commutator', text: '[R, UFR]' },
  { name: 'Corner tip', text: 'ufr′ R2' },
];
