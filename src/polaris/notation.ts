import { CORNERS, type TurnName, isSkewbTurn, turnOf } from './geometry';
import { type PolarisState, type Turn } from './state';

/**
 * Notation for the MFJS MeiLong Polaris Cube:
 *   - Lowercase (ufr, ufl, ...): 60° corner cap twist (+60° CW seen from outside, ufr' = -60°,
 *     ufr2 = +120°, ufr2' = -120°, ufr3 = 180°, or explicit ufr+60 / ufr-120).
 *   - Uppercase (UFR, UFL, ...): 120° Skewb half turn (+120° CW, UFR' = -120°, or UFR+120).
 *     Legal when all 6 equatorial corners around that Skewb cut are rotated by 60° mod 120°.
 *   - Parentheses repeat/invert: (UFR' UFL UFR UFL')3.
 *   - Square brackets are commutators: [A, B] = A B A' B'.
 */

export interface Notated {
  readonly turn: TurnName;
  /** +1 clockwise seen from outside, -1 anticlockwise. */
  readonly dir: 1 | -1;
  /** Magnitude in degrees (multiple of 60 for corners, 120 for Skewb). */
  readonly degrees: number;
}

export interface AppliedTurn extends Turn {
  readonly label: string;
}

const RAD = Math.PI / 180;

export function labelFor(turn: TurnName, dir: 1 | -1, degrees: number): string {
  const d = ((Math.round(degrees) % 360) + 360) % 360;
  if (isSkewbTurn(turn)) {
    return dir > 0 ? turn : `${turn}'`;
  }
  if (d === 60) return dir > 0 ? turn : `${turn}'`;
  if (d === 120) return dir > 0 ? `${turn}2` : `${turn}2'`;
  if (d === 180) return `${turn}3`;
  return `${turn}${dir > 0 ? '+' : '-'}${d}`;
}

export function turnFor(turn: TurnName, dir: 1 | -1, degrees: number): AppliedTurn {
  const angle = -dir * degrees * RAD;
  const rawSteps = Math.round(degrees / 60);
  const steps60 = -dir * rawSteps;
  return { turn, angle, steps60, label: labelFor(turn, dir, degrees) };
}

export function invertTurn(t: AppliedTurn): AppliedTurn {
  const degrees = Math.round((Math.abs(t.angle) / RAD) / 60) * 60;
  const dir: 1 | -1 = t.angle > 0 ? 1 : -1; // original was -dir*deg, so inverse is opposite
  return {
    turn: t.turn,
    angle: -t.angle,
    steps60: -t.steps60,
    label: labelFor(t.turn, dir, degrees),
  };
}

export function invertNotated(seq: readonly Notated[]): Notated[] {
  return [...seq].reverse().map((n) => ({ ...n, dir: (-n.dir) as 1 | -1 }));
}

