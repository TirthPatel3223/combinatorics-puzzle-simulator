import { TURNS, type TurnName, turnIndex } from './geometry';
import type { StarminxState, Turn } from './state';

/**
 * Notation. A part is a ring letter and a number: A1-A5 around the white pentagon, B, C, then D around the grey one.
 *   A1 A1'       a third of a turn clockwise / anticlockwise, seen from outside the hexagon
 *   A1+ A1-      to the next stop clockwise / anticlockwise
 *   A1+44.5      to the stop at that angle, to a tenth of a degree (the move list records turns this way)
 */
export interface Notated {
  readonly part: number;
  /** +1 clockwise, -1 anticlockwise. */
  readonly dir: 1 | -1;
  /** 'full' = 120°; 'stop' = the next stop; a number = the stop at that many degrees. */
  readonly to: 'full' | 'stop' | number;
}

export interface AppliedTurn extends Turn {
  readonly label: string;
}

const RAD = Math.PI / 180;
export const FULL = 120;

export function labelFor(part: number, dir: 1 | -1, degrees: number): string {
  const name: TurnName = TURNS[part];
  if (Math.abs(degrees - FULL) < 1e-6) return dir > 0 ? name : `${name}'`;
  return `${name}${dir > 0 ? '+' : '-'}${Number(degrees.toFixed(1))}`;
}

export function turnOf(part: number, angle: number): AppliedTurn {
  return { part, angle, label: labelFor(part, angle < 0 ? 1 : -1, Math.abs(angle) / RAD) };
}

export const thirdTurn = (part: number, dir: 1 | -1): AppliedTurn => turnOf(part, (-dir * 2 * Math.PI) / 3);

export function formatNotated(n: Notated): string {
  if (n.to === 'stop') return `${TURNS[n.part]}${n.dir > 0 ? '+' : '-'}`;
  return labelFor(n.part, n.dir, n.to === 'full' ? FULL : n.to);
}

/** The exact turn that undoes an applied turn. */
export const invertTurn = (t: AppliedTurn): AppliedTurn => turnOf(t.part, -t.angle);

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN = /([A-D][1-5])('|’|′|[+\-−](?:\d{1,3}(?:\.\d+)?)?)?/y;

/** Parse an algorithm such as "A1+44.5 A4' A1-44.5". Lower case is fine. */
export function parseTurns(text: string): ParseResult {
  const turns: Notated[] = [];
  const src = text.toUpperCase();
  let i = 0;
  while (i < src.length) {
    if (/[\s,;·]/.test(src[i])) {
      i++;
      continue;
    }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(src);
    if (!m) return { ok: false, error: `Unexpected "${text[i]}". Parts are A1 to A5, B1 to B5, C1 to C5 and D1 to D5.` };
    const part = turnIndex(m[1]);
    const suffix = m[2] ?? '';
    if (suffix === '') turns.push({ part, dir: 1, to: 'full' });
    else if (/['’′]/.test(suffix)) turns.push({ part, dir: -1, to: 'full' });
    else turns.push({ part, dir: suffix[0] === '+' ? 1 : -1, to: suffix.length > 1 ? Number(suffix.slice(1)) : 'stop' });
    i += m[0].length;
  }
  return { ok: true, turns };
}

export type Resolved =
  | { readonly ok: true; readonly turn: AppliedTurn }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

/** The exact turn for a notated move in a state (nothing is applied). */
export function resolveTurn(state: StarminxState, n: Notated): Resolved {
  const check = state.turnCheck(n.part);
  if (!check.ok) return { ok: false, reason: `${TURNS[n.part]} is blocked`, blockers: check.blockers };
  if (n.to === 'full' || n.to === FULL) return { ok: true, turn: thirdTurn(n.part, n.dir) };
  const stops = state.stops(n.part, n.dir);
  const off = (angle: number) => Math.abs(Math.abs(angle) / RAD - (n.to as number));
  const stop = n.to === 'stop' ? stops[0] : stops.filter((s) => off(s.angle) < 0.6).sort((p, q) => off(p.angle) - off(q.angle))[0];
  if (!stop) return { ok: false, reason: `${formatNotated(n)}: nothing lines up there`, blockers: [] };
  return { ok: true, turn: turnOf(n.part, stop.angle) };
}

/** Resolve a whole algorithm on a copy of the state: all of it, or an error. */
export function resolveAlgorithm(
  state: StarminxState,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[]; state: StarminxState } | { ok: false; error: string } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) return { ok: false, error: `Move ${k + 1} (${formatNotated(turns[k])}): ${r.reason}.` };
    st.apply(r.turn);
    out.push(r.turn);
  }
  return { ok: true, turns: out, state: st };
}
