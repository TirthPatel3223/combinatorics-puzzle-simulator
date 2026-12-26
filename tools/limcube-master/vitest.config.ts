import { defineConfig } from 'vitest/config';

/** Runs the Master Mixup tools (not part of the normal test suite). */
export default defineConfig({
  test: { environment: 'node', include: ['tools/limcube-master/*.gen.ts'], testTimeout: 3_600_000, disableConsoleIntercept: true },
});
