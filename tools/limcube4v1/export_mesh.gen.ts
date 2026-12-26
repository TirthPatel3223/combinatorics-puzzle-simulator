/**
 * Exports the real final LimCube 4x4 Mixup I meshes (bodies + lifted stickers) as JSON for Python layover.
 * Run: npx vitest run --config tools/limcube4v1/vitest.config.ts tools/limcube4v1/export_mesh.gen.ts
 * Output: dev-assets/limcube-4x4-mixup-1/meshes/<tag>.json (gitignored)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = join(__dirname, '../../dev-assets/limcube-4x4-mixup-1/meshes');

it('exports LimCube 4x4 Mixup I poses', () => {
  mkdirSync(OUT, { recursive: true });
  const poses = [
    exportPose('limcube-4x4-mixup-i', 'solved'),
    exportPose('limcube-4x4-mixup-i', 'turn30', [], { slice: 'E', angleDeg: 30 }),
  ];
  for (const p of poses) writeFileSync(join(OUT, `${p.tag}.json`), JSON.stringify(p));
}, 120_000);
