/**
 * What is remembered between deploys: `passed`, the fingerprints of test files that passed, `times`, how long each took, and `reads`,
 * which ready-made files each read (tests/ready.ts).
 */
import { timingOf } from './vitest.mjs';

/**
 * Adds what the machines of one deploy report, each `{ <path>: { part, of, print, state, seconds, all, cases, reads, live } }`. A file that was run
 * in parts has passed only if every part has, of the same code and the same cases, and every case was run by one of them.
 */
export function mergeLedgers(before, reports, long) {
  const passed = { ...before.passed };
  const times = { ...before.times };
  const reads = { ...before.reads };
  const byFile = new Map();
  for (const report of reports) for (const [path, r] of Object.entries(report)) byFile.set(path, [...(byFile.get(path) ?? []), r]);
  for (const [path, list] of byFile) {
    const { of, print, all } = list[0];
    const whole = list.length === of && new Set(list.map((r) => r.part)).size === of && list.every((r) => r.of === of && r.print === print && r.all === all);
    if (print && whole && list.every((r) => r.state === 'pass' || r.state === 'skip')) passed[path] = print;
    // Working everything out takes other times, and reads no files.
    if (!whole || list.some((r) => r.live)) continue;
    const cases = Object.assign({}, ...list.map((r) => r.cases));
    const own = (r) => Object.values(r.cases).reduce((a, b) => a + b, 0);
    const base = Math.max(...list.map((r) => r.seconds - own(r)));
    const files = [...new Set(list.flatMap((r) => r.reads))].sort();
    if (files.length) reads[path] = files;
    else delete reads[path];
    times[path] = timingOf({ cases, seconds: base + own({ cases }) }, long);
  }
  return { passed, times, reads };
}
