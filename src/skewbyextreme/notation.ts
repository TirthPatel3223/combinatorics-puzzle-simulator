import { type TurnName, isEdge, turnOf } from './geometry';
import type { Turn, ExtremeState } from './state';

/**
 * Notation. Edges are two face letters (UF), corners three (UFR).
 *   UF        edge, 180°
 *   UFR UFR'  corner (skewb turn), 120° clockwise / anticlockwise
 *   UF+ UF-   to the next stop clockwise / anticlockwise, seen from outside
 *   UF+71     to the stop at that angle, rounded to a degree (the history records turns this way)
 * Corner stops include UFR+60, the half-finished "middle turn".
 */
export interface Notated {
  readonly turn: TurnName;
  /** +1 clockwise, -1 anticlockwise. */
  readonly dir: 1 | -1;
  /** 'full' = 180° (edge) or 120° (corner); 'stop' = next stop; a number = that stop in degrees. */
  readonly to: 'full' | 'stop' | number;
}

export interface AppliedTurn extends Turn {
  readonly label: string;
}

const RAD = Math.PI / 180;

export const fullAngle = (t: TurnName): number => (isEdge(t) ? 180 : 120);

export function turnFor(turn: TurnName, dir: 1 | -1, degrees: number): AppliedTurn {
  const angle = -dir * degrees * RAD;
  return { turn, angle, c: Math.cos(angle), s: Math.sin(angle), label: labelFor(turn, dir, degrees) };
}

export function labelFor(turn: TurnName, dir: 1 | -1, degrees: number): string {
  const d = Math.round(degrees);
  if (isEdge(turn) && d === 180) return turn;
  if (!isEdge(turn) && d === 120) return dir > 0 ? turn : `${turn}'`;
  return `${turn}${dir > 0 ? '+' : '-'}${d}`;
}

export function formatNotated(n: Notated): string {
  if (n.to === 'stop') return `${n.turn}${n.dir > 0 ? '+' : '-'}`;
  return labelFor(n.turn, n.dir, n.to === 'full' ? fullAngle(n.turn) : n.to);
}

/** The exact turn that undoes an applied turn. */
export function invertTurn(t: AppliedTurn): AppliedTurn {
  const degrees = Math.abs(t.angle) / RAD;
  const dir = t.angle > 0 ? 1 : -1; // opposite of the original (angle < 0 is clockwise)
  return { turn: t.turn, angle: -t.angle, c: t.c, s: -t.s, label: labelFor(t.turn, dir, degrees) };
}

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string };

const TOKEN = /([UDFBRL]{2,3})(2|'|’|[+\-−](?:\d{1,3})?)?/y;

/** Parse an algorithm such as "UF+71 UBR+120 UL UBR' UF-71". Lower case is fine. */
export function parseTurns(text: string): ParseResult {
  const turns: Notated[] = [];
  const src = text.toUpperCase();
  let i = 0;
  while (i < src.length) {
    if (/[\s,;()[\]·]/.test(src[i])) {
      i++;
      continue;
    }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(src);
    if (!m) return { ok: false, error: `Unexpected "${text[i]}". Use edges like UF or corners like UFR.` };
    const turn = turnOf(m[1]);
    if (!turn) return { ok: false, error: `${m[1]} is not an edge or a corner.` };
    const suffix = m[2] ?? '';
    if (suffix === '') turns.push({ turn, dir: 1, to: 'full' });
    else if (suffix === '2') {
      if (!isEdge(turn)) return { ok: false, error: `${m[0]}: a corner has no 2. Use ${turn}, ${turn}' or ${turn}+180.` };
      turns.push({ turn, dir: 1, to: 'full' });
    } else if (suffix === "'" || suffix === '’') turns.push({ turn, dir: -1, to: 'full' });
    else {
      const dir = suffix[0] === '+' ? 1 : -1;
      turns.push({ turn, dir, to: suffix.length > 1 ? Number(suffix.slice(1)) : 'stop' });
    }
    i += m[0].length;
  }
  return { ok: true, turns };
}

export type Resolved =
  | { readonly ok: true; readonly turn: AppliedTurn }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

/** Work out the exact turn for a notated move in a state (without applying it). */
export function resolveTurn(state: ExtremeState, n: Notated): Resolved {
  const check = state.turnCheck(n.turn);
  if (!check.ok) return { ok: false, reason: `${n.turn} is blocked`, blockers: check.blockers };
  if (n.to === 'full' || n.to === fullAngle(n.turn)) return { ok: true, turn: turnFor(n.turn, n.dir, fullAngle(n.turn)) };
  const stops = state.stops(n.turn, n.dir);
  const stop = n.to === 'stop' ? stops[0] : stops.find((s) => Math.abs(Math.abs(s.angle) / RAD - (n.to as number)) < 1);
  if (!stop) {
    // A half turn of an edge, or half way round a corner, is always a place the part can stop.
    if (n.to === 180) return { ok: true, turn: turnFor(n.turn, n.dir, 180) };
    return { ok: false, reason: `${formatNotated(n)}: nothing lines up there`, blockers: [] };
  }
  const degrees = Math.abs(stop.angle) / RAD;
  return { ok: true, turn: { turn: n.turn, angle: stop.angle, c: stop.c, s: stop.s, label: labelFor(n.turn, n.dir, degrees) } };
}

/** Resolve and apply a whole algorithm on a copy of the state; nothing happens unless all of it can. */
export function resolveAlgorithm(
  state: ExtremeState,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[] } | { ok: false; error: string; at: number } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) return { ok: false, error: `Move ${k + 1} (${formatNotated(turns[k])}): ${r.reason}.`, at: k };
    st.apply(r.turn);
    out.push(r.turn);
  }
  return { ok: true, turns: out };
}
