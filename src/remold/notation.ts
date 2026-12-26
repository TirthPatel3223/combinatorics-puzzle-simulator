/**
 * How turns are written. A turn is named by its layer: `U` = one step clockwise seen from outside, `U'` the other way,
 * `U2` two steps. Small letters are tips, or the angle a layer of the solved shape is turned by.
 * A layer that only has stops, where cuts line up, is turned to the next of them by `UF+` (clockwise) or `UF-`, by `UF2+` to the second.
 * Brackets, inverses, repeats and commutators work: `(U R')3`, `(U R)'`, `[U, R]`.
 */

import type { Model } from './model';
import { type Turn, invertTurn, reduce, stepsOf } from './state';

export function formatTurn(model: Model, t: Turn): string {
  const g = model.spec.grips[t.grip];
  if (t.angle !== undefined) return `${g.name}${Math.abs(t.steps) > 1 ? Math.abs(t.steps) : ''}${t.steps > 0 ? '+' : '-'}`;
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
    const at = grips.findIndex((g) => g.name === name);
    const stop = /^(\d{1,2})?([+-])/.exec(text.slice(pos));
    if (stop || !grips[at].degrees) {
      if (!stop) throw new Error(`Write ${name}+ or ${name}-: this part turns to where the cuts line up`);
      pos += stop[0].length;
      return [{ grip: at, steps: Number(stop[1] ?? 1) * (stop[2] === '+' ? 1 : -1), angle: NaN }];
    }
    const tail = (stepsOf(grips[at]) > 9 ? /^(\d{1,2})?(')?/ : /^(\d)?(')?/).exec(text.slice(pos))!;
    pos += tail[0].length;
    if (/[A-Za-z0-9]/.test(text[pos] ?? '') && !names.some((n) => text.startsWith(n, pos))) fail();
    const steps = reduce(grips[at], Number(tail[1] ?? 1) * (tail[2] ? -1 : 1));
    return steps ? [{ grip: at, steps }] : [];
  };
  const seq = list('');
  if (pos < text.length) fail();
  return seq;
}
