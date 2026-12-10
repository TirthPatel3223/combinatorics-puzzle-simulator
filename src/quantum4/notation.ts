import { type EdgeId, EDGE_SET, FACE_SET, type FaceId } from './config';
import { type EdgeStop } from './orient';
import { type QuantumMove, invertMove, normalizeFaceSteps } from './state';

const EDGE_CANON: Record<string, EdgeId> = {
  UF: 'UF',
  FU: 'UF',
  UB: 'UB',
  BU: 'UB',
  UR: 'UR',
  RU: 'UR',
  UL: 'UL',
  LU: 'UL',
  DF: 'DF',
  FD: 'DF',
  DB: 'DB',
  BD: 'DB',
  DR: 'DR',
  RD: 'DR',
  DL: 'DL',
  LD: 'DL',
  FR: 'FR',
  RF: 'FR',
  FL: 'FL',
  LF: 'FL',
  BR: 'BR',
  RB: 'BR',
  BL: 'BL',
  LB: 'BL',
};

export function formatMove(m: QuantumMove): string {
  if (m.kind === 'face') {
    const s = normalizeFaceSteps(m.steps);
    switch (s) {
      case 1:
        return `${m.axis}+`;
      case -1:
        return `${m.axis}-`;
      case 2:
        return m.axis;
      case -2:
        return `${m.axis}'`;
      case 3:
        return `${m.axis}3+`;
      case -3:
        return `${m.axis}3-`;
      case 4:
        return `${m.axis}2`;
      default:
        return m.axis;
    }
  }
  switch (m.stop) {
    case '1+':
      return `${m.axis}+`;
    case '1-':
      return `${m.axis}-`;
    case 'q+':
      return `${m.axis}q`;
    case 'q-':
      return `${m.axis}q'`;
    case '2+':
      return `${m.axis}2+`;
    case '2-':
      return `${m.axis}2-`;
    case '2':
      return m.axis;
  }
}

export function formatAlgorithm(moves: readonly QuantumMove[]): string {
  return moves.map(formatMove).join(' ');
}

export function invertAlgorithm(moves: readonly QuantumMove[]): QuantumMove[] {
  return moves.slice().reverse().map(invertMove);
}

export function parseMove(token: string): QuantumMove {
  const raw = token.trim().replace(/’/g, "'");
  if (!raw) throw new Error('Empty move token');

  // Edge moves: two axis letters + optional suffix
  const edgeMatch = /^([UDFBRL]{2})(.*)$/.exec(raw);
  if (edgeMatch) {
    const edge = EDGE_CANON[edgeMatch[1]];
    if (!edge || !EDGE_SET.has(edge)) {
      throw new Error(`Unknown edge axis "${edgeMatch[1]}" in "${token}"`);
    }
    const suf = edgeMatch[2];
    let stop: EdgeStop;
    switch (suf) {
      case '':
      case '2':
      case '180':
        stop = '2';
        break;
      case '+':
      case '1+':
        stop = '1+';
        break;
      case '-':
      case '-1':
      case '1-':
      case "'":
        stop = '1-';
        break;
      case 'q':
      case 'q+':
      case '90':
      case '90+':
        stop = 'q+';
        break;
      case "q'":
      case 'q-':
      case "90'":
      case '90-':
        stop = 'q-';
        break;
      case '2+':
        stop = '2+';
        break;
      case '2-':
      case "2'":
        stop = '2-';
        break;
      default:
        throw new Error(`Unknown edge turn suffix "${suf}" in "${token}"`);
    }
    return { kind: 'edge', axis: edge, stop };
  }

  // Face moves: one axis letter + optional suffix
  const faceMatch = /^([UDFBRL])(.*)$/.exec(raw);
  if (!faceMatch || !FACE_SET.has(faceMatch[1])) {
    throw new Error(`Invalid Quantum Cube move "${token}"`);
  }
  const axis = faceMatch[1] as FaceId;
  const suf = faceMatch[2];
  let steps: number;
  switch (suf) {
    case '+':
    case '1+':
    case '45':
    case '+45':
      steps = 1;
      break;
    case '-':
    case '1-':
    case "45'":
    case '-45':
      steps = -1;
      break;
    case '':
    case '90':
    case '+90':
      steps = 2;
      break;
    case "'":
    case "90'":
    case '-90':
      steps = -2;
      break;
    case '3+':
    case '135':
    case '+135':
      steps = 3;
      break;
    case '3-':
    case "3'":
    case "135'":
    case '-135':
      steps = -3;
      break;
    case '2':
    case "2'":
    case '4':
    case '180':
      steps = 4;
      break;
    default:
      throw new Error(`Unknown face turn suffix "${suf}" in "${token}"`);
  }
  return { kind: 'face', axis, steps };
}

export function parseAlgorithm(text: string): QuantumMove[] {
  const tokens = text
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  return tokens.map(parseMove);
}
