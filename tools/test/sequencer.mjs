/**
 * Starts the longest test files first, so that nothing waits for one at the end. tests/timings.json says how long each took
 * (`npm run test:time` renews it), or the plan of a deploy (run.mjs). A file that is not in it counts as an average one.
 */
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { BaseSequencer } from 'vitest/node';
import { costs, readTimings } from './deal.mjs';

export default class LongestFirst extends BaseSequencer {
  async sort(files) {
    const { root } = this.ctx.config;
    const { parts } = process.env.TEST_PLAN ? JSON.parse(readFileSync(process.env.TEST_PLAN, 'utf8')) : { parts: {} };
    const cost = costs(readTimings(root));
    const of = (spec) => {
      const path = relative(root, spec.moduleId).replaceAll('\\', '/');
      return parts[path]?.cost ?? cost(path);
    };
    return [...files].sort((a, b) => of(b) - of(a));
  }
}
