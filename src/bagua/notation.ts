import { type FaceId } from './config';
import { type BaguaMove, invertMove, normalizeSteps } from './state';

/**
 * Parse DaYan Bagua Cube notation tokens:
 * - `U+` / `U-`: 45° CW / CCW
 * - `U` / `U'` / `Ui`: 90° CW / CCW
 * - `U2` / `U2'`: 180°
 * - `U3+` / `U3-`: 135° CW / CCW
 */
export function parseMove(raw: string): BaguaMove | null {
  const token = raw.trim();
  if (!token) return null;
  const faceChar = token[0].toUpperCase();
  if (!'UDFBLR'.includes(faceChar)) return null;
  const face = faceChar as FaceId;
  const suffix = token.slice(1);

  let steps: number;
  switch (suffix) {
    case '+':
      steps = 1;
      break;
    case '-':
      steps = -1;
      break;
    case '':
      steps = 2;
      break;
    case "'":
    case 'i':
    case 'I':
      steps = -2;
      break;
    case '3+':
      steps = 3;
      break;
    case '3-':
      steps = -3;
      break;
    case '2':
    case "2'":
    case '2i':
      steps = 4;
      break;
    default:
      return null;
  }
  return { face, steps: normalizeSteps(steps) };
}

export function formatMove(move: BaguaMove): string {
  const s = normalizeSteps(move.steps);
  switch (s) {
    case 1:
      return `${move.face}+`;
    case -1:
      return `${move.face}-`;
    case 2:
      return move.face;
    case -2:
      return `${move.face}'`;
    case 3:
      return `${move.face}3+`;
    case -3:
      return `${move.face}3-`;
    case 4:
      return `${move.face}2`;
    default:
      return '';
  }
}

export function parseAlgorithm(text: string): BaguaMove[] {
  const tokens = text
    .replace(/[(),]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const moves: BaguaMove[] = [];
  for (const tok of tokens) {
    const mv = parseMove(tok);
    if (!mv) throw new Error(`Invalid Bagua notation token: "${tok}"`);
    moves.push(mv);
  }
  return moves;
}

export function formatAlgorithm(moves: readonly BaguaMove[]): string {
  return moves.map(formatMove).filter(Boolean).join(' ');
}

export function invertAlgorithm(moves: readonly BaguaMove[]): BaguaMove[] {
  return moves.slice().reverse().map(invertMove);
}
