import { AXIS_ORDER, type AxisFaceId } from './config';
import { type AxisStop, type InsanityState, type InsanityTurn } from './state';

/**
 * Supports two complementary notations for David Pitcher's Insanity Cube:
 *
 * 1. **Stop-indexed notation** (Konrad / UI buttons):
 *      `U`, `U1`, `U2`, `U3`, `U4`   clockwise to stop k (or `U1+`, `U2+`)
 *      `U'`, `U1'`, `U2'`, `U3'`, `U4'`  anticlockwise to stop k (or `U1-`, `U2-`)
 *
 * 2. **Target-layer notation** (Quuador):
 *      `U'R`  turn U anticlockwise until R aligns & becomes free
 *      `RU`   turn R clockwise until U unlocks
 *      `Uc`   turn U toward cubic alignment (in either direction if needed)
 *      `U'c`  turn U anticlockwise toward cubic alignment
 */
export interface NotatedTurn {
  readonly axis: AxisFaceId;
  readonly dir: 1 | -1;
  readonly stopIndex?: number;
  readonly target?: AxisFaceId | 'C';
}

export interface AppliedTurn extends InsanityTurn, NotatedTurn {
  readonly stopIndex: number;
}

const VALID_AXIS_SET = new Set<string>(AXIS_ORDER);

export function formatNotated(t: NotatedTurn): string {
  if (t.target !== undefined) {
    const tgt = t.target === 'C' ? 'c' : t.target;
    return `${t.axis}${t.dir < 0 ? "'" : ''}${tgt}`;
  }
  const idx = t.stopIndex ?? 1;
  const num = idx > 1 ? String(idx) : '';
  return `${t.axis}${num}${t.dir < 0 ? "'" : ''}`;
}

export function formatTurn(t: AppliedTurn): string {
  return formatNotated(t);
}

export function formatTurns(ts: readonly AppliedTurn[]): string {
  return ts.map(formatTurn).join(' ');
}

export function invertTurn(t: AppliedTurn): AppliedTurn {
  return {
    ...t,
    angle: -t.angle,
    dir: t.dir > 0 ? -1 : 1,
    target: undefined,
  };
}

export type ParseResult =
  | { readonly ok: true; readonly turns: NotatedTurn[] }
  | { readonly ok: false; readonly error: string; readonly index: number };

const TOKEN = /([LUFBDRlufbdr])(?:([1-4])(['’+-]?)|(['’+-]?)(['’]?[LUFBDCRlufbdcr])?)/y;

export function parseTurns(text: string): ParseResult {
  const turns: NotatedTurn[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (/[\s,;()[\]·]/.test(ch)) {
      i++;
      continue;
    }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(text);
    if (!m) {
      return {
        ok: false,
        error: `Unexpected "${text[i]}". Use axis letters L, U, F, B, D, R (e.g. U, U2', U'R, Uc).`,
        index: i,
      };
    }
    const axis = m[1].toUpperCase() as AxisFaceId;
    if (!VALID_AXIS_SET.has(axis)) {
      return { ok: false, error: `Unknown axis "${m[1]}"`, index: i };
    }

    if (m[2]) {
      const stopIndex = Number(m[2]);
      const dirSign = m[3] ?? '';
      const dir: 1 | -1 = dirSign.includes("'") || dirSign.includes('’') || dirSign.includes('-') ? -1 : 1;
      turns.push({ axis, dir, stopIndex });
    } else if (m[5]) {
      // Quuador target notation: e.g. U'R, UR, Uc, U'c
      const mid = m[4] ?? '';
      const tail = m[5];
      const tgtUpper = tail[tail.length - 1].toUpperCase();
      if (tgtUpper === axis) {
        return { ok: false, error: `${m[0]} cannot target its own axis.`, index: i };
      }
      const target = (tgtUpper === 'C' ? 'C' : tgtUpper) as AxisFaceId | 'C';
      const dir: 1 | -1 = mid.includes("'") || mid.includes('’') || mid.includes('-') ? -1 : 1;
      turns.push({ axis, dir, target });
    } else {
      const dirSign = m[4] ?? '';
      const dir: 1 | -1 = dirSign.includes("'") || dirSign.includes('’') || dirSign.includes('-') ? -1 : 1;
      turns.push({ axis, dir, stopIndex: 1 });
    }
    i += m[0].length;
  }
  return { ok: true, turns };
}

export type ResolvedTurn =
  | { readonly ok: true; readonly turn: AppliedTurn; readonly stop: AxisStop; readonly moving: readonly number[] }
  | { readonly ok: false; readonly reason: string; readonly blockers: readonly number[] };

export function resolveTurn(state: InsanityState, n: NotatedTurn): ResolvedTurn {
  const part = state.partition(n.axis);
  if (part.straddlers.length > 0) {
    return { ok: false, reason: `${n.axis} is bandaged`, blockers: part.straddlers };
  }

  if (n.target !== undefined) {
    // Quuador notation: search requested direction first, or both dirs when target is 'C' and caller didn't force prime.
    const stops = state.stops(n.axis, n.dir);
    const hit = stops.find((s) => (n.target === 'C' ? s.capCubic : s.unlocks.includes(n.target!)));
    if (hit) {
      return {
        ok: true,
        turn: { ...n, axis: n.axis, dir: n.dir, angle: hit.angle, stopIndex: hit.index },
        stop: hit,
        moving: part.moving,
      };
    }
    if (n.target === 'C') {
      const otherDir: 1 | -1 = n.dir > 0 ? -1 : 1;
      const otherStops = state.stops(n.axis, otherDir);
      const hitOther = otherStops.find((s) => s.capCubic);
      if (hitOther) {
        return {
          ok: true,
          turn: { ...n, axis: n.axis, dir: otherDir, angle: hitOther.angle, stopIndex: hitOther.index },
          stop: hitOther,
          moving: part.moving,
        };
      }
    }
    return { ok: false, reason: `${n.axis} has no stop aligning with ${n.target}`, blockers: [] };
  }

  const stops = state.stops(n.axis, n.dir);
  if (stops.length === 0) {
    return { ok: false, reason: `${n.axis} has no clear stops in that direction`, blockers: [] };
  }
  const idx = Math.max(1, n.stopIndex ?? 1);
  if (idx > stops.length) {
    return {
      ok: false,
      reason: `${n.axis} only has ${stops.length} stop${stops.length === 1 ? '' : 's'} (requested #${idx})`,
      blockers: [],
    };
  }
  const stop = stops[idx - 1];
  return {
    ok: true,
    turn: { ...n, axis: n.axis, dir: n.dir, angle: stop.angle, stopIndex: stop.index },
    stop,
    moving: part.moving,
  };
}
