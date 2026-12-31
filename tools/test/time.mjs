/**
 * Runs all tests, or those named, and writes how long each file took, in seconds, to tests/timings.json. That is what a deploy without a
 * ledger deals them out by (deal.mjs).
 */
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { LONG, readTimings } from './deal.mjs';
import { runTests, timingOf } from './vitest.mjs';

const root = resolve(import.meta.dirname, '../..');
const only = process.argv.slice(2);
const { status, files } = runTests(root, null, {}, only);
const times = { ...(only.length ? readTimings(root) : {}), ...Object.fromEntries(files.map((f) => [f.path, timingOf(f, LONG)])) };
writeFileSync(resolve(root, 'tests/timings.json'), `${JSON.stringify(Object.fromEntries(Object.entries(times).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`);
process.exit(status);
