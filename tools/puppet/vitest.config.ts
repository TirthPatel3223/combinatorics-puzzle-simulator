import { defineConfig } from 'vitest/config';

/** Standalone 3D mesh export for MoYu Puppet Cube I & II layover verification. */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/puppet/*.gen.ts'],
    testTimeout: 120_000,
  },
});
