/** Dealing out the tests: which machine runs which test file, or which part of a long one. */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * What the test files cost: `{ <path>: seconds }`, or for a long one `{ <path>: { base, cases: { <name>: seconds } } }`, where `base`
 * is what it takes before its first case, whichever cases are run.
 */
export function readTimings(root) {
  const file = resolve(root, 'tests/timings.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
export const secondsOf = (t) => (typeof t === 'number' ? t : t.base + sum(Object.values(t.cases)));

/** The cost of a test file by its path, in seconds; one not known costs as much as an average one. */
export function costs(known) {
  const times = Object.values(known).map(secondsOf);
  const usual = sum(times) / Math.max(1, times.length);
  // Starting a file costs something as well.
  return (path) => 0.4 + (known[path] === undefined ? usual : secondsOf(known[path]));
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

/** Files shorter than this are not worth a list of their cases, seconds. */
export const LONG = 5;
/** No part is made shorter than this, seconds. */
const LEAST = 2.5;
/** How many test files a machine runs at a time (4 cores). */
const WORKERS = 4;

/**
 * What each machine runs: for each a list of `{ path, part, of, cost }`. A long file is cut into parts for different machines, as many
 * as it takes to keep it from being the one everybody waits for.
 */
export function plan(paths, machines, known) {
  const cost = costs(known);
  const total = sum(paths.map(cost));
  // Half of what each worker has to do at least: parts of that size fit together well.
  const size = Math.max(LEAST, total / (machines * WORKERS) / 2);
  const units = [];
  for (const path of paths) {
    const t = known[path];
    const whole = cost(path);
    let of = 1;
    if (typeof t === 'object' && whole > size) {
      const cases = Object.values(t.cases);
      // No part is shorter than the longest case.
      const part = Math.max(size, Math.max(...cases) + t.base);
      of = Math.min(machines, cases.length, Math.max(1, Math.ceil((whole - t.base) / Math.max(part - t.base, size / 4))));
    }
    for (let part = 1; part <= of; part++) units.push({ path, part, of, cost: of === 1 ? whole : 0.4 + t.base + (whole - 0.4 - t.base) / of });
  }
  // Every machine has several workers; two parts of one file go to different machines.
  const slots = Array.from({ length: machines * WORKERS }, (_, i) => ({ machine: i % machines, sum: 0 }));
  const out = Array.from({ length: machines }, () => []);
  for (const u of units.sort((a, b) => b.cost - a.cost)) {
    const free = slots.filter((s) => !out[s.machine].some((v) => v.path === u.path));
    // Of the workers with the least to do, one on the machine with the least to do.
    const load = (s) => sum(out[s.machine].map((v) => v.cost));
    const slot = free.reduce((a, b) => (b.sum < a.sum || (b.sum === a.sum && load(b) < load(a)) ? b : a));
    slot.sum += u.cost;
    out[slot.machine].push(u);
  }
  return out;
}
