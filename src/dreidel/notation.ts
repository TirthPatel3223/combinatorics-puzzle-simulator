import { CORNERS, cornerByName, isLayerTurn } from './geometry';
import type { DreidelState, Turn } from './state';

/**
 * Notation of the Dreidel.
 *
 *  - Face and slice turns, uppercase: R L U D F B and the slices M E S, a quarter turn clockwise
 *    seen from the face (M follows L, E follows D, S follows F). `R'` anticlockwise, `R2` a half turn.
 *  - Corner turns, lowercase: `ufr` = 60 degrees clockwise seen from outside, `ufr'` anticlockwise,
 *    `ufr2` = 120, `ufr3` = 180. The letters can come in any order (`ufr`, `rfu`, ...).
 *  - `( ... )3` repeats, `( ... )'` inverts, `[A, B]` is the commutator A B A' B'.
 */

export interface Notated {
  readonly turn: string;
  /** +1 clockwise (as notated), -1 anticlockwise. */
  readonly dir: 1 | -1;
  /** 90 or 180 for layers; 60, 120 or 180 for corners. */
  readonly degrees: number;
}

export interface AppliedTurn extends Turn {
  readonly label: string;
}

const RAD = Math.PI / 180;
const SQRT3_2 = Math.sqrt(3) / 2;

function cosSin(degrees: number): [number, number] {
  switch (Math.round(degrees)) {
    case 60:
      return [0.5, SQRT3_2];
    case 90:
      return [0, 1];
    case 120:
      return [-0.5, SQRT3_2];
    case 180:
      return [-1, 0];
    default:
      return [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];
  }
}

export function labelFor(turn: string, dir: 1 | -1, degrees: number): string {
  const d = Math.round(degrees);
  if (isLayerTurn(turn)) return d === 180 ? `${turn}2` : dir > 0 ? turn : `${turn}'`;
  const base = d === 60 ? turn : d === 120 ? `${turn}2` : `${turn}3`;
  return d === 180 || dir > 0 ? base : `${base}'`;
}

export function turnFor(turn: string, dir: 1 | -1, degrees: number): AppliedTurn {
  const [c, s] = cosSin(degrees);
  const sign = degrees === 180 ? 1 : -dir;
  return { turn, angle: sign * degrees * RAD, c, s: sign * s, label: labelFor(turn, dir, degrees) };
}

export function invertTurn(t: AppliedTurn): AppliedTurn {
  const degrees = Math.round(Math.abs(t.angle) / RAD);
  if (degrees === 180) return t;
  // an applied turn has angle = -dir * degrees, so the inverse has the opposite direction
  const dir: 1 | -1 = t.angle > 0 ? 1 : -1;
  return { turn: t.turn, angle: -t.angle, c: t.c, s: -t.s, label: labelFor(t.turn, dir, degrees) };
}

export function invertNotated(seq: readonly Notated[]): Notated[] {
  return [...seq].reverse().map((n) => ({ ...n, dir: (-n.dir) as 1 | -1 }));
}

export const formatNotated = (n: Notated): string => labelFor(n.turn, n.dir, n.degrees);

/** The canonical lowercase name ('ufr') of a corner turn written with its letters in any order. */
export function cornerTurnOf(letters: string): string | null {
  const up = letters.toUpperCase();
  const set = [...up].sort().join('');
  const hit = CORNERS.find((c) => [...c.name].sort().join('') === set);
  return hit ? hit.turn : null;
}

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN =
  /\s*(?:([udfbrl]{3})(\d?)(')?|([RLUDFBMES])(\d?)(')?|([([])|(\))\s*(')?\s*(?:[Xx×]\s*)?(\d*)\s*(')?|(\])\s*(\d*)\s*(')?|(,))/y;

interface Frame {
  readonly kind: '(' | '[' | '';
  parts: Notated[][];
}

function power(moves: Notated[], times: number, undo: boolean): Notated[] {
  const group = undo ? invertNotated(moves) : moves;
  return Array.from({ length: times }, () => group).flat();
}

/** Parse a move sequence. */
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
        error: `Unexpected "${src.slice(at, at + 12).trim()}". Faces and slices are uppercase (R U F L D B M E S), corner turns lowercase (ufr).`,
      };
    }
    const cornerLetters = m[1];
    const layer = m[4];
    if (cornerLetters !== undefined) {
      const turn = cornerTurnOf(cornerLetters);
      if (!turn) return { ok: false, error: `"${cornerLetters}" is not a corner (e.g. ufr, dbl).` };
      const n = (((m[2] ? Number(m[2]) : 1) % 6) + 6) % 6;
      const rawDir: 1 | -1 = m[3] ? -1 : 1;
      if (n !== 0) {
        const deg = n * 60;
        if (deg > 180) push([{ turn, dir: (-rawDir) as 1 | -1, degrees: 360 - deg }]);
        else push([{ turn, dir: rawDir, degrees: deg }]);
      }
    } else if (layer !== undefined) {
      const n = (((m[5] ? Number(m[5]) : 1) % 4) + 4) % 4;
      const rawDir: 1 | -1 = m[6] ? -1 : 1;
      if (n === 1) push([{ turn: layer, dir: rawDir, degrees: 90 }]);
      else if (n === 2) push([{ turn: layer, dir: rawDir, degrees: 180 }]);
      else if (n === 3) push([{ turn: layer, dir: (-rawDir) as 1 | -1, degrees: 90 }]);
    } else if (m[7] !== undefined) {
      stack.push({ kind: m[7] as '(' | '[', parts: [[]] });
    } else if (m[15] !== undefined) {
      if (top().kind !== '[' || top().parts.length > 1) return { ok: false, error: 'Unexpected "," outside [A, B].' };
      top().parts.push([]);
    } else if (m[8] !== undefined) {
      const frame = stack.pop()!;
      if (frame.kind !== '(') return { ok: false, error: 'Unmatched ")".' };
      push(power(frame.parts[0], m[10] ? Number(m[10]) : 1, !!(m[9] || m[11])));
    } else {
      const frame = stack.pop()!;
      if (frame.kind !== '[') return { ok: false, error: 'Unmatched "]".' };
      const [x, y] = frame.parts;
      const body = y ? [...x, ...y, ...invertNotated(x), ...invertNotated(y)] : x;
      push(power(body, m[13] ? Number(m[13]) : 1, !!m[14]));
    }
  }
  if (stack.length !== 1) return { ok: false, error: 'Unmatched bracket.' };
  return { ok: true, turns: stack[0].parts[0] };
}

export type Resolved =
  | { readonly ok: true; readonly turn: AppliedTurn }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

export function resolveTurn(state: DreidelState, n: Notated): Resolved {
  const check = state.turnCheck(n.turn);
  if (!check.ok) {
    return { ok: false, reason: `${n.turn} is blocked by a piece across its cut`, blockers: check.blockers };
  }
  return { ok: true, turn: turnFor(n.turn, n.dir, n.degrees) };
}

export function resolveAlgorithm(
  state: DreidelState,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[] } | { ok: false; error: string; at: number; blockers?: readonly number[] } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) return { ok: false, error: `Move ${k + 1} (${formatNotated(turns[k])}): ${r.reason}.`, at: k, blockers: r.blockers };
    st.apply(r.turn);
    out.push(r.turn);
  }
  return { ok: true, turns: out };
}

export { cornerByName };
