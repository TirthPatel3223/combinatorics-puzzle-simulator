/**
 * The tests of a deploy (.github/workflows/deploy.yml):
 *
 *   node tools/test/run.mjs --shard=2/19 [--ledger=dir] [--all] [--again]
 *
 * A test file that has passed is not run again as long as nothing it depends on has changed: its own code, the code it uses, the
 * installed packages and the test settings (fingerprint.mjs). The ledger remembers those fingerprints between deploys; without one,
 * everything runs. Files that read others from the disk always run. `npm test` runs all tests, always.
 *
 * The rest is dealt out to the machines by how long it took the last time, long files in parts (deal.mjs, parts.mjs). The ledger
 * remembers those times too; tests/timings.json has them for files it does not know.
 *
 * `--all` runs everything, and works out the models and pieces itself instead of reading those of `npm run bake` (tests/ready.ts).
 * `--again` is for a machine that GitHub starts once more after a failure: the ledger may have changed since, and with it the dealing,
 * so it runs all that has not passed.
 *
 *   node tools/test/run.mjs --site     runs the tests that look at the files of the site in public/, always all of them
 *
 * Those run beside the build, which has these files. The other machines do without: they fetch only the ready-made models and pieces
 * that their tests read (tests/ready.ts; the ledger knows which).
 *
 *   node tools/test/run.mjs --merge=from --ledger=to     puts the ledgers of all machines together
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { readIndex } from '../bake/plugin.mjs';
import { LONG, plan, readTimings } from './deal.mjs';
import { mergeLedgers } from './ledger.mjs';
import { runTests } from './vitest.mjs';

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const root = resolve(import.meta.dirname, '../..');
const dir = resolve(root, opt('ledger') ?? '.test-ledger');
const read = (file) => {
  const it = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  return { passed: it.passed ?? {}, times: it.times ?? {}, reads: it.reads ?? {} };
};
const write = (name, ledger) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), JSON.stringify(ledger));
};
const before = read(join(dir, 'ledger.json'));

if (opt('merge')) {
  const from = resolve(root, opt('merge'));
  const parts = existsSync(from) ? readdirSync(from, { recursive: true }).map(String).filter((f) => f.endsWith('part.json')) : [];
  const ledger = mergeLedgers(before, parts.map((f) => JSON.parse(readFileSync(join(from, f), 'utf8'))), LONG);
  // Only of files that are still there.
  for (const list of [ledger.passed, ledger.times, ledger.reads]) for (const f of Object.keys(list)) if (!existsSync(resolve(root, f))) delete list[f];
  write('ledger.json', ledger);
  console.log(`${parts.length} ledgers put together`);
  process.exit(0);
}

// It needs the installed packages, which --merge does without.
const { fingerprints, siteTests } = await import('./fingerprint.mjs');
if (args.includes('--site')) process.exit(runTests(root, siteTests(root).map((path) => ({ path, part: 1, of: 1, cost: 1 })), {}, ['--reporter=default']).status);

const site = new Set(siteTests(root));
const now = await fingerprints(root);
const all = args.includes('--all');
const files = Object.keys(now).filter((f) => !site.has(f)).sort();
const due = files.filter((f) => all || !now[f] || before.passed[f] !== now[f]);
const [index, count] = (args.includes('--again') ? '1/1' : (opt('shard') ?? '1/1')).split('/').map(Number);
const known = { ...readTimings(root), ...before.times };
const machines = plan(due, count, known);
const own = machines[index - 1];
const seconds = (list) => Math.round(list.reduce((s, u) => s + u.cost, 0));
console.log(`${files.length} test files, ${files.length - due.length} unchanged since they passed, ${due.length} to run (${seconds(machines.flat())} s). Here: ${own.length} (${seconds(own)} s), of which ${own.filter((u) => u.of > 1).length} in part`);

if (all) process.env.LIVE = '1';
else {
  const { files: ready } = readIndex(root);
  // Of a file that never ran here: the models and scrambles of the puzzles it is about.
  const guess = (path) => {
    const engine = path.split('/')[1];
    return Object.keys(ready).filter((k) => ready[k][0] === `${engine}.model` || ready[k][0] === `${engine}.scrambles`);
  };
  const keys = new Set(own.flatMap((u) => before.reads[u.path] ?? (before.times[u.path] === undefined ? guess(u.path) : [])));
  const wanted = [...keys].filter((k) => ready[k]).map((k) => `${k}-${ready[k][1]}.geo`).filter((f) => !existsSync(resolve(root, 'public/geometry', f)));
  if (wanted.length) {
    const start = performance.now();
    spawnSync('git', ['sparse-checkout', 'add', '--stdin'], { cwd: root, input: wanted.map((f) => `/public/geometry/${f}\n`).join(''), stdio: ['pipe', 'inherit', 'inherit'] });
    console.log(`${wanted.length} ready-made files fetched in ${((performance.now() - start) / 1000).toFixed(1)} s`);
  }
}
const went = {};
let status = 0;
if (own.length) {
  // All cores: left to itself vitest keeps one free.
  const run = runTests(root, own, known, ['--reporter=dot', `--maxWorkers=${availableParallelism()}`]);
  status = run.status;
  for (const f of run.files) {
    const u = own.find((o) => o.path === f.path);
    went[f.path] = { ...f, part: u.part, of: u.of, print: now[f.path], live: all };
  }
  const missing = own.filter((u) => !went[u.path]).map((u) => u.path);
  if (missing.length) {
    console.error(`Did not run: ${missing.join(', ')}`);
    status ||= 1;
  }
  const took = Object.values(went).sort((a, b) => b.seconds - a.seconds).slice(0, 5);
  console.log(`Longest: ${took.map((f) => `${f.path}${f.of > 1 ? ` (${f.part}/${f.of})` : ''} ${f.seconds.toFixed(0)} s, expected ${own.find((u) => u.path === f.path).cost.toFixed(0)}`).join('; ')}`);
}
// What was known before stays in the ledger of the next deploy (--merge).
write('part.json', went);
process.exit(status);
