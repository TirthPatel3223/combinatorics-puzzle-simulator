import {
  AXIS_ORDER,
  type AxisId,
  CANONICAL_STOPS,
  STOP_PRIMARY_RAD,
  STOP_STORED_RAD,
  STOP_WIDE_RAD,
} from './geometry';
import { type HexMove, HexState } from './state';

/**
 * Notation for the Galaxy Hexastar Prism.
 *
 * Axes:
 *   B1 .. B12    the 12 tilted halves (B1..B6 tilt up +26.57 deg; B7..B12 tilt down -26.57 deg)
 *   M1 .. M6     the 6 middle slices between antipodal half pairs (M1 between B1 and B10, ...)
 *
 * Suffixes:
 *   (none) / '       primary dipyramid turn +-104.48 deg (arccos(-1/4), e.g. `B1`, `M5'`)
 *   + / -            next alignment stop CW / CCW in the current state (e.g. `B1+`, `M1-`)
 *   +<deg> / -<deg>  turn to the stop near `<deg>` degrees CW / CCW (e.g. `M1+47`, `B1-151`, `B1+58`)
 *   .1 / .2 / .3     canonical stop index: .1 = 46.57 deg, .2 = 104.48 deg, .3 = 151.05 deg (+ optional `'`)
 */
export interface ParsedToken {
  readonly raw: string;
  readonly axis: AxisId;
  readonly dir: 1 | -1;
  readonly target: 'primary' | 'next' | { readonly deg: number } | { readonly canonical: 1 | 2 | 3 };
}

const RAD = Math.PI / 180;
const TOKEN = /^(B(?:1[0-2]|[1-9])|M[1-6])(?:([+\-−])(\d+(?:\.\d+)?)?|\.([1-3])(')?|('))?$/;

const CANONICAL_BY_DEG: readonly { readonly deg: number; readonly rad: number }[] = [
  { deg: STOP_STORED_RAD / RAD, rad: STOP_STORED_RAD }, // 46.57 deg
  { deg: (STOP_PRIMARY_RAD - STOP_STORED_RAD) / RAD, rad: STOP_PRIMARY_RAD - STOP_STORED_RAD }, // 57.91 deg
  { deg: STOP_PRIMARY_RAD / RAD, rad: STOP_PRIMARY_RAD }, // 104.48 deg
  { deg: STOP_WIDE_RAD / RAD, rad: STOP_WIDE_RAD }, // 151.05 deg
  { deg: (2 * Math.PI - STOP_WIDE_RAD) / RAD, rad: 2 * Math.PI - STOP_WIDE_RAD }, // 208.96 deg
  { deg: (2 * Math.PI - STOP_PRIMARY_RAD) / RAD, rad: 2 * Math.PI - STOP_PRIMARY_RAD }, // 255.52 deg
  { deg: (2 * Math.PI - STOP_STORED_RAD) / RAD, rad: 2 * Math.PI - STOP_STORED_RAD }, // 313.43 deg
];

function snapCanonicalRad(deg: number): number | null {
  for (const c of CANONICAL_BY_DEG) {
    if (Math.abs(c.deg - deg) < 1.2) return c.rad;
  }
  return null;
}

export function parseTokens(text: string): ParsedToken[] {
  const out: ParsedToken[] = [];
  const tokens = text
    .replace(/[(),;]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0);
  for (const raw of tokens) {
    const m = TOKEN.exec(raw.toUpperCase());
    if (!m) throw new Error(`Unknown move "${raw}"`);
    const axis = m[1] as AxisId;
    if (!AXIS_ORDER.includes(axis)) throw new Error(`Unknown axis "${axis}"`);

    const sign = m[2];
    const degStr = m[3];
    const dotIdx = m[4];
    const dotPrime = m[5];
    const barePrime = m[6];

    if (sign) {
      const dir: 1 | -1 = sign === '+' ? 1 : -1;
      if (degStr) {
        const deg = Number(degStr);
        if (!Number.isFinite(deg) || deg <= 0 || deg >= 360) throw new Error(`Invalid angle in "${raw}"`);
        out.push({ raw, axis, dir, target: { deg } });
      } else {
        out.push({ raw, axis, dir, target: 'next' });
      }
    } else if (dotIdx) {
      const idx = Number(dotIdx) as 1 | 2 | 3;
      const dir: 1 | -1 = dotPrime ? -1 : 1;
      out.push({ raw, axis, dir, target: { canonical: idx } });
    } else {
      const dir: 1 | -1 = barePrime ? -1 : 1;
      out.push({ raw, axis, dir, target: 'primary' });
    }
  }
  return out;
}

/**
 * Resolve a parsed algorithm against `startState` (defaults to solved). Uses dynamic stop finding
 * for `+` / `-` and `+<deg>` / `-<deg>` tokens so exact stop angles are matched in any state.
 */
export function resolveAlgorithm(
  text: string,
  startState: HexState = new HexState(),
): { readonly moves: HexMove[]; readonly error?: string } {
  let tokens: ParsedToken[];
  try {
    tokens = parseTokens(text);
  } catch (err) {
    return { moves: [], error: err instanceof Error ? err.message : 'Invalid algorithm' };
  }
  const dry = startState.clone();
  const moves: HexMove[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const chk = dry.checkTurn(t.axis);
    if (!chk.ok) {
      return {
        moves: [],
        error: `Move #${i + 1} (${t.raw}) is blocked: ${chk.straddlers.length} piece(s) straddle the ${t.axis} cut`,
      };
    }
    let angleRad: number;
    if (t.target === 'primary') {
      angleRad = t.dir * STOP_PRIMARY_RAD;
    } else if (t.target === 'next') {
      const st = dry.nextStop(t.axis, t.dir);
      if (!st) return { moves: [], error: `Move #${i + 1} (${t.raw}): no alignment stop available` };
      angleRad = st.angleRad;
    } else if ('canonical' in t.target) {
      angleRad = t.dir * CANONICAL_STOPS[t.target.canonical - 1];
    } else {
      // Match an exact dynamic stop near the requested degree angle first; fall back to canonical angle.
      const targetDeg = t.target.deg;
      const stops = dry.stops(t.axis, t.dir);
      const hit = stops.find((s) => Math.abs(Math.abs(s.angleRad) / RAD - targetDeg) < 1.5);
      if (hit) {
        angleRad = hit.angleRad;
      } else {
        const snap = snapCanonicalRad(targetDeg);
        if (snap === null) {
          return { moves: [], error: `Move #${i + 1} (${t.raw}): nothing aligns near ${targetDeg}°` };
        }
        angleRad = t.dir * snap;
      }
    }
    const move: HexMove = { axis: t.axis, angleRad };
    dry.applyMut(move);
    moves.push(move);
  }
  return { moves };
}

/** Standalone parser (throws on invalid token); resolves against solved state if no state given. */
export function parseAlgorithm(text: string, state?: HexState): HexMove[] {
  const res = resolveAlgorithm(text, state);
  if (res.error) throw new Error(res.error);
  return res.moves;
}

export function formatMove(m: HexMove): string {
  const deg = Math.abs(m.angleRad) / RAD;
  const sign = m.angleRad >= 0 ? '+' : '-';
  // Primary 104.48 deg turn uses concise `B1` / `B1'` / `M1` / `M1'`.
  if (Math.abs(deg - STOP_PRIMARY_RAD / RAD) < 0.25) {
    return m.angleRad >= 0 ? m.axis : `${m.axis}'`;
  }
  return `${m.axis}${sign}${Math.round(deg)}`;
}

export function formatAlgorithm(moves: readonly HexMove[]): string {
  return moves.map(formatMove).join(' ');
}
