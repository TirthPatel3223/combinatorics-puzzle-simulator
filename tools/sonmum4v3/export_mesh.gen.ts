/**
 * Exports the real final Son-Mum 4x4 V3 meshes (bodies + lifted stickers) as JSON for the Python layover tools.
 * Run: npx vitest run --config tools/sonmum4v3/vitest.config.ts tools/sonmum4v3/export_mesh.gen.ts
 * Output: dev-assets/son-mum-4x4-v3/meshes/<tag>.json (gitignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = join(__dirname, '../../../../../dev-assets/son-mum-4x4-v3/meshes');

it('exports Son-Mum 4x4 V3 poses', () => {
  mkdirSync(OUT, { recursive: true });
  const poses = [
    exportPose('4x4-son-mum-v3', 'solved'),
    exportPose('4x4-son-mum-v3', 'turn45', [], { slice: 'E', angleDeg: 45 }),
  ];
  for (const p of poses) writeFileSync(join(OUT, `${p.tag}.json`), JSON.stringify(p));
}, 120_000);
