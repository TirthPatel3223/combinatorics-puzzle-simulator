/**
 * Exports the real final Son-Mum V1 meshes (bodies + lifted stickers) as JSON for the Python layover tools.
 * Run: npx vitest run --config tools/sonmum1/vitest.config.ts tools/sonmum1/export_mesh.gen.ts
 * Output: dev-assets/son-mum-v1/meshes/<tag>.json (gitignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = join(__dirname, '../../dev-assets/son-mum-v1/meshes');

it('exports Son-Mum V1 poses', () => {
  mkdirSync(OUT, { recursive: true });
  const poses = [
    exportPose('3x3-son-mum-v1', 'solved'),
    exportPose('3x3-son-mum-v1', 'turn45', [], { slice: 'E', angleDeg: 45 }),
    exportPose('3x3-son-mum-v1', 'after_e'),
  ];
  for (const p of poses) writeFileSync(join(OUT, `${p.tag}.json`), JSON.stringify(p));
}, 120_000);
