import { type SliceId, type SliceSpec } from './geometry';

export interface MixupMove {
  readonly slice: SliceId;
  /** Signed step count in slice's step units (e.g. +1 = 90°/45°/30°, -1 = ', 2 = 2x). */
  readonly steps: number;
}

const SLICE_IDS_BY_LEN: readonly SliceId[] = [
  'Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb',
  'Uw', 'Dw', 'Rw', 'Lw', 'Fw', 'Bw',
  'U', 'D', 'F', 'B', 'L', 'R',
  'M', 'E', 'S',
];

export function formatMove(move: MixupMove, sliceOrder = 8): string {
  const s = ((move.steps % sliceOrder) + sliceOrder) % sliceOrder;
  if (s === 0) return '';
  if (s === 1) return move.slice;
  if (s === sliceOrder - 1) return `${move.slice}'`;
  const signed = s > sliceOrder / 2 ? s - sliceOrder : s;
  if (signed < 0) return `${move.slice}${-signed}'`;
  return `${move.slice}${signed}`;
}

export function formatMoves(moves: readonly MixupMove[], sliceMap?: ReadonlyMap<SliceId, SliceSpec>): string {
  return moves
    .map((m) => formatMove(m, sliceMap?.get(m.slice)?.stepOrder ?? 8))
    .filter(Boolean)
    .join(' ');
}

export function invertMove(move: MixupMove): MixupMove {
  return { slice: move.slice, steps: -move.steps };
}

export function invertMoves(moves: readonly MixupMove[]): MixupMove[] {
  const out: MixupMove[] = [];
  for (let i = moves.length - 1; i >= 0; i--) {
    out.push(invertMove(moves[i]));
  }
  return out;
}

/**
 * Parse whitespace-separated Mixup move sequence.
 * Examples:
 * - Outer 90°: `U`, `U'`, `U2`, `Rw`, `Uw'`, `Dw2`
 * - Middle 45° / 30°: `E`, `E'`, `E2`, `E3`, `E4`, `M+`, `M-`, `Eu`, `Ed'`, `Sf2`
 */
export function parseMoves(text: string, validSlices?: ReadonlyMap<SliceId, SliceSpec>): MixupMove[] {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const out: MixupMove[] = [];

  for (const tok of tokens) {
    const sliceId = SLICE_IDS_BY_LEN.find((id) => tok.startsWith(id));
    if (!sliceId) {
      throw new Error(`Unknown Mixup move token "${tok}"`);
    }
    if (validSlices && !validSlices.has(sliceId)) {
      throw new Error(`Move "${tok}" is not available on this Mixup cube`);
    }
    const suffix = tok.slice(sliceId.length);
    let steps = 1;
    if (suffix === '' || suffix === '+') {
      steps = 1;
    } else if (suffix === "'" || suffix === '-') {
      steps = -1;
    } else {
      const m = /^(\d+)('|[-+])?$/.exec(suffix);
      if (!m) {
        throw new Error(`Invalid move modifier in "${tok}"`);
      }
      const mag = Number(m[1]);
      if (mag === 0) throw new Error(`Zero-step move in "${tok}"`);
      const prime = m[2] === "'" || m[2] === '-';
      steps = prime ? -mag : mag;
    }
    out.push({ slice: sliceId, steps });
  }

  return out;
}
