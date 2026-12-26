import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tools/camosq2/*.gen.ts'] } });
