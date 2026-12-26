import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** What running a test file costs, in seconds. */
export function timings(root) {
  const file = resolve(root, 'tests/timings.json');
  const known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const times = Object.values(known);
  const usual = times.reduce((a, b) => a + b, 0) / Math.max(1, times.length);
  // Starting a file costs something as well.
  return (path) => 0.3 + (known[path] ?? usual);
}

/** Splits items into `count` parts with about the same sum: the largest first, each to the part with the least so far. */
export function deal(items, count, cost) {
  const parts = Array.from({ length: count }, () => ({ sum: 0, items: [] }));
  for (const item of [...items].sort((a, b) => cost(b) - cost(a))) {
    const least = parts.reduce((a, b) => (b.sum < a.sum ? b : a));
    least.items.push(item);
    least.sum += cost(item);
  }
  return parts.map((p) => p.items);
}
