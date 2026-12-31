/**
 * The vitest runner of tools/test/run.mjs and time.mjs. It does two things on top of the usual one:
 *
 * - It runs one part of a test file and leaves the rest to other machines, so that a long file does not keep everybody waiting. Every
 *   machine finds the same cases in the file and deals them out in the same way, so each case is run by exactly one of them.
 * - It writes down how long each case took, for the next time.
 *
 * What it deals out are single tests; those of a suite that takes long to make something for all of them first (`beforeAll`) stay together.
 *
 * TEST_PLAN names a file with { dir, parts: { <test file>: { part, of, cost, times } } } (run.mjs).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { TestRunner } from 'vitest';
import { deal } from './deal.mjs';

/** The cases of a file that can be run on their own, each with a name no other has. */
export function unitsOf(file, together) {
  const out = [];
  const seen = new Map();
  const walk = (task, path) => {
    const name = [...path, task.name].join(' > ');
    if (task.type === 'suite' && !together(task, name)) {
      for (const t of task.tasks) walk(t, [...path, task.name]);
      return;
    }
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    out.push({ name: n ? `${name} (${n + 1})` : name, task });
  };
  for (const t of file.tasks) walk(t, []);
  return out;
}

/** Which of the units belong to one part. */
export function unitsOfPart(units, part, of, times = {}) {
  return new Set(deal(units, of, (u) => 0.01 + (times[u.name] ?? 0))[part - 1]);
}

const skip = (task) => {
  task.mode = 'skip';
  for (const t of task.tasks ?? []) skip(t);
};
/** Suites with nothing left to run are left out themselves. */
const prune = (suite) => {
  for (const t of suite.tasks) if (t.type === 'suite') prune(t);
  if (suite.tasks.length && suite.tasks.every((t) => t.mode === 'skip' || t.mode === 'todo')) suite.mode = 'skip';
};
const prepares = (suite) => {
  const hooks = TestRunner.getSuiteHooks(suite);
  return ['beforeAll', 'afterAll', 'aroundAll'].some((h) => hooks[h]?.length);
};
/** As the times of the last run have it, so that every machine sees the same units; a suite they do not know stays together. */
const asBefore = (times = {}) => (suite, name) => prepares(suite) && !Object.keys(times).some((k) => k.startsWith(`${name} > `));
/** After a run of the whole suite: preparing that takes little of its time can be done on several machines, and so can more of it if the suite is one of the longest. */
const asSeen = (suite) => {
  if (!prepares(suite)) return false;
  const all = suite.result?.duration ?? 0;
  const preparing = all - suite.tasks.reduce((s, t) => s + (t.result?.duration ?? 0), 0);
  return preparing > Math.max(1000, all / (all > 20_000 ? 2 : 4));
};
const count = (task) => (task.type === 'suite' ? task.tasks.reduce((n, t) => n + count(t), 0) : 1);

export default class PartRunner extends TestRunner {
  started = new Map();
  plan = JSON.parse(readFileSync(process.env.TEST_PLAN, 'utf8'));

  pathOf = (file) => relative(this.config.root, file).replaceAll('\\', '/');

  onBeforeCollect(paths) {
    for (const p of paths) this.started.set(this.pathOf(p), performance.now());
  }

  onCollected(files) {
    for (const file of files) {
      const path = this.pathOf(file.filepath);
      const own = this.plan.parts[path];
      if (!own || own.of === 1) continue;
      const units = unitsOf(file, asBefore(own.times));
      // Fewer cases than parts: this one may have nothing to do.
      const mine = unitsOfPart(units, own.part, own.of, own.times);
      for (const u of units) if (!mine.has(u)) skip(u.task);
      prune(file);
    }
  }

  async onAfterRunFiles(files) {
    await super.onAfterRunFiles(files);
    for (const file of files) {
      const path = this.pathOf(file.filepath);
      const own = this.plan.parts[path];
      const before = own?.of > 1 ? asBefore(own.times) : () => true;
      const units = unitsOf(file, (suite, name) => before(suite, name) && asSeen(suite));
      const cases = Object.fromEntries(units.filter((u) => u.task.result?.duration !== undefined).map((u) => [u.name, Math.round(u.task.result.duration) / 1000]));
      const seconds = Math.round(performance.now() - this.started.get(path)) / 1000;
      // A run that did not get through the file has nothing to say about it.
      const all = file.tasks.reduce((n, t) => n + count(t), 0);
      writeFileSync(join(this.plan.dir, `${path.replace(/[^\w.-]/g, '_')}.json`), JSON.stringify({ path, seconds, all, state: file.result?.state ?? file.mode, cases, reads: [...(globalThis.__readyFiles ?? [])] }));
    }
  }
}
