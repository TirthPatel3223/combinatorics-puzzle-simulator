/** Runs all tests and writes how long each file took, in seconds, to tests/timings.json (sequencer.mjs deals them out by it). */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'tests-'));
const out = join(dir, 'report.json');
const { status } = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${out}`], { stdio: 'inherit' });
const { testResults } = JSON.parse(readFileSync(out, 'utf8'));
rmSync(dir, { recursive: true, force: true });
const times = testResults.map((r) => [relative('.', r.name).replaceAll('\\', '/'), Math.round((r.endTime - r.startTime) / 100) / 10]);
writeFileSync('tests/timings.json', `${JSON.stringify(Object.fromEntries(times.sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
process.exit(status ?? 1);
