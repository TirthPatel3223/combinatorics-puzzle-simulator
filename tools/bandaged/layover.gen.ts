/**
 * Writes the app's final meshes for layover.py: fit-out/bandaged/mesh/<id>.json, triangles with the colour of each.
 *   ONLY=id,id npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { parseTurns } from '../../src/bandaged/notation';
import { buildPieces } from '../../src/bandaged/render/build';
import { specOf } from '../../src/bandaged/specs';
import { State, move } from '../../src/bandaged/state';

/** Photos of puzzles in mid-turn, and other ready patterns. */
const EXTRA: Record<string, [string, string, string?]> = {
  'calvins-evil-twin-4x4@U': ['calvins-evil-twin-4x4', "U"], "calvins-evil-twin-4x4@U'": ['calvins-evil-twin-4x4', "U'"],
  'cubetwist-bandaged-kit@bar': ['cubetwist-bandaged-kit', '', 'bar'],
  'calvins-padlock-cube@M': ['calvins-padlock-cube', 'M2'],
};
mkdirSync(`fit-out/bandaged/mesh${env.SUFFIX ?? ''}`, { recursive: true });
const all: [string, string, string, string?][] = [...BANDAGED.map((p): [string, string, string] => [p.id, p.id, '']), ...Object.entries(EXTRA).map(([k, v]): [string, string, string, string?] => [k, ...v])];
it.each(all.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p[1])))('%s', (name, id, alg, pattern) => {
  // BORDER and CORNER try other stickers, SUFFIX keeps those meshes apart.
  const spec = specOf(id as (typeof BANDAGED)[number]['id'], pattern);
  const look = { ...spec.look, ...(env.BORDER ? { border: spec.look.border + Number(env.BORDER) } : {}), ...(env.CORNER ? { corner: spec.look.corner + Number(env.CORNER) } : {}) };
  const model = new Model({ ...spec, look });
  const s = State.solved(model);
  for (const t of parseTurns(model, alg)) if (!s.apply(t)) throw new Error('blocked');
  const p: number[] = [];
  const c: number[] = [];
  buildPieces(model).forEach((b, i) => {
    const m = s.motion(i);
    for (let k = 0; k < b.indices.length; k++) {
      const v = b.indices[k];
      p.push(...move(m, [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]]).map((x) => +x.toFixed(4)));
      if (k % 3 === 0) c.push(b.paint[v]);
    }
  });
  writeFileSync(`fit-out/bandaged/mesh${env.SUFFIX ?? ''}/${name.replace(/'/g, 'i')}.json`, JSON.stringify({ p, c, colors: model.spec.colors, plastic: model.spec.look.plastic, middle: model.spec.middle ?? [0, 0, 0], radius: model.radius, paint: !!look.paint }));
});
