/**
 * Parse and format LanLan Flower Copter notation.
 *
 * Edge axes (12): UF, UR, UB, UL, FR, FL, BR, BL, DF, DR, DB, DL
 *   - `UF`          = 180° half-turn
 *   - `UF+` / `UF-` = first jumble stop clockwise (`+`, dir = -1) / anticlockwise (`-`, dir = +1)
 *   - `UF2+` / `UF2-` = second jumble stop clockwise / anticlockwise
 *
 * Corner axes (8): UFR, UFL, UBR, UBL, DFR, DFL, DBR, DBL
 *   - `UFR`  = 120° clockwise (or snap to alignment if offset by 60°)
 *   - `UFR'` = 120° anticlockwise (or snap to alignment)
 *   - `UFR2` = 240° clockwise (= UFR')
 *   - `UFR+` / `UFR-` = 60° vertex-midway jumble stop clockwise / anticlockwise (unlocks equatorial edges!)
 *   - `UFR2+` / `UFR2-` = 180° corner jumble stop
 *
 * Supports grouping & repeat syntax: `(UFR UF UFR' UF) X 6`, `[UL- FR- UF FR+ UL+]'`.
 */

import { ALIGN_TOL } from './config';
import { AXIS_NAMES, CORNER_MIDWAY, CORNER_STEP, axisKind } from './geometry';
import type { FlowerCopterState, Stop, Turn, TurnDir } from './state';

export type Move =
  | { readonly kind: 'half'; readonly axis: number }
  | { readonly kind: 'jumble'; readonly axis: number; readonly index: number; readonly dir: TurnDir }
  | { readonly kind: 'corner'; readonly axis: number; readonly step: 1 | 2; readonly dir: TurnDir };

const AXIS_BY_LOWER = new Map<string, number>(AXIS_NAMES.map((n, i) => [n.toLowerCase(), i]));

function isOddCornerStop(angle: number): boolean {
  return (
    Math.abs(angle - CORNER_MIDWAY) < 0.05 ||
    Math.abs(angle - Math.PI) < 0.05 ||
    Math.abs(angle - 5 * CORNER_MIDWAY) < 0.05
  );
}

export function formatMove(m: Move): string {
  const base = AXIS_NAMES[m.axis];
  if (m.kind === 'half') return base;
  if (m.kind === 'jumble') {
    const idx = m.index > 1 ? String(m.index) : '';
    return `${base}${idx}${m.dir < 0 ? '+' : '-'}`;
  }
  const s = m.step === 2 ? '2' : '';
  return `${base}${s}${m.dir > 0 ? "'" : ''}`;
}

export function invertMove(m: Move): Move {
  if (m.kind === 'half') return m;
  return { ...m, dir: (m.dir > 0 ? -1 : 1) as TurnDir };
}

