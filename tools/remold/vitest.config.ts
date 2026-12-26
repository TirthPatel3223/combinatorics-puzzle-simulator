import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tools/remold/**/*.gen.ts'], testTimeout: 600000 } });
