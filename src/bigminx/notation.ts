import { FACE_NAMES, type Move, faceIndex, invertMove } from '../petaminx/geometry';

/**
 * R turns the face R a fifth clockwise seen from outside, R' back, R2 two fifths. 2R turns its second layer alone, 3R the
 * third, up to the middle layer. (R U)3 repeats, [R, U] is the commutator. There are no wide turns.
 */
const amount = (k: number): string => (k === 1 ? '' : k === -1 ? "'" : k > 0 ? String(k) : `${-k}'`);
export const formatMove = (m: Move): string => (m.layer ? String(m.layer + 1) : '') + FACE_NAMES[m.face] + amount(m.k);
const NAME = [...FACE_NAMES].sort((a, b) => b.length - a.length).join('|');
const TOKEN = new RegExp(`\\s*(?:(\\d*)(${NAME})(?![a-z+-])(\\d?)('?)|([([])|([)\\]])(\\d*)('?)|(,))\\s*`, 'y');
const undone = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

/** Reads a sequence; `layers` counts the face and its slices up to the middle one. */
export function parseSequence(text: string, layers: number): Move[] {
  const src = text.replace(/[’′]/g, "'").trim();
  const stack: { open: string; parts: Move[][] }[] = [{ open: '', parts: [[]] }];
  const push = (moves: readonly Move[]) => {
    const { parts } = stack[stack.length - 1];
    parts[parts.length - 1].push(...moves);
  };
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const from = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) throw new Error(`Cannot read "${src.slice(from).trim().split(/\s/)[0]}": write turns like R, 2R', U2.`);
    const [, layer, name, times, prime, open, close, again, back, comma] = t;
    if (name) {
      const row = layer ? Number(layer) : 1;
      if (row < 1 || row > layers) throw new Error(`"${t[0].trim()}": this puzzle has layers 1 to ${layers} on each side.`);
      const n = (times ? Number(times) : 1) % 5;
      const k = n > 2 ? n - 5 : n;
      if (k) push([{ face: faceIndex(name), k: prime ? -k : k, layer: row - 1 }]);
    } else if (open) stack.push({ open, parts: [[]] });
    else if (comma) {
      const top = stack[stack.length - 1];
      if (top.open !== '[' || top.parts.length > 1) throw new Error('A comma belongs inside [ ].');
      top.parts.push([]);
    } else {
      const top = stack.pop()!;
      if (top.open !== (close === ')' ? '(' : '[')) throw new Error('The brackets do not match.');
      const [x, y] = top.parts;
      const body = y ? [...x, ...y, ...undone(x), ...undone(y)] : x;
      push(Array.from({ length: again ? Number(again) : 1 }, () => (back ? undone(body) : body)).flat());
    }
  }
  if (stack.length !== 1) throw new Error('The brackets do not match.');
  return stack[0].parts[0];
}
