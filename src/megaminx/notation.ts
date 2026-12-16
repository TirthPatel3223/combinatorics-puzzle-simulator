/**
 * Notation. A face is named U F R BR BL L D DR DBR B DBL DL and turns clockwise as seen from outside
 * it by a fifth of a revolution: R, with ' for counter-clockwise and 2, 3, 4 for that many fifths (so
 * R3 is R2', R4 is R'). Names are read longest first, so write "B R" for the two faces B and R, not "BR".
 *
 * The WCA's Pochmann moves are here too: R++ and R-- hold the L face and turn the rest of the puzzle
 * two fifths clockwise / counter-clockwise (as the right hand sees it); D++ and D-- do the same holding
 * U. They end as the plain two-fifths turn of L (or U) and then the whole puzzle turned, which is why
 * they turn the centres. U and U' are plain layer turns.
 *
 * Brackets group: (R U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { FACE_NAMES, type Move, faceIndex, invertMove } from './geometry';

const U = faceIndex('U');
const L = faceIndex('L');

/** The face a Pochmann move holds: R holds L, D holds U. */
const HELD: Readonly<Record<string, number>> = { R: L, D: U };

export function formatMove(m: Move): string {
  if (m.bulk) {
    const name = m.face === L ? 'R' : m.face === U ? 'D' : null;
    if (name && Math.abs(m.k) === 2) return name + (m.k > 0 ? '++' : '--');
    return `${FACE_NAMES[m.face]}${amount(m.k)}*`;
  }
  return FACE_NAMES[m.face] + amount(m.k);
}

const amount = (k: number): string => (k === 1 ? '' : k === -1 ? "'" : k > 0 ? String(k) : `${-k}'`);

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const NAME = [...FACE_NAMES].sort((a, b) => b.length - a.length).join('|');
const TOKEN = new RegExp(
  `\\s*(?:(${NAME})(\\+\\+|--|[1-5]?)\\s*('?)|([([])|(\\))\\s*('?)\\s*(?:[Xx×]\\s*)?(\\d*)\\s*('?)|(\\])\\s*(\\d*)\\s*('?)|(,))`,
  'iy',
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
    if (!t) throw new Error(`cannot read move at "${src.slice(at)}"`);
    const [, name, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const upper = name.toUpperCase();
      const face = faceIndex(upper);
      if (suffix === '++' || suffix === '--') {
        const held = HELD[upper];
        if (held === undefined) throw new Error(`only R and D take ${suffix} (R${suffix} holds L, D${suffix} holds U)`);
        if (prime) throw new Error(`write ${upper}${suffix === '++' ? '--' : '++'}, not ${upper}${suffix}'`);
        push([{ face: held, k: suffix === '++' ? 2 : -2, bulk: true }]);
      } else {
        const n = (suffix ? Number(suffix) : 1) % 5;
        const k = n === 0 ? 0 : n === 3 ? -2 : n === 4 ? -1 : n;
        if (k) push([{ face, k: prime ? -k : k, bulk: false }]);
      }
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
