import { type MixupVariant, VARIANT_INFO } from './config';
import { type TurnName, isCircleTurn, isSkewbTurn, turnOf } from './geometry';
import { type Mixup1State, type Turn } from './state';

/**
 * Notation for the MFJS MeiLong Skewb Mixup series (I, II, III):
 *   - 3-letter Skewb corner turns (`UFR`..`DBL`):
 *       UFR / UFR' = ±120°, UFR+60 / UFR-60 (or UFR+ / UFR-) = ±60°.
 *   - 2-letter Circle turns (`UF`..`BL`, either order):
 *       V1: UB = 180°
 *       V2: UB / UB' = ±90°, UB2 = 180°
 *       V3: UB / UB' = ±60°, UB2 / UB2' = ±120°, UB3 = 180°
 *   - Supports grouping `(seq)n`, `(seq)'`, and commutators `[A, B] = A B A' B'`.
 */

export interface Notated {
  readonly turn: TurnName;
  readonly dir: 1 | -1;
  readonly degrees: number;
}

export interface AppliedTurn extends Turn {
  readonly label: string;
}

const RAD = Math.PI / 180;

export function labelFor(turn: TurnName, dir: 1 | -1, degrees: number, variant: MixupVariant = 1): string {
  const d = ((Math.round(degrees) % 360) + 360) % 360;
  if (isCircleTurn(turn)) {
    const step = VARIANT_INFO[variant].circleStepDeg;
    if (d === 180) {
      if (variant === 1) return turn;
      return `${turn}${Math.round(180 / step)}`;
    }
    if (d === step) return dir > 0 ? turn : `${turn}'`;
    const mult = Math.round(d / step);
    return dir > 0 ? `${turn}${mult}` : `${turn}${mult}'`;
  }
  if (d === 120) return dir > 0 ? turn : `${turn}'`;
  if (d === 60) return `${turn}${dir > 0 ? '+60' : '-60'}`;
  return `${turn}${dir > 0 ? '+' : '-'}${d}`;
}

export function turnFor(turn: TurnName, dir: 1 | -1, degrees: number, variant: MixupVariant = 1): AppliedTurn {
  if (isCircleTurn(turn)) {
    return {
      turn,
      angle: -dir * degrees * RAD,
      steps60: Math.round(degrees / 60),
      label: labelFor(turn, dir, degrees, variant),
    };
  }
  const angle = -dir * degrees * RAD;
  const rawSteps = Math.round(degrees / 60);
  const steps60 = -dir * rawSteps;
  return { turn, angle, steps60, label: labelFor(turn, dir, degrees, variant) };
}

export function invertTurn(t: AppliedTurn, variant: MixupVariant = 1): AppliedTurn {
  if (isCircleTurn(t.turn)) {
    const degrees = Math.round(Math.abs(t.angle) / RAD);
    const dir: 1 | -1 = t.angle > 0 ? 1 : -1;
    return {
      turn: t.turn,
      angle: -t.angle,
      steps60: t.steps60,
      label: labelFor(t.turn, dir, degrees, variant),
    };
  }
  const degrees = Math.round(Math.abs(t.angle) / RAD / 60) * 60;
  const dir: 1 | -1 = t.angle > 0 ? 1 : -1;
  return {
    turn: t.turn,
    angle: -t.angle,
    steps60: -t.steps60,
    label: labelFor(t.turn, dir, degrees, variant),
  };
}

export function invertNotated(seq: readonly Notated[]): Notated[] {
  return [...seq].reverse().map((n) => ({ ...n, dir: (-n.dir) as 1 | -1 }));
}

export function formatNotated(n: Notated, variant: MixupVariant = 1): string {
  return labelFor(n.turn, n.dir, n.degrees, variant);
}

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN = /\s*(?:([UDFBRLudfbrl]{2,3})(?:([+\-−])(\d{0,3})|(\d*)\s*('?))|([([])|(\))\s*('?)\s*(?:[Xx×]\s*)?(\d*)\s*('?)|(\])\s*(\d*)\s*('?)|(,))/y;

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Notated[][];
}

