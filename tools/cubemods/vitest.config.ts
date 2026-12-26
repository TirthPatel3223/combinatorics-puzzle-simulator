import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/cubemods/**/*.gen.ts'], testTimeout: 600000 } });
