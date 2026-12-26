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
...Object.fromEntries(['0.03,0.02,0.05', '0.03,0.045,0.03', '0.03,0.045,0.07', '0.03,0.045,0.09', '0.03,0.07,0.05'].flatMap((x) => ['benjy-siamese-octagon', 'siamese-octagon-cube', 'siamese-cube-octagon-cube', 'siamese-octagon-cube-octagon'].map((id) => [`${id}@${x}`, [id, '', x] as [string, string, string]]))),
  'tony-overlapping-cube@chequer': ['tony-overlapping-cube', 'M2 E2 S2'],
  'conjoined-triple-3x3@black': ['conjoined-triple-3x3', '', 'black'],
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
  const body: number[] = [];
  const piece: number[] = [];
  /** Every part of a joint belongs to the puzzle whose middle is nearest. */
  const owner = (i: number, q: readonly number[]) => {
    const parts = model.pieces[i].parts ?? [];
    const far = (b: number) => Math.hypot(...spec.bodies![b].centre.map((x, a) => x - q[a]));
    return parts.length ? parts.map((x) => x.body).reduce((a, b) => (far(b) < far(a) ? b : a)) : 0;
  };
  buildPieces(model).forEach((b, i) => {
    const m = s.motion(i);
    for (let k = 0; k < b.indices.length; k++) {
      const v = b.indices[k];
      p.push(...move(m, [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]]).map((x) => +x.toFixed(4)));
      if (k % 3 === 0) {
        c.push(b.paint[v]);
        const q = [0, 1, 2].map((a) => [0, 1, 2].reduce((sum, j) => sum + b.positions[3 * b.indices[k + j] + a] / 3, 0));
        body.push(owner(i, move(m, q as [number, number, number])));
        piece.push(i);
      }
    }
  });
  writeFileSync(`fit-out/bandaged/mesh${env.SUFFIX ?? ''}/${name.replace(/'/g, 'i')}.json`, JSON.stringify({ p, c, body, piece, layers: spec.bodies && Object.fromEntries(spec.grips.map((g, i) => [g.name, { axis: g.axis, centre: g.centre ?? [0, 0, 0], pieces: s.members(i) ?? [] }])), centres: spec.bodies?.map((b) => b.centre), colors: model.spec.colors, plastic: model.spec.look.plastic, middle: model.spec.middle ?? [0, 0, 0], radius: model.radius, paint: !!look.paint }));
});
