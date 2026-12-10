import { EDGES, type EdgeName } from './geometry';
import type { DecethState, Layer, Turn } from './state';

/**
 * Notation, as used for the DeCETH on the TwistyPuzzles forum:
 *   UF      turn the UF edge 180°
 *   UF+     turn UF clockwise (seen from outside, looking at the edge) to its next jumble stop
 *   UF-     turn UF anticlockwise to its next stop
 *   UF&2    the middle slice under UF (between the UF and DB cuts); &2+ and &2- as above
 * A stop depends on the current state, so the history keeps the exact angle.
 */
export type TurnKind = 'half' | 'stop';

export interface Notated {
  readonly edge: EdgeName;
  readonly layer: Layer;
  readonly kind: TurnKind;
  /** +1 clockwise, -1 anticlockwise. */
  readonly dir: 1 | -1;
}

/** A turn as performed: notation plus the exact angle it resolved to. */
export interface AppliedTurn extends Turn, Notated {}

export function formatTurn(t: Notated): string {
  const name = t.layer === 'slice' ? `${t.edge}&2` : t.edge;
  return t.kind === 'half' ? name : `${name}${t.dir > 0 ? '+' : '-'}`;
}

export function formatTurns(ts: readonly Notated[]): string {
  return ts.map(formatTurn).join(' ');
}

export function invertTurn(t: AppliedTurn): AppliedTurn {
  return { ...t, angle: -t.angle, s: -t.s, dir: t.dir > 0 ? -1 : 1 };
}

export type ParseResult =
  | { readonly ok: true; readonly turns: Notated[] }
  | { readonly ok: false; readonly error: string; readonly index: number };

/** Canonical edge name for two face letters in either order (FU -> UF), or null. */
function edgeOf(a: string, b: string): EdgeName | null {
  for (const e of EDGES) if ((e[0] === a && e[1] === b) || (e[0] === b && e[1] === a)) return e;
  return null;
}

const TOKEN = /([UDFBRL])([UDFBRL])(&2)?(2|'|’|\+|-|−)?/y;

/** Parse an algorithm such as "UF, UR&2 (FL- DB) BR+". Lower case and missing spaces are fine. */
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
    if (!m) {
      return { ok: false, error: `Unexpected "${text[i]}". Use edges like UF, FR&2 or DB+.`, index: i };
    }
    const edge = edgeOf(m[1], m[2]);
    if (!edge) return { ok: false, error: `${m[1]}${m[2]} is not an edge (the faces must be neighbours).`, index: i };
    const layer: Layer = m[3] ? 'slice' : 'cap';
    const suffix = m[4] ?? '';
    if (suffix === '+') turns.push({ edge, layer, kind: 'stop', dir: 1 });
    else if (suffix === '-' || suffix === '−') turns.push({ edge, layer, kind: 'stop', dir: -1 });
    else turns.push({ edge, layer, kind: 'half', dir: 1 });
    i += m[0].length;
  }
  return { ok: true, turns };
}

export type Resolved =
  | { readonly ok: true; readonly turn: AppliedTurn }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

/** Work out the exact turn for a notated move in the given state (without applying it). */
export function resolveTurn(state: DecethState, n: Notated): Resolved {
  const chk = state.turnCheck(n.edge, n.layer);
  if (!chk.ok) return { ok: false, reason: `${formatTurn(n)} is blocked`, blockers: chk.blockers };
  if (n.kind === 'half') return { ok: true, turn: { ...n, angle: -n.dir * Math.PI, c: -1, s: 0 } };
  const [stop] = state.stops(n.edge, n.dir, 1, n.layer);
  if (!stop) return { ok: false, reason: `${formatTurn(n)} has no stop to turn to`, blockers: [] };
  return { ok: true, turn: { ...n, angle: stop.angle, c: stop.c, s: stop.s } };
}

/** Resolve a whole algorithm on a copy of the state; nothing is applied unless every move works. */
export function resolveAlgorithm(
  state: DecethState,
  turns: readonly Notated[],
): { ok: true; turns: AppliedTurn[] } | { ok: false; error: string; at: number } {
  const st = state.clone();
  const out: AppliedTurn[] = [];
  for (let k = 0; k < turns.length; k++) {
    const r = resolveTurn(st, turns[k]);
    if (!r.ok) return { ok: false, error: `Move ${k + 1}: ${r.reason}.`, at: k };
    st.apply(r.turn, false);
    out.push(r.turn);
  }
  return { ok: true, turns: out };
}
