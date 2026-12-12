/**
 * Face-on orthographic render of the app's own meshes (solved) in the canonical face frame used by the photo tools.
 *
 *   FACES=F:U,U:L npx vitest run -c tools/discrete-pyraminx/vitest.config.ts render
 *
 * FACES lists "<face as the tip opposite it>:<tip that points up>". Writes face_<tip>_<up>.ppm (colour) and
 * face_<tip>_<up>_mask.pgm (0 background, 128 dark plastic or gap, 255 coloured plastic) to fit-out/discrete-pyraminx/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { TipName } from '../../src/discretepyraminx/geometry';
import { S, renderFace } from './raster';

const OUT = 'fit-out/discrete-pyraminx';

it('renders the faces', () => {
  mkdirSync(OUT, { recursive: true });
  for (const [tip, up] of (process.env.FACES ?? 'F:U').split(',').map((s) => s.split(':') as [TipName, TipName])) {
    const { rgb, mask, family } = renderFace(tip, up);
    const head = (magic: string) => Buffer.from(`${magic}\n${S} ${S}\n255\n`);
    const name = `${OUT}/face_${tip}_${up}`;
    writeFileSync(`${name}.ppm`, Buffer.concat([head('P6'), Buffer.from(rgb)]));
    writeFileSync(`${name}_mask.pgm`, Buffer.concat([head('P5'), Buffer.from(mask)]));
    writeFileSync(`${name}_family.pgm`, Buffer.concat([head('P5'), Buffer.from(family)]));
  }
});
