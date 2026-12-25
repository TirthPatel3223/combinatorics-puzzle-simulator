/**
 * Notation. The faces have the names their spec gives them. Every turn is clockwise seen from outside
 * the face, here for a face R:
 *
 *   R+  R-     36° (the jumbling half step) and back
 *   R   R'     72° and back
 *   R3+ R3-    108° and back
 *   R2  R2'    144° and back
 *   R5+        180° (R5- is the same turn)
 *
 * Brackets group: (R+ U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { type Move, invertMove, normalizeTenths } from './state';

const SUFFIX: Readonly<Record<string, string>> = {
  '1': '+',
  '-1': '-',
  '2': '',
  '-2': "'",
  '3': '3+',
  '-3': '3-',
  '4': '2',
  '-4': "2'",
  '5': '5+',
};

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

/** The longest names first, so that BR is not read as B. */
const tokens = (names: readonly string[]): RegExp =>
  new RegExp(
    `\\s*(?:(${[...names].sort((a, b) => b.length - a.length).join('|')})([1-5]?)([+\\-']?)|([([])|(\\))\\s*('?)\\s*(?:[Xx×]\\s*)?(\\d*)\\s*('?)|(\\])\\s*(\\d*)\\s*('?)|(,))`,
    'iy',
  );

/** Tenths of a turn for the digit and mark after a face name, or null when they make no sense. */
function tenths(digit: string, mark: string): number | null {
  const n = digit ? Number(digit) : 1;
  if (mark === '+' || mark === '-') {
    if (n % 2 === 0) return null;
    return mark === '+' ? n : -n;
  }
  return mark === "'" ? -2 * n : 2 * n;
}

function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Move[][];
}

/** Parse a sequence. Throws on anything it does not understand. */
function parse(text: string, names: readonly string[], TOKEN: RegExp): Move[] {
  const src = text.replace(/[’′]/g, "'").replace(/[−–]/g, '-').trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  const fail = (at: number) =>
    new Error(`cannot read "${src.slice(at).trim()}": write faces like ${names[0]}, ${names[0]}', ${names[0]}2, or ${names[0]}+ / ${names[0]}- for 36°`);
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) throw fail(at);
    const [, name, digit, mark, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const raw = tenths(digit, mark);
      if (raw === null) throw fail(at);
      const k = normalizeTenths(raw);
      if (k) push([{ face: names.indexOf(name.toUpperCase()), k }]);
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

export interface Notation {
  formatMove(m: Move): string;
  formatSequence(moves: readonly Move[]): string;
  /** Throws on anything it does not understand. */
  parseSequence(text: string): Move[];
}

export function createNotation(names: readonly string[]): Notation {
  const token = tokens(names);
  const formatMove = (m: Move) => names[m.face] + SUFFIX[String(normalizeTenths(m.k))];
  return {
    formatMove,
    formatSequence: (moves) => moves.map(formatMove).join(' '),
    parseSequence: (text) => parse(text, names, token),
  };
}
