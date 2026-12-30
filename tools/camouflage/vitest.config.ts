import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tools/camouflage/**/*.gen.ts'], testTimeout: 600000 } });