/** Expand brackets and repeat counts (`(A B) X 3`, `[A B]'`), then parse tokens. */
export function parseSequence(input: string): Move[] {
  const cleaned = input.replace(/′/g, "'").replace(/−/g, '-');
  const out: Move[] = [];
  let pos = 0;

  const skipWs = () => {
    while (pos < cleaned.length && /[\s,]/.test(cleaned[pos])) pos++;
  };

  const parseBlock = (close?: string): Move[] => {
    const seq: Move[] = [];
    while (pos < cleaned.length) {
      skipWs();
      if (pos >= cleaned.length) break;
      const ch = cleaned[pos];
      if (ch === close) {
        pos++;
        break;
      }
      if (ch === '(' || ch === '[') {
        const end = ch === '(' ? ')' : ']';
        pos++;
        let inner = parseBlock(end);
        skipWs();
        let invert = false;
        let reps = 1;
        if (cleaned[pos] === "'") {
          invert = true;
          pos++;
        }
        skipWs();
        const mul = /^(?:[xX*]\s*(\d+))/.exec(cleaned.slice(pos));
        if (mul) {
          reps = Math.max(1, parseInt(mul[1], 10));
          pos += mul[0].length;
        }
        if (cleaned[pos] === "'" && !invert) {
          invert = true;
          pos++;
        }
        if (invert) inner = [...inner].reverse().map(invertMove);
        for (let r = 0; r < reps; r++) seq.push(...inner);
        continue;
      }

      const tok = /^([A-Za-z]{2,3})([123])?([+\-'])?/.exec(cleaned.slice(pos));
      if (!tok) throw new Error(`Unexpected token near "${cleaned.slice(pos, pos + 16)}"`);
      pos += tok[0].length;
      const axis = AXIS_BY_LOWER.get(tok[1].toLowerCase());
      if (axis === undefined) throw new Error(`Unknown axis "${tok[1]}"`);
      const kind = axisKind(axis);
      const num = tok[2] ? parseInt(tok[2], 10) : undefined;
      const mod = tok[3];

      if (kind === 'C') {
        if (mod === '+' || mod === '-') {
          const dir: TurnDir = mod === '+' ? -1 : 1;
          seq.push({ kind: 'jumble', axis, index: num ?? 1, dir });
        } else {
          const step: 1 | 2 = num === 2 ? 2 : 1;
          if (num && num !== 1 && num !== 2) throw new Error(`Corner "${AXIS_NAMES[axis]}" only has 120°/240° steps`);
          const dir: TurnDir = mod === "'" ? 1 : -1;
          seq.push({ kind: 'corner', axis, step, dir });
        }
      } else {
        if (mod === '+' || mod === '-') {
          const dir: TurnDir = mod === '+' ? -1 : 1;
          seq.push({ kind: 'jumble', axis, index: num ?? 1, dir });
        } else {
          if (num && num !== 1) throw new Error(`Edge "${AXIS_NAMES[axis]}" half-turn cannot take suffix ${num}`);
          seq.push({ kind: 'half', axis });
        }
      }
    }
    return seq;
  };

  out.push(...parseBlock());
  return out;
}

function cornerJumbleStops(stops: readonly Stop[]): Stop[] {
  const odd = stops.filter((s) => isOddCornerStop(s.angle));
  return odd.length > 0 ? odd : stops.filter((s) => !s.isFull);
}

/** Resolve a parsed `Move` on `state` into an executable `Turn`, or null if blocked / unavailable. */
export function resolveMove(state: FlowerCopterState, move: Move): Turn | null {
  if (!state.canTurn(move.axis)) return null;
  if (move.kind === 'half') {
    const stops = state.stops(move.axis, -1);
    const half = stops.find((s) => Math.abs(s.angle - Math.PI) < ALIGN_TOL * 10);
    return half ? half.turn : null;
  }
  if (move.kind === 'corner') {
    const stops = state.stops(move.axis, move.dir).filter((s) => s.isFull);
    const idx = move.step - 1;
    return idx >= 0 && idx < stops.length ? stops[idx].turn : null;
  }
  const allStops = state.stops(move.axis, move.dir);
  const jumbles = axisKind(move.axis) === 'C' ? cornerJumbleStops(allStops) : allStops.filter((s) => !s.isFull);
  const idx = move.index - 1;
  return idx >= 0 && idx < jumbles.length ? jumbles[idx].turn : null;
}

/** Name a `Turn` executed from `state` in the given turn direction. */
export function nameTurn(state: FlowerCopterState, turn: Turn, preferredDir?: TurnDir): Move {
  const dir: TurnDir = preferredDir ?? (turn.angle > 0 ? 1 : -1);
  const mag = Math.abs(turn.angle);
  if (axisKind(turn.axis) === 'C') {
    if (isOddCornerStop(mag)) {
      const jumbles = cornerJumbleStops(state.stops(turn.axis, dir));
      let bestIdx = 0;
      let bestDiff = Infinity;
      for (let i = 0; i < jumbles.length; i++) {
        const d = Math.abs(jumbles[i].angle - mag);
        if (d < bestDiff) {
          bestDiff = d;
          bestIdx = i;
        }
      }
      return { kind: 'jumble', axis: turn.axis, index: bestIdx + 1, dir };
    }
    const step: 1 | 2 = Math.abs(mag - 2 * CORNER_STEP) < 0.1 ? 2 : 1;
    return { kind: 'corner', axis: turn.axis, step, dir };
  }
  if (Math.abs(mag - Math.PI) < 0.05) {
    return { kind: 'half', axis: turn.axis };
  }
  const jumbles = state.stops(turn.axis, dir).filter((s) => !s.isFull);
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < jumbles.length; i++) {
    const d = Math.abs(jumbles[i].angle - mag);
    if (d < bestDiff) {
      bestDiff = d;
      bestIdx = i;
    }
  }
  return { kind: 'jumble', axis: turn.axis, index: bestIdx + 1, dir };
}
