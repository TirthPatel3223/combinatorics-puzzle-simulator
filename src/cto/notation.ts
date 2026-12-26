/**
 * CTO notation (Singmaster-style 6-vertex turns):
 *
 *   U R F L B D       2-layer deep corner turn (tip + 2nd ring), 90° clockwise seen from outside
 *   u r f l b d       tip alone (layer 1)
 *   2U 2R ...         2nd-ring slice alone (layer 2, without the tip)
 *   Uw / 3U           wide 3-layer turn (layers 1..3)
 *   ' or 2            counter-clockwise 90° (') or half turn 180° (2)
 *
 * Brackets group: (R U)2 repeats, (...)' undoes, [X, Y] = X Y X' Y'.
 */

import { type Move, type Quarter, VERTEX_NAMES, invertMove, vertexIndex } from './geometry';

export function partName(m: Pick<Move, 'v' | 'from' | 'to'>): string {
  const name = VERTEX_NAMES[m.v];
  if (m.from === 1 && m.to === 1) return name.toLowerCase();
  if (m.from === 2 && m.to === 2) return `2${name}`;
  if (m.from === 1 && m.to === 3) return `${name}w`;
  return name;
}

export function formatMove(m: Move): string {
  const suffix = m.k === 1 ? '' : m.k === 2 ? '2' : "'";
  return partName(m) + suffix;
}

export const invertSequence = (moves: readonly Move[]): Move[] => [...moves].reverse().map(invertMove);

const TOKEN =
  /\s*(?:([23]?)([URFLBDurflbd])(w?)([1-3]?)\s*('?)|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

function power(moves: Move[], times: number, undo: boolean): Move[] {
  const group = undo ? invertSequence(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Move[][];
}

function layersOf(prefix: string, name: string, wide: boolean): { from: number; to: number } | null {
  if (name === name.toLowerCase()) return prefix || wide ? null : { from: 1, to: 1 };
  if (name !== name.toUpperCase()) return null;
  if (wide) return prefix === '' || prefix === '3' ? { from: 1, to: 3 } : { from: 1, to: 2 };
  if (prefix === '2') return { from: 2, to: 2 };
  if (prefix === '3') return { from: 1, to: 3 };
  return { from: 1, to: 2 };
}

/** Parse a move sequence; throws on anything invalid. */
export function parseSequence(text: string): Move[] {
  const src = text.replace(/[’′]/g, "'").replace(/[−–]/g, '-').trim();
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Move[]) => top().parts[top().parts.length - 1].push(...moves);
  const refuse = (at: number): never => {
    throw new Error(
      `cannot read "${src.slice(at).trim()}": use U R F L B D (deep corner), u r f l b d (tip), 2U (slice), Uw (wide), with ' or 2`,
    );
  };
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src) ?? refuse(at);
    const [, prefix, name, wide, suffix, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = t;
    if (name !== undefined) {
      const v = vertexIndex(name.toUpperCase());
      const layers = layersOf(prefix, name, wide.toLowerCase() === 'w') ?? refuse(at);
      let quarters = (suffix ? Number(suffix) : 1) % 4;
      if (prime) quarters = (4 - quarters) % 4;
      if (quarters) {
        const k: Quarter = quarters === 1 ? 1 : quarters === 2 ? 2 : -1;
        push([{ v, ...layers, k }]);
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
