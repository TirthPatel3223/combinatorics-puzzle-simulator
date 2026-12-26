import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { tetraModel } from '../../src/tetra/pieces';
import { TETRA_IDS } from '../../src/tetra/specs';
const OUT = 'fit-out/tetra/pieces.txt';
beforeAll(() => {
  mkdirSync('fit-out/tetra', { recursive: true });
  rmSync(OUT, { force: true });
});
/** Writes the pieces the piece finder makes to fit-out/tetra/pieces.txt: ONLY=<part of an id> npx vitest run -c tools/tetra/vitest.config.ts pieces */
it.each(TETRA_IDS.filter((x) => x.includes(process.env.ONLY ?? '')))('%s', (id) => {
  const t = performance.now();
  const m = tetraModel(id);
  const kinds = m.spec.round?.kinds.map((k) => `${k.name}x${k.at.length} t${k.tiles.length} p${k.parts.length} s${k.stands?.length ?? 0}`) ?? [];
  appendFileSync(OUT, `${id}: ${m.surface} of ${m.pieces.length} pieces, ${m.tileCount} tiles, ${(performance.now() - t).toFixed(0)} ms\n  ${kinds.join(' | ')}\n`);
}, 60000);
