/**
 * How turns are written. A turn is named by its part: `U` = one step clockwise seen from outside, `U'` the other way,
 * `U2` two steps. Small letters are the tips of the Slim Pyraminx, and elsewhere the odd angle that lines the cuts of
 * the solved shape up. The Square-1 family writes its layers as (top,bottom) and the slice as / ; where a layer can stop
 * between two steps, (0,0.5) is half of one.
 * Brackets, inverses and repeats work: `[U R'] x 3`, `[U R]'`.
 */

import type { Model } from './model';
import { type Turn, invertTurn, reduce, stepsOf } from './state';

export function formatTurn(model: Model, t: Turn): string {
  const g = model.spec.grips[t.grip];
  const k = reduce(g, t.steps);
  if (model.spec.square && (g.name === 'U' || g.name === 'D')) {
    const by = k / (model.spec.unit ?? 1);
    return g.name === 'U' ? `(${by},0)` : `(0,${by})`;
  }
  const n = stepsOf(g);
  const size = Math.abs(k);
  return `${g.name}${size === 1 ? '' : size}${k < 0 && 2 * size !== n ? "'" : ''}`;
}

export function parseTurns(model: Model, input: string): Turn[] {
  const text = input.replace(/[′’]/g, "'").replace(/−/g, '-');
  const { grips, square } = model.spec;
  const names = grips.map((g) => g.name).sort((a, b) => b.length - a.length);
  let pos = 0;
  const skip = () => {
    while (/[\s,.;]/.test(text[pos] ?? '')) pos++;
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
      const pair = square ? /^\(\s*(-?\d{1,2}(?:\.\d)?)\s*,\s*(-?\d{1,2}(?:\.\d)?)\s*\)/.exec(rest) : null;
      if (pair) {
        pos += pair[0].length;
        for (const [name, by] of [['U', pair[1]], ['D', pair[2]]] as const) {
          const grip = model.gripNamed(name);
          const exact = Number(by) * (model.spec.unit ?? 1);
          if (!Number.isInteger(exact)) throw new Error(`(${pair[1]},${pair[2]}) is no whole number of steps`);
          const steps = reduce(grips[grip], exact);
          if (steps) seq.push({ grip, steps });
        }
        continue;
      }
      if (rest[0] === '(' || rest[0] === '[') {
        pos++;
        let inner = block(rest[0] === '(' ? ')' : ']');
        const tail = /^\s*(')?\s*(?:[xX*]\s*(\d+))?/.exec(text.slice(pos))!;
        pos += tail[0].length;
        if (tail[1]) inner = inner.reverse().map(invertTurn);
        for (let r = tail[2] ? Math.min(99, Math.max(1, Number(tail[2]))) : 1; r > 0; r--) seq.push(...inner);
        continue;
      }
      const name = names.find((n) => rest.startsWith(n)) ?? fail();
      const tail = /^(\d{1,2})?(')?/.exec(rest.slice(name.length))!;
      const after = rest[name.length + tail[0].length];
      if (after !== undefined && /[A-Za-z0-9]/.test(after)) fail();
      pos += name.length + tail[0].length;
      const grip = grips.findIndex((g) => g.name === name);
      seq.push({ grip, steps: reduce(grips[grip], Math.max(1, Number(tail[1] ?? 1)) * (tail[2] ? -1 : 1)) });
    }
    if (close) throw new Error(`Missing "${close}"`);
    return seq.filter((t) => t.steps !== 0);
  };
  return block();
}
