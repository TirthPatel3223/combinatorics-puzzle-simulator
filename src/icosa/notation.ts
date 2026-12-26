/**
 * How turns are written. An axis is named by its corner, face, edge or disc.
 *
 *   - `F` = one step of the axis' own symmetry clockwise seen from outside (72° at a corner, 120° on a face, 180° at an
 *     edge), `F'` = the same anticlockwise, `F2` = two steps
 *   - `F+` / `F-` = clockwise / anticlockwise to the next angle where a neighbour's cut lines up, `F2+` = to the second
 *   - `2F` = the inner layer, where there is one
 *   - `gF` = the flower on that face alone, one side of the face clockwise
 *
 * Brackets, inverses and repeats work: `(F R') X 3`, `[F+ R]'`.
 */

import type { Model } from './model';
import { type State, type Turn, type TurnDir, stepsIn } from './state';

export interface Move {
  readonly axis: number;
  readonly layer: number;
  /** Whole steps (1, 2, ...), or 0 for a turn to a stop. */
  readonly steps: number;
  /** Which stop, from 1. */
  readonly stop: number;
  /** -1 clockwise, 1 anticlockwise. */
  readonly dir: TurnDir;
}

const TAU = 2 * Math.PI;

/** What stands before an axis' name for one of its layers. */
export const layerMark = (model: Model, axis: number, layer: number): string => (model.isFlower(axis, layer) ? 'g' : layer ? String(layer + 1) : '');

export function formatMove(model: Model, m: Move): string {
  const name = `${layerMark(model, m.axis, m.layer)}${model.axes[m.axis].name}`;
  if (m.steps) return `${name}${m.steps > 1 ? m.steps : ''}${m.dir > 0 && 2 * m.steps !== stepsIn(model, m.axis, m.layer) ? "'" : ''}`;
  return `${name}${m.stop > 1 ? m.stop : ''}${m.dir < 0 ? '+' : '-'}`;
}

export const invertMove = (m: Move): Move => ({ ...m, dir: m.dir > 0 ? -1 : 1 });

export function parseSequence(model: Model, input: string): Move[] {
  const text = input.replace(/[′’]/g, "'").replace(/−/g, '-');
  const names = model.axes.map((x) => x.name).sort((a, b) => b.length - a.length);
  const token = new RegExp(`^([23g])?(${names.join('|')})(?:(\\d{1,2})?([+-])|(\\d)?(')?)`, 'i');
  const find = new Map(model.axes.map((x, i) => [x.name.toUpperCase(), i]));
  let pos = 0;
  const skip = () => {
    while (/[\s,]/.test(text[pos] ?? '')) pos++;
  };
  const block = (close?: string): Move[] => {
    const seq: Move[] = [];
    for (skip(); pos < text.length; skip()) {
      const ch = text[pos];
      if (ch === close) {
        pos++;
        return seq;
      }
      if (ch === '(' || ch === '[') {
        pos++;
        let inner = block(ch === '(' ? ')' : ']');
        const tail = /^\s*(')?\s*(?:[xX*]\s*(\d+))?/.exec(text.slice(pos))!;
        pos += tail[0].length;
        if (tail[1]) inner = inner.reverse().map(invertMove);
        for (let r = tail[2] ? Math.min(99, Math.max(1, Number(tail[2]))) : 1; r > 0; r--) seq.push(...inner);
        continue;
      }
      const t = token.exec(text.slice(pos));
      const after = t ? text[pos + t[0].length] : undefined;
      if (!t || (after !== undefined && /[A-Za-z0-9]/.test(after))) throw new Error(`Unexpected text near "${text.slice(pos, pos + 16)}"`);
      pos += t[0].length;
      const axis = find.get(t[2].toUpperCase())!;
      const { length } = model.axes[axis].cuts;
      const flower = t[1]?.toLowerCase() === 'g';
      const layer = flower ? length : t[1] ? Number(t[1]) - 1 : 0;
      if (flower ? !model.flowers : layer >= length) throw new Error(`"${t[0]}": there is no such layer`);
      if (t[4]) seq.push({ axis, layer, steps: 0, stop: Math.max(1, Number(t[3] ?? 1)), dir: t[4] === '+' ? -1 : 1 });
      else seq.push({ axis, layer, steps: Math.max(1, Number(t[5] ?? 1)), stop: 0, dir: t[6] ? 1 : -1 });
    }
    if (close) throw new Error(`Missing "${close}"`);
    return seq;
  };
  return block();
}

/** The turn a move means in a state, or null if it is blocked or there is no such stop. */
export function resolveMove(state: State, m: Move): Turn | null {
  if (!state.canTurn(m.axis, m.layer)) return null;
  if (m.steps) return state.step(m.axis, m.layer, m.dir * m.steps);
  return state.stops(m.axis, m.dir, m.layer)[m.stop - 1]?.turn ?? null;
}

/** Names a turn made from `state` (call before applying it). */
export function nameTurn(state: State, turn: Turn, dir?: TurnDir): Move {
  const { model } = state;
  const { axis, layer } = turn;
  const n = stepsIn(model, axis, layer);
  const signed = turn.angle - TAU * Math.round(turn.angle / TAU);
  const k = (signed * n) / TAU;
  if (Math.abs(k - Math.round(k)) < 1e-6) return { axis, layer, steps: Math.max(1, Math.abs(Math.round(k))), stop: 0, dir: signed > 0 ? 1 : -1 };
  const way: TurnDir = dir ?? (signed > 0 ? 1 : -1);
  const along = (((way * turn.angle) % TAU) + TAU) % TAU;
  const stops = state.stops(axis, way, layer);
  let best = 0;
  stops.forEach((s, i) => {
    if (Math.abs(s.angle - along) < Math.abs(stops[best].angle - along)) best = i;
  });
  return { axis, layer, steps: 0, stop: best + 1, dir: way };
}
