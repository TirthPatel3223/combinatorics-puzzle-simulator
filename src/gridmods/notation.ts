/**
 * How turns are written. A turn is named by its layer: `U` = one step clockwise seen from outside, `U'` the other way,
 * `U2` two steps. `2U` is the second layer from the top, `2Uw` the two top layers together; small letters turn a layer by the angle
 * at which the solved shape hides it. Brackets, inverses, repeats and commutators work: `(U R')3`, `(U R)'`, `[U, R]`.
 */

import type { Model } from './model';
import { type Turn, invertTurn, reduce, stepsOf } from './state';

export function formatTurn(model: Model, t: Turn): string {
  const g = model.spec.grips[t.grip];
  const k = reduce(g, t.steps);
  const n = stepsOf(g);
  const size = Math.abs(k);
  return `${g.name}${size === 1 ? '' : size}${k < 0 && 2 * size !== n ? "'" : ''}`;
}

const undone = (seq: readonly Turn[]): Turn[] => [...seq].reverse().map(invertTurn);

export function parseTurns(model: Model, input: string): Turn[] {
  const text = input.replace(/[′’]/g, "'");
  const { grips } = model.spec;
  const names = grips.map((g) => g.name).sort((a, b) => b.length - a.length);
  let pos = 0;
  const skip = () => {
    while (/\s/.test(text[pos] ?? '')) pos++;
  };
  const fail = (): never => {
    throw new Error(pos < text.length ? `Unexpected text near "${text.slice(pos, pos + 16)}"` : 'The algorithm ends too early');
  };
  /** Turns up to one of the closing characters, which is left standing. */
  const list = (closing: string): Turn[] => {
    const seq: Turn[] = [];
    for (skip(); pos < text.length && !closing.includes(text[pos]); skip()) seq.push(...item());
    return seq;
  };
  const item = (): Turn[] => {
    if (text[pos] === '(' || text[pos] === '[') {
      const close = text[pos++] === '(' ? ')' : ']';
      let seq = list(`,${close}`);
      if (text[pos] === ',') {
        pos++;
        const b = list(close);
        seq = [...seq, ...b, ...undone(seq), ...undone(b)];
      }
      if (text[pos] !== close) fail();
      pos++;
      const tail = /^(\d{1,2})?(')?/.exec(text.slice(pos))!;
      pos += tail[0].length;
      const once = tail[2] ? undone(seq) : seq;
      return Array.from({ length: Number(tail[1] ?? 1) }, () => once).flat();
    }
    const name = names.find((n) => text.startsWith(n, pos)) ?? fail();
    pos += name.length;
    const tail = /^(\d)?(')?/.exec(text.slice(pos))!;
    pos += tail[0].length;
    if (/[A-Za-z0-9]/.test(text[pos] ?? '') && !names.some((n) => text.startsWith(n, pos))) fail();
    const grip = grips.findIndex((g) => g.name === name);
    const steps = reduce(grips[grip], Number(tail[1] ?? 1) * (tail[2] ? -1 : 1));
    return steps ? [{ grip, steps }] : [];
  };
  const seq = list('');
  if (pos < text.length) fail();
  return seq;
}
