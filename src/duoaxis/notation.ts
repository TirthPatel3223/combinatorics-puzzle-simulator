import type { MechFace } from './geometry';
import { type Depth, type DuoMove, invertMove } from './state';

/**
 * Notation, with the 3×3×5 axis as U/D:
 *
 *  - `U D R L F B` (`'`, `2`): the whole face layer, as on a 3×3;
 *  - `1U 1D`: only the thin outer layer;
 *  - `2U 2D`: only the thin inner layer.
 */
const TOKEN = /^([12])?([UDRLFB])(2'|2|'|′)?$/;

export function parseMove(raw: string): DuoMove | null {
  const m = TOKEN.exec(raw.trim());
  if (!m) return null;
  const depth = (m[1] ? Number(m[1]) : 0) as Depth;
  const face = m[2] as MechFace;
  if (depth !== 0 && face !== 'U' && face !== 'D') return null;
  const turns = m[3]?.startsWith('2') ? 2 : m[3] ? -1 : 1;
  return { face, depth, turns };
}

export function formatMove(move: DuoMove): string {
  const suffix = move.turns === 2 ? '2' : move.turns === -1 ? "'" : '';
  return `${move.depth || ''}${move.face}${suffix}`;
}

export function parseAlgorithm(text: string): DuoMove[] {
  return text
    .replace(/[(),]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const mv = parseMove(tok);
      if (!mv) throw new Error(`Unknown move "${tok}". Use U D R L F B, or 1U 1D 2U 2D for the thin layers.`);
      return mv;
    });
}

export function formatAlgorithm(moves: readonly DuoMove[]): string {
  return moves.map(formatMove).join(' ');
}

export function invertAlgorithm(moves: readonly DuoMove[]): DuoMove[] {
  return moves.slice().reverse().map(invertMove);
}
