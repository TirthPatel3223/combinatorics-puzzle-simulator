/**
 * Exports the real final Son-Mum 4x4 V2 meshes (bodies + lifted stickers) as JSON for the Python layover tools.
 * Run: npx vitest run --config tools/sonmum4v2/vitest.config.ts tools/sonmum4v2/export_mesh.gen.ts
 * Output: dev-assets/son-mum-4x4-v2/meshes/<tag>.json (gitignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = join(__dirname, '../../../../../dev-assets/son-mum-4x4-v2/meshes');

it('exports Son-Mum 4x4 V2 poses', () => {
  mkdirSync(OUT, { recursive: true });
  const poses = [
    exportPose('4x4-son-mum-v2', 'solved'),
    exportPose('4x4-son-mum-v2', 'turn45', [], { slice: 'Eu', angleDeg: 45 }),
  ];
  for (const p of poses) writeFileSync(join(OUT, `${p.tag}.json`), JSON.stringify(p));
}, 120_000);