export function formatNotated(n: Notated): string {
  return labelFor(n.turn, n.dir, n.degrees);
}

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN = /\s*(?:([UDFBRLudfbrl]{3})(?:([+\-−])(\d{1,3})|(\d*)\s*('?))|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Notated[][];
}

function power(moves: Notated[], times: number, undo: boolean): Notated[] {
  const group = undo ? invertNotated(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

/** Parse a move sequence with optional grouping (...) and commutators [A, B]. */
export function parseTurns(text: string): ParseResult {
  const src = text.replace(/[’′]/g, "'").trim();
  if (!src) return { ok: true, turns: [] };
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Notated[]) => top().parts[top().parts.length - 1].push(...moves);
  TOKEN.lastIndex = 0;

  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(src);
    if (!m) {
      return {
        ok: false,
        error: `Unexpected "${src.slice(at, at + 12)}". Use lowercase (ufr) for 60° corner twists and uppercase (UFR) for 120° Skewb turns.`,
      };
    }
    const [, rawName, sign, degStr, countStr, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = m;
    if (rawName !== undefined) {
      const turn = turnOf(rawName);
      if (!turn) {
        const up = rawName.toUpperCase();
        const lo = rawName.toLowerCase();
        if (rawName !== up && rawName !== lo) {
          return { ok: false, error: `Write "${rawName}" in all lowercase (60° corner) or all uppercase (120° Skewb).` };
        }
        return { ok: false, error: `"${rawName}" is not a valid corner name (e.g. ufr, UFR).` };
      }
      if (sign !== undefined) {
        const deg = Number(degStr);
        const step = isSkewbTurn(turn) ? 120 : 60;
        if (deg === 0 || deg % step !== 0) {
          return { ok: false, error: `${rawName}${sign}${deg}: ${isSkewbTurn(turn) ? 'Skewb turns' : 'corner twists'} must be multiples of ${step}°.` };
        }
        const dir: 1 | -1 = sign === '+' ? 1 : -1;
        const mod = ((deg % 360) + 360) % 360;
        if (mod !== 0) {
          if (mod > 180) {
            push([{ turn, dir: (-dir) as 1 | -1, degrees: 360 - mod }]);
          } else {
            push([{ turn, dir, degrees: mod }]);
          }
        }
      } else {
        const unit = isSkewbTurn(turn) ? 120 : 60;
        const period = isSkewbTurn(turn) ? 3 : 6;
        const n = ((countStr ? Number(countStr) : 1) % period + period) % period;
        const rawDir: 1 | -1 = prime ? -1 : 1;
        if (n !== 0) {
          const deg = n * unit;
          if (deg > 180) {
            push([{ turn, dir: (-rawDir) as 1 | -1, degrees: 360 - deg }]);
          } else {
            push([{ turn, dir: rawDir, degrees: deg }]);
          }
        }
      }
    } else if (open !== undefined) {
      stack.push({ kind: open as '(' | '[', parts: [[]] });
    } else if (comma !== undefined) {
      if (top().kind !== '[' || top().parts.length > 1) return { ok: false, error: 'Unexpected "," outside [A, B].' };
      top().parts.push([]);
    } else if (close !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '(') return { ok: false, error: 'Unmatched ")".' };
      push(power(frame.parts[0], times ? Number(times) : 1, !!(undoFirst || undo)));
    } else if (end !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '[') return { ok: false, error: 'Unmatched "]".' };
      const [x, y] = frame.parts;
      const body = y ? [...x, ...y, ...invertNotated(x), ...invertNotated(y)] : x;
      push(power(body, endTimes ? Number(endTimes) : 1, !!endUndo));
    }
  }
  if (stack.length !== 1) return { ok: false, error: 'Unmatched bracket.' };
  return { ok: true, turns: stack[0].parts[0] };
}

export type Resolved =
  | { readonly ok: true; readonly turn: AppliedTurn }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[]; readonly blockingCorners: readonly number[] };

export function resolveTurn(state: PolarisState, n: Notated): Resolved {
  const check = state.turnCheck(n.turn);
  if (!check.ok) {
    const names = check.blockingCorners.map((ci) => CORNERS[ci].name).join(', ');
    return {
      ok: false,
      reason: `Twist ${names} by 60° first to unlock ${n.turn}`,
      blockers: check.blockers,
      blockingCorners: check.blockingCorners,
    };
  }
  return { ok: true, turn: turnFor(n.turn, n.dir, n.degrees) };
}

export function resolveAlgorithm(
  state: PolarisState,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[] } | { ok: false; error: string; at: number; blockers?: readonly number[] } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) {
      return { ok: false, error: `Move ${k + 1} (${formatNotated(turns[k])}): ${r.reason}.`, at: k, blockers: r.blockers };
    }
    st.apply(r.turn);
    out.push(r.turn);
  }
  return { ok: true, turns: out };
}

export const ALL_60_SEQUENCE = 'ufr ufl ubr ubl dfr dfl dbr dbl';
export const UNSKEW_60_SEQUENCE = "ufr' ufl' ubr' ubl' dfr' dfl' dbr' dbl'";

/** Verified community / mechanism algorithms shown as clickable examples in the panel. */
export const EXAMPLES: ReadonlyArray<{ readonly name: string; readonly text: string }> = [
  { name: 'Unlock all 8 corners (60°)', text: ALL_60_SEQUENCE },
  { name: 'Skewb Sledgehammer (from skewed)', text: "UFR' UFL UFR UFL'" },
  { name: 'Triple Sledgehammer (4-center swap)', text: `(${ALL_60_SEQUENCE}) (UFR' UFL UFR UFL')3 (${UNSKEW_60_SEQUENCE})` },
  { name: 'Pure edge 5-cycle (0 centers, 0 corners)', text: `(${ALL_60_SEQUENCE}) (UFR ufl2 UFR' ufl2')3 (${UNSKEW_60_SEQUENCE})` },
];
