import { AXIS_ORDER, type AxisId } from './geometry';
import { type HexMove, normalizeSteps } from './state';

/**
 * Notation. An axis name, an optional angle and an optional prime:
 *
 *   U  E  D          the top layer, the middle slice, the bottom layer
 *   B1 .. B12        the 12 halves (B1..B6 tilt up, B7..B12 tilt down; azimuth 30, 90, ... degrees)
 *
 * The angle is a number of 30 degree steps after a dot: `U` is 60 degrees (2 steps), `U.1` is 30,
 * `U.3` is 90, `U.6` is 180. A prime turns the other way: `U'`, `B3.1'`.
 */
const TOKEN = /^(U|E|D|B(?:1[0-2]|[1-9]))(?:\.([1-9]|1[0-2]))?(')?$/;
const DEFAULT_STEPS = 2;

export function parseAlgorithm(text: string): HexMove[] {
  const out: HexMove[] = [];
  const tokens = text
    .replace(/[(),;]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0);
  for (const raw of tokens) {
    const m = TOKEN.exec(raw);
    if (!m) throw new Error(`Unknown move "${raw}"`);
    const axis = m[1] as AxisId;
    if (!AXIS_ORDER.includes(axis)) throw new Error(`Unknown axis "${axis}"`);
    const n = m[2] ? Number(m[2]) : DEFAULT_STEPS;
    const steps = normalizeSteps(m[3] ? -n : n);
    if (steps === 0) throw new Error(`"${raw}" is a full turn`);
    out.push({ axis, steps });
  }
  return out;
}

export function formatMove(m: HexMove): string {
  const s = normalizeSteps(m.steps);
  const n = Math.abs(s);
  const angle = n === DEFAULT_STEPS ? '' : `.${n}`;
  return `${m.axis}${angle}${s < 0 ? "'" : ''}`;
}

export function formatAlgorithm(moves: readonly HexMove[]): string {
  return moves.map(formatMove).join(' ');
}
