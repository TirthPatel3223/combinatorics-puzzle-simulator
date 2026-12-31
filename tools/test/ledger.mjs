/** What is remembered between deploys: `passed`, the fingerprints of test files that passed, and `times`, how long each took. */
import { timingOf } from './vitest.mjs';

/**
 * Adds what the machines of one deploy report, each `{ <path>: { part, of, print, state, seconds, all, cases } }`. A file that was run
 * in parts has passed only if every part has, of the same code and the same cases, and every case was run by one of them.
 */
export function mergeLedgers(before, reports, long) {
  const passed = { ...before.passed };
  const times = { ...before.times };
  const byFile = new Map();
  for (const report of reports) for (const [path, r] of Object.entries(report)) byFile.set(path, [...(byFile.get(path) ?? []), r]);
  for (const [path, list] of byFile) {
    const { of, print, all } = list[0];
    const whole = list.length === of && new Set(list.map((r) => r.part)).size === of && list.every((r) => r.of === of && r.print === print && r.all === all);
    if (print && whole && list.every((r) => r.state === 'pass' || r.state === 'skip')) passed[path] = print;
    if (!whole) continue;
    const cases = Object.assign({}, ...list.map((r) => r.cases));
    const own = (r) => Object.values(r.cases).reduce((a, b) => a + b, 0);
    const base = Math.max(...list.map((r) => r.seconds - own(r)));
    times[path] = timingOf({ cases, seconds: base + own({ cases }) }, long);
  }
  return { passed, times };
}
