import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/timur-gear-skewb/**/*.gen.ts'], testTimeout: 600000, hookTimeout: 600000, disableConsoleIntercept: true, silent: false } });
