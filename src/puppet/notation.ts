import { type TurnAxisId } from './config';
import { type LayerMode, type PuppetMove, TURN_AXIS_SPEC, isSliceAxis } from './state';

export function isWideMove(m: PuppetMove): boolean {
  return m.layers.length === 2;
}

export function formatMove(m: PuppetMove): string {
  const base = isWideMove(m) ? `${m.axis}w` : m.axis;
  if (Math.abs(m.turns) === 2) return `${base}2`;
  return m.turns < 0 ? `${base}'` : base;
}

export function formatAlgorithm(moves: readonly PuppetMove[]): string {
  return moves.map(formatMove).join(' ');
}

export interface ParsedToken {
  readonly axis: TurnAxisId;
  readonly layerMode: LayerMode;
  readonly turns: -2 | -1 | 1 | 2;
}

const VALID_AXES = new Set<string>(['U', 'D', 'F', 'B', 'R', 'L', 'M', 'E', 'S']);

/**
 * Parse a Puppet Cube move sequence.
 * Accepts: `R`, `R'`, `R2`, `Rw`, `Rw'`, `Rw2`, `RW`, `R_W`, `R'w`, `M`, `M'`, `M2`, `E`, `S`.
 */
export function parseAlgorithm(text: string): { ok: true; tokens: ParsedToken[] } | { ok: false; error: string } {
  const cleaned = text.replace(/[’′]/g, "'").replace(/_/g, '').trim();
  if (!cleaned) return { ok: true, tokens: [] };

  const rawTokens = cleaned.split(/\s+/);
  const tokens: ParsedToken[] = [];

  for (const raw of rawTokens) {
    const upper = raw[0]?.toUpperCase();
    if (!upper || !VALID_AXES.has(upper)) {
      return { ok: false, error: `Unknown move "${raw}"` };
    }
    const axis = upper as TurnAxisId;
    const rest = raw.slice(1);
    const hasWide = /[wW]/.test(rest);
    const stripped = rest.replace(/[wW]/g, '');

    let turns: -2 | -1 | 1 | 2 = 1;
    if (stripped === '') {
      turns = 1;
    } else if (stripped === "'") {
      turns = -1;
    } else if (stripped === '2') {
      turns = 2;
    } else if (stripped === "2'" || stripped === "'2") {
      turns = -2;
    } else {
      return { ok: false, error: `Invalid suffix in "${raw}"` };
    }

    if (isSliceAxis(axis) && hasWide) {
      return { ok: false, error: `Slice move "${raw}" cannot be wide` };
    }

    const layerMode: LayerMode = isSliceAxis(axis)
      ? 'slice'
      : hasWide
        ? 'wide'
        : 'auto';

    tokens.push({ axis, layerMode, turns });
  }

  return { ok: true, tokens };
}

export function oppositeFace(axis: TurnAxisId): TurnAxisId {
  const sp = TURN_AXIS_SPEC[axis];
  const oppMap: Record<TurnAxisId, TurnAxisId> = {
    U: 'D',
    D: 'U',
    R: 'L',
    L: 'R',
    F: 'B',
    B: 'F',
    M: 'M',
    E: 'E',
    S: 'S',
  };
  void sp;
  return oppMap[axis];
}
