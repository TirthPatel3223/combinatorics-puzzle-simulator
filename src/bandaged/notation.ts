/**
 * How turns are written. A turn is named by its part: `U` = one step clockwise seen from outside, `U'` the other way, `U2` two
 * steps. Brackets, inverses and repeats work: `(U R')3`, `(U R')x3`, `[U R]'`.
 */

import type { Model } from './model';
import { type Turn, reduce, stepsOf } from './state';

export function formatTurn(model: Model, { grip, steps }: Turn): string {
  const g = model.spec.grips[grip];
  const n = stepsOf(g);
  const k = model.spec.oneWay ? steps : reduce(g, steps);
  const size = Math.abs(k);
  return `${g.name}${size === 1 ? '' : size}${k < 0 && (model.spec.oneWay ? n > 2 : 2 * size !== n) ? "'" : ''}`;
}

export function parseTurns(model: Model, input: string): Turn[] {
  const text = input.replace(/[′’]/g, "'");
  const { grips, oneWay } = model.spec;
  const names = grips.map((g) => g.name).sort((a, b) => b.length - a.length);
  let pos = 0;
  const skip = () => {
    while (/[\s,;]/.test(text[pos] ?? '')) pos++;
  };
  const fail = (): never => {
    throw new Error(`Unexpected text near "${text.slice(pos, pos + 16)}"`);
  };
  const block = (close?: string): Turn[] => {
    const seq: Turn[] = [];
    for (skip(); pos < text.length; skip()) {
      const rest = text.slice(pos);
      if (rest[0] === close) {
        pos++;
        return seq;
      }
      if (rest[0] === '(' || rest[0] === '[') {
        pos++;
        let inner = block(rest[0] === '(' ? ')' : ']');
        const tail = /^\s*(')?\s*(?:[xX*]?\s*(\d+))?/.exec(text.slice(pos))!;
        pos += tail[0].length;
        if (tail[1]) inner = inner.reverse().map((t) => ({ grip: t.grip, steps: -t.steps }));
        for (let r = tail[2] ? Math.min(99, Math.max(1, Number(tail[2]))) : 1; r > 0; r--) seq.push(...inner);
        continue;
      }
      const name = names.find((n) => rest.startsWith(n)) ?? fail();
      const tail = /^(\d{1,2})?(')?(\d{1,2})?/.exec(rest.slice(name.length))!;
      const after = rest[name.length + tail[0].length];
      if (after !== undefined && /[A-Za-z0-9]/.test(after)) fail();
      pos += name.length + tail[0].length;
      const grip = grips.findIndex((g) => g.name === name);
      const by = Math.max(1, Number(tail[1] ?? tail[3] ?? 1)) * (tail[2] ? -1 : 1);
      seq.push({ grip, steps: oneWay ? by % stepsOf(grips[grip]) : reduce(grips[grip], by) });
    }
    if (close) throw new Error(`Missing "${close}"`);
    return seq.filter((t) => t.steps !== 0);
  };
  return block();
}
