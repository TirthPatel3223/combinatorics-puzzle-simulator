/**
 * Notation. A face is named U F R BR BL L D DR DBR B DBL DL and turns clockwise as seen from outside
 * it by a fifth of a revolution, with ' for counter-clockwise and 2, 3, 4 for that many fifths (R3 is
 * R2', R4 is R').
 *
 *   R          the face's outer layer
 *   2R         its second layer alone (3R the middle layer, and so on)
 *   r, Rw      the outer two layers together (3Rw: three layers)
 *   y          the whole puzzle, turned like U
 *
 * Names are read longest first, so write "B R" for the two faces B and R, and "d r" for the two wide
 * turns d and r ("dr" is the wide DR).
 *
 * csTimer's Gigaminx scramble moves (Pochmann style) are here too: R++ holds L's outer layer and turns
 * everything else two fifths, clockwise as the right hand sees it; r++ holds L's two outer layers. D++
 * and d++ do the same holding U. + and - are one fifth, ++ and -- two.
 *
 * Brackets group: (R U)3 repeats, (...)' undoes a group, and [X, Y] is the commutator X Y X' Y'.
 */

import { FACE_NAMES, MASK, type Move, faceIndex, invertMove } from './geometry';

const U = faceIndex('U');
const L = faceIndex('L');

/** The Pochmann moves: which face's layers each holds and the slabs that turn. */
const POCHMANN: Readonly<Record<string, { face: number; mask: number }>> = {
  R: { face: L, mask: MASK.pochmann },
  r: { face: L, mask: MASK.pochmannWide },
  D: { face: U, mask: MASK.pochmann },
  d: { face: U, mask: MASK.pochmannWide },
};

const amount = (k: number): string => (k === 1 ? '' : k === -1 ? "'" : k > 0 ? String(k) : `${-k}'`);
/** Fifths of a Pochmann move: ++ is -2 about the held face (clockwise seen from the other side). */
const POCH_SUFFIX: Readonly<Record<string, number>> = { '++': -2, '+': -1, '-': 1, '--': 2 };

export function formatMove(m: Move): string {
  const name = FACE_NAMES[m.face];
  for (const [label, p] of Object.entries(POCHMANN)) {
    if (p.face === m.face && p.mask === m.mask) {
      const suffix = Object.keys(POCH_SUFFIX).find((s) => POCH_SUFFIX[s] === m.k)!;
      return label + suffix;
    }
  }
  if (m.mask === MASK.all && m.face === U) return 'y' + amount(m.k);
  if (m.mask === MASK.face) return name + amount(m.k);
  if (m.mask === MASK.wide) return name.toLowerCase() + amount(m.k);
  // one slab, or the outer n slabs
  for (let i = 0; i < 5; i++) if (m.mask === 1 << i) return `${i + 1}${name}${amount(m.k)}`;
  for (let n = 3; n <= 5; n++) if (m.mask === (1 << n) - 1) return `${n}${name}w${amount(m.k)}`;
  return `${name}{${m.mask.toString(2)}}${amount(m.k)}`;
}

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const NAME = [...FACE_NAMES].sort((a, b) => b.length - a.length).join('|');
const TOKEN = new RegExp(
  `\\s*(?:([1-5]?)(${NAME}|y)(w?)(\\+\\+|--|\\+|-|[1-5]?)\\s*('?)|([([])|(\\))\\s*('?)\\s*(?:[Xx×]\\s*)?(\\d*)\\s*('?)|(\\])\\s*(\\d*)\\s*('?)|(,))`,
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

/** One turn token: layer prefix, name as written, w, suffix, prime. */
function readTurn(prefix: string, raw: string, w: string, suffix: string, prime: string): Move | null {
  if (raw === 'y' || raw === 'Y') {
    if (prefix || w || suffix.includes('+') || suffix.includes('-')) throw new Error(`cannot read "${prefix}${raw}${w}${suffix}"`);
    const k = fifths(suffix, prime);
    return k ? { face: U, k, mask: MASK.all } : null;
  }
  const upper = raw.toUpperCase();
  const lower = raw === raw.toLowerCase();
  if (raw !== upper && !lower) throw new Error(`write "${upper}" or "${upper.toLowerCase()}", not "${raw}"`);
  if (suffix === '++' || suffix === '--' || suffix === '+' || suffix === '-') {
    const p = POCHMANN[lower ? upper.toLowerCase() : upper];
    if (!p || prefix || w) throw new Error(`only R, r, D and d take ${suffix} (they hold L or U and turn the rest)`);
    if (prime) throw new Error(`write ${raw}${suffix.replace(/[+-]/g, (c) => (c === '+' ? '-' : '+'))}, not ${raw}${suffix}'`);
    return { face: p.face, k: POCH_SUFFIX[suffix], mask: p.mask };
  }
  const face = faceIndex(upper);
  let mask: number;
  if (lower) {
    if (prefix || w) throw new Error(`write "${upper}w" or "${raw}", not "${prefix}${raw}${w}"`);
    mask = MASK.wide;
  } else if (w) {
    const n = prefix ? Number(prefix) : 2;
    if (n < 1) throw new Error(`cannot read "${prefix}${raw}w"`);
    mask = (1 << n) - 1;
  } else {
    mask = 1 << ((prefix ? Number(prefix) : 1) - 1);
  }
  const k = fifths(suffix, prime);
  return k ? { face, k, mask } : null;
}

/** k in -2..2 from a count suffix and a prime. */
function fifths(suffix: string, prime: string): number {
  const n = (suffix ? Number(suffix) : 1) % 5;
  const k = n === 0 ? 0 : n === 3 ? -2 : n === 4 ? -1 : n;
  return prime ? -k : k;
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
    const [, prefix, name, w, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const m = readTurn(prefix, name, w, suffix, prime);
      if (m) push([m]);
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
