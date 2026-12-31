/**
 * The tests of a deploy (.github/workflows/deploy.yml):
 *
 *   node tools/test/run.mjs --shard=2/10 [--ledger=dir] [--all]
 *
 * A test file that has passed is not run again as long as nothing it depends on has changed: the file, all it imports directly
 * or through others, the installed packages and the test settings. The ledger remembers those fingerprints between deploys; without
 * one, everything runs. Files that read others from the disk always run. `npm test` runs all tests, always.
 *
 *   node tools/test/run.mjs --merge=from --ledger=to     puts the ledgers of all machines together
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { deal, timings } from './deal.mjs';
import { fingerprints } from './fingerprint.mjs';

const args = process.argv.slice(2);
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const root = resolve(import.meta.dirname, '../..');
const ledgerFile = (dir) => join(resolve(root, dir), 'passed.json');
const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
const write = (dir, passed) => {
  mkdirSync(resolve(root, dir), { recursive: true });
  writeFileSync(ledgerFile(dir), JSON.stringify(passed));
};
const ledger = opt('ledger') ?? '.test-ledger';

if (opt('merge')) {
  const from = resolve(root, opt('merge'));
  const parts = existsSync(from) ? readdirSync(from, { recursive: true }).filter((f) => String(f).endsWith('passed.json')) : [];
  const all = Object.assign({}, read(ledgerFile(ledger)), ...parts.map((f) => read(join(from, String(f)))));
  // Only of files that are still there.
  write(ledger, Object.fromEntries(Object.entries(all).filter(([f]) => existsSync(resolve(root, f)))));
  console.log(`${parts.length} ledgers put together`);
  process.exit(0);
}

const now = await fingerprints(root);
const before = args.includes('--all') ? {} : read(ledgerFile(ledger));
const files = Object.keys(now).sort();
const due = files.filter((f) => !now[f] || before[f] !== now[f]);
const [index, count] = (opt('shard') ?? '1/1').split('/').map(Number);
const cost = timings(root);
const own = deal(due, count, cost)[index - 1];
console.log(`${files.length} test files, ${files.length - due.length} unchanged since they passed, ${due.length} to run, ${own.length} of them here`);

const passed = {};
let status = 0;
if (own.length) {
  mkdirSync(resolve(root, ledger), { recursive: true });
  const report = join(resolve(root, ledger), 'report.json');
  status = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...own, '--reporter=dot', '--reporter=json', `--outputFile.json=${report}`], { cwd: root, stdio: 'inherit' }).status ?? 1;
  const results = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')).testResults : [];
  for (const r of results) {
    const f = relative(root, r.name).replaceAll('\\', '/');
    if (r.status === 'passed' && now[f]) passed[f] = now[f];
  }
  const ran = new Set(results.map((r) => relative(root, r.name).replaceAll('\\', '/')));
  const missing = own.filter((f) => !ran.has(f));
  if (missing.length) {
    console.error(`Did not run: ${missing.join(', ')}`);
    status ||= 1;
  }
}
// What was known before stays in the ledger of the next deploy (--merge).
write(ledger, passed);
process.exit(status);
