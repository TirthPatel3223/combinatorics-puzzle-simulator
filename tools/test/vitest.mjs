/** Runs vitest on the given parts of test files (see parts.mjs) and says how each went. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * `units` = `[{ path, part, of, cost }]`, or null for all test files. Gives vitest's exit status and for each file that was gone through
 * `{ path, seconds, all, state, cases }`: `all` cases in the file, and the time of those that ran.
 */
export function runTests(root, units, known, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'tests-'));
  const results = join(dir, 'results');
  mkdirSync(results);
  const parts = Object.fromEntries((units ?? []).map(({ path, part, of, cost }) => [path, { part, of, cost, times: of > 1 ? known[path].cases : undefined }]));
  const plan = join(dir, 'plan.json');
  writeFileSync(plan, JSON.stringify({ dir: results, parts }));
  const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...(units ?? []).map((u) => u.path), ...args], { cwd: root, stdio: 'inherit', env: { ...process.env, TEST_PLAN: plan } });
  const files = readdirSync(results).map((f) => JSON.parse(readFileSync(join(results, f), 'utf8')));
  rmSync(dir, { recursive: true, force: true });
  return { status: status ?? 1, files };
}

/** What a run tells about the cost of a file, for tests/timings.json: a number, or for a long one the times of its cases too, but for those that take no time. */
export function timingOf({ seconds, cases }, long) {
  const own = Object.values(cases).reduce((a, b) => a + b, 0);
  const round = (x) => Math.round(x * 10) / 10;
  return seconds > long ? { base: round(Math.max(0, seconds - own)), cases: Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, round(v)]).filter(([, v]) => v)) } : round(seconds);
}
