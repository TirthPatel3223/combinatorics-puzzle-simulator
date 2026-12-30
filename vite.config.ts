import { defineConfig } from 'vitest/config';
import { bakedGeometry } from './tools/bake/plugin.mjs';
import LongestFirst from './tools/test/sequencer.mjs';

export default defineConfig({
  // Relative asset paths, so the site works from a GitHub Pages project URL (/<repo>/) or any sub-folder.
  base: './',
  plugins: [bakedGeometry()],
  build: {
    target: 'es2022',
    sourcemap: true,
    // three.js is most of the bundle; splitting it buys nothing for a single-page app.
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    // The whole suite runs on a 2-core CI runner, where heavy engine tests take longer than vitest's 5 s
    // default. Tests that need more still set their own timeout.
    testTimeout: 180_000,
    sequence: { sequencer: LongestFirst },
  },
});
