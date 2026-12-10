/**
 * Solver notation, as in PeteTheGeek's Andromeda Cube videos.
 *
 * A move is an axis name (face, then quadrant: "Ufr", "Fdl", ...), an optional stop number and an
 * optional prime. "Ufr" is the first stop clockwise (seen from outside the axis), "Ufr2" the second,
 * "Ufr'" the first anticlockwise. Brackets group moves; "[...] X 2", "(...)2" repeat a group and
 * "(...)'" undoes one.
 *
 * The numbers count the stops where two or more neighbouring axes line up (from the solved cube:
 * 65.19°, 130.38°, 164.44°). The stop where only one lines up (99.25°) has no number in the videos;
 * it is written "Ufr*" here.
 */

import { AXIS_NAMES, type AxisName } from './geometry';
import type { AndromedaState, Stop, Turn, TurnDir } from './state';

export interface Move {
  readonly axis: number;
  /** +1 clockwise, -1 anticlockwise. */
  readonly dir: TurnDir;
  /** 1 = the first stop that way, of its kind. */
  readonly stop: number;
  /** One of the unnumbered stops, where only one neighbouring axis lines up. */
  readonly star?: boolean;
}

export const formatMove = (m: Move): string =>
  AXIS_NAMES[m.axis] + (m.star ? '*' : '') + (m.stop > 1 ? String(m.stop) : '') + (m.dir < 0 ? "'" : '');

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 });

const TOKEN = /\s*(?:([UDFBRL][a-z]{2})\s*(\*?)\s*(\d*)\s*('?)|([([])|([)\]])\s*(?:(?:[Xx×]\s*)?(\d+))?\s*('?))/y;

/** Parse a sequence. Throws on anything it does not understand. */
export function parseSequence(text: string): Move[] {
  const stack: Move[][] = [[]];
  const src = text.replace(/[’′]/g, "'").trim();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex;
    const t = TOKEN.exec(src);
    if (!t) throw new Error(`cannot read move at "${src.slice(at)}"`);
    const [, name, star, count, prime, open, close, repeat, undo] = t;
    if (name !== undefined) {
      const axis = AXIS_NAMES.indexOf(name as AxisName);
      if (axis < 0) throw new Error(`unknown axis "${name}"`);
      const move: Move = { axis, dir: prime ? -1 : 1, stop: count ? Number(count) : 1 };
      stack[stack.length - 1].push(star ? { ...move, star: true } : move);
    } else if (open !== undefined) {
      stack.push([]);
    } else if (close !== undefined) {
      if (stack.length < 2) throw new Error(`unmatched "${close}"`);
      let group = stack.pop()!;
      if (undo) group = group.map(invertMove).reverse();
      const times = repeat ? Number(repeat) : 1;
      for (let i = 0; i < times; i++) stack[stack.length - 1].push(...group);
    }
  }
  if (stack.length !== 1) throw new Error('unmatched bracket');
  return stack[0];
}

/** The stops of one kind (numbered or starred), nearest first. */
function stopsOfKind(state: AndromedaState, axis: number, dir: TurnDir, star: boolean): Stop[] {
  return state.stops(axis, dir).filter((s) => s.unlocks.length < 2 === star);
}

/** The turn a move means in this state, or null when the axis is blocked or has fewer stops. */
export function resolveMove(state: AndromedaState, m: Move): Stop | null {
  return stopsOfKind(state, m.axis, m.dir, !!m.star)[m.stop - 1] ?? null;
}

/**
 * The name of a turn made from this state (call before applying it): the shorter way round, unless
 * the caller asks for one direction.
 */
export function nameTurn(state: AndromedaState, t: Turn, prefer?: TurnDir): Move {
  const cw = t.angle < 0 ? t.angle : t.angle - 2 * Math.PI;
  const ccw = cw + 2 * Math.PI;
  const dir: TurnDir = prefer ?? (-cw <= ccw ? 1 : -1);
  const want = dir > 0 ? cw : ccw;
  const hit = state.stops(t.axis, dir).find((s) => Math.abs(s.angle - want) < 1e-6);
  const star = !!hit && hit.unlocks.length < 2;
  const index = hit ? stopsOfKind(state, t.axis, dir, star).indexOf(hit) : 0;
  const move: Move = { axis: t.axis, dir, stop: index + 1 };
  return star ? { ...move, star: true } : move;
}

/** Play a sequence on a state. Returns the index of the first move that cannot be made, or -1. */
export function playSequence(state: AndromedaState, moves: readonly Move[]): number {
  for (let i = 0; i < moves.length; i++) {
    const turn = resolveMove(state, moves[i]);
    if (!turn) return i;
    state.apply(turn, false);
  }
  return -1;
}
