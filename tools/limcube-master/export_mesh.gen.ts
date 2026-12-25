/**
 * Writes the finished meshes (bodies and stickers) of the Master Mixups and the Son-Mum Hybrid for layover.py.
 *   LIM_OUT=<folder> npx vitest run -c tools/limcube-master/vitest.config.ts export_mesh
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { MIXUP_CATALOG } from '../../src/mixup/catalog';
import { exportPose } from '../mixup/export_mesh.gen';

const OUT = process.env.LIM_OUT ?? join(__dirname, '../../dev-assets/limcube-master-mixup/meshes');

it('exports the solved meshes', () => {
  mkdirSync(OUT, { recursive: true });
  for (const s of MIXUP_CATALOG.filter((x) => x.family === 'limcube-master' || (x.family as string) === 'sonmum-hybrid')) {
    writeFileSync(join(OUT, `${s.id}.json`), JSON.stringify(exportPose(s.id, 'solved')));
  }
});
