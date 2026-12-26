/**
 * Starts the longest test files first, so that no machine waits for one at the end. tests/timings.json says how long each took;
 * `npm run test:time` renews it. A file that is not in it counts as an average one.
 */
import { relative } from 'node:path';
import { BaseSequencer } from 'vitest/node';
import { timings } from './deal.mjs';

export default class LongestFirst extends BaseSequencer {
  async sort(files) {
    const { root } = this.ctx.config;
    const cost = timings(root);
    const of = (spec) => cost(relative(root, spec.moduleId).replaceAll('\\', '/'));
    return [...files].sort((a, b) => of(b) - of(a));
  }
}