function power(moves: Notated[], times: number, undo: boolean): Notated[] {
  const group = undo ? invertNotated(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

export function parseTurns(text: string, variant: MixupVariant = 1): ParseResult {
  const src = text.replace(/[’′]/g, "'").trim();
  if (!src) return { ok: true, turns: [] };
  const stack: Frame[] = [{ kind: '', parts: [[]] }];
  const top = () => stack[stack.length - 1];
  const push = (moves: Notated[]) => top().parts[top().parts.length - 1].push(...moves);
  TOKEN.lastIndex = 0;

  const circleStep = VARIANT_INFO[variant].circleStepDeg;
  const circlePeriod = Math.round(360 / circleStep);

  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(src);
    if (!m) {
      return {
        ok: false,
        error: `Unexpected "${src.slice(at, at + 12)}". Use 3-letter Skewb turns (UFR, UFR+60) and 2-letter circle turns (UB, FL).`,
      };
    }
    const [, rawName, sign, degStr, countStr, prime, open, close, undoFirst, times, undo, end, endTimes, endUndo, comma] = m;
    if (rawName !== undefined) {
      const turn = turnOf(rawName);
      if (!turn) {
        return { ok: false, error: `"${rawName}" is not a valid Skewb corner (UFR..DBL) or adjacent face pair (UF..BL).` };
      }
      if (isCircleTurn(turn)) {
        if (sign !== undefined) {
          const deg = degStr ? Number(degStr) : circleStep;
          if (deg === 0 || deg % circleStep !== 0) {
            return {
              ok: false,
              error: `${rawName}${sign}${degStr}: circle turns on ${VARIANT_INFO[variant].name} must be multiples of ${circleStep}°.`,
            };
          }
          const dir: 1 | -1 = sign === '+' ? 1 : -1;
          const mod = ((deg % 360) + 360) % 360;
          if (mod !== 0) {
            if (mod > 180) push([{ turn, dir: (-dir) as 1 | -1, degrees: 360 - mod }]);
            else push([{ turn, dir, degrees: mod }]);
          }
        } else {
          const n = ((countStr ? Number(countStr) : 1) % circlePeriod + circlePeriod) % circlePeriod;
          const rawDir: 1 | -1 = prime ? -1 : 1;
          if (n !== 0) {
            const deg = n * circleStep;
            if (deg > 180) push([{ turn, dir: (-rawDir) as 1 | -1, degrees: 360 - deg }]);
            else push([{ turn, dir: rawDir, degrees: deg }]);
          }
        }
      } else if (sign !== undefined) {
        const deg = degStr ? Number(degStr) : 60;
        if (deg === 0 || deg % 60 !== 0) {
          return { ok: false, error: `${rawName}${sign}${degStr}: Skewb turns must be multiples of 60° (e.g. ${turn}+60 or ${turn}).` };
        }
        const dir: 1 | -1 = sign === '+' ? 1 : -1;
        const mod = ((deg % 360) + 360) % 360;
        if (mod !== 0) {
          if (mod > 180) push([{ turn, dir: (-dir) as 1 | -1, degrees: 360 - mod }]);
          else push([{ turn, dir, degrees: mod }]);
        }
      } else {
        const n = ((countStr ? Number(countStr) : 1) % 3 + 3) % 3;
        const rawDir: 1 | -1 = prime ? -1 : 1;
        if (n !== 0) {
          const deg = n * 120;
          if (deg > 180) push([{ turn, dir: (-rawDir) as 1 | -1, degrees: 360 - deg }]);
          else push([{ turn, dir: rawDir, degrees: deg }]);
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
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

export function resolveTurn(state: Mixup1State, n: Notated): Resolved {
  const steps60 = isSkewbTurn(n.turn) ? -n.dir * Math.round(n.degrees / 60) : Math.round(n.degrees / 60);
  const check = state.turnCheck(n.turn, steps60);
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason ?? `${n.turn} is blocked`,
      blockers: check.blockers,
    };
  }
  return { ok: true, turn: turnFor(n.turn, n.dir, n.degrees, state.model.variant) };
}

export function resolveAlgorithm(
  state: Mixup1State,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[] } | { ok: false; error: string; at: number; blockers?: readonly number[] } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) {
      return {
        ok: false,
        error: `Move ${k + 1} (${formatNotated(turns[k], state.model.variant)}): ${r.reason}.`,
        at: k,
        blockers: r.blockers,
      };
    }
    st.apply(r.turn);
    out.push(r.turn);
  }
  return { ok: true, turns: out };
}

export function examplesFor(variant: MixupVariant): ReadonlyArray<{ readonly name: string; readonly text: string }> {
  if (variant === 1) {
    return [
      { name: 'Half-circle 2-swap (U-B)', text: 'UFR+60 UB UFR-60' },
      { name: 'Triple half-circle swap', text: 'UFR+60 UB FL DR UFR-60' },
      { name: 'Pure half-circle 3-cycle', text: '[UFR+60 UB UFR-60, UFR]' },
      { name: 'Skewb Sledgehammer', text: "UFR' UFL UFR UFL'" },
    ];
  }
  if (variant === 2) {
    return [
      { name: 'Quarter-circle 90° wing', text: 'UFR+60 UB UFR-60' },
      { name: 'Shape-shift & Skewb mix', text: "UFR+60 UB FL' UFR-60 UFL" },
      { name: 'Wing 4-cycle commutator', text: '[UFR+60 UB UFR-60, UFR]' },
      { name: 'Flat 180° 2-swap', text: 'UFR+60 UB2 UFR-60' },
    ];
  }
  return [
    { name: 'Sector 60° wing', text: 'UFR+60 UB UFR-60' },
    { name: 'Shape-shift & Skewb mix', text: "UFR+60 UB FL' DR2 UFR-60 UFL" },
    { name: 'Sector commutator', text: '[UFR+60 UB UFR-60, UFR]' },
    { name: 'Flat 180° 2-swap', text: 'UFR+60 UB3 UFR-60' },
  ];
}

export const EXAMPLES = examplesFor(1);
