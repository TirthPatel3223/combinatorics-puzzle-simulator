/** Where layers can stop, from the solved state: ONLY=id,id ... -> fit-out/cubemods/stops.txt. For each candidate angle, the other layers clear there. */
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { CubeModId } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it.each(env.ONLY!.split(',').map((x) => [x] as const))('%s', (id) => {
  const model = new Model(specOf(id as CubeModId)), st = State.solved(model), { grips } = model.spec, seen = new Set<string>(), out: string[] = [];
  grips.forEach((g, i) => {
    if (seen.has(g.group)) return; seen.add(g.group);
    const all = st.members(i).flatMap((p) => [...model.alignsAt(p, st.orientation(p), i)]).filter((a, k, l) => l.findIndex((b) => Math.abs(a.angle - b.angle) < 1e-4) === k).sort((a, b) => a.angle - b.angle);
    const legal = st.stops(i, 1).map((s) => s.angle);
    out.push(`${id} ${g.name} walls ${model.pieces.map((p) => p.walls.length).slice(0, 4)}: ` + all.map((a) => {
      const s = st.clone(), rot = model.table.intern(rotM(g.axis, a.c, a.s)); s.apply({ grip: i, angle: a.angle, rotId: rot }, false);
      return `${((a.angle * 180) / Math.PI).toFixed(2)}${legal.some((x) => Math.abs(x - a.angle) < 1e-3) ? '*' : ''}[${s.free().map((h) => grips[h].name)}]`;
    }).join(' '));
  });
  appendFileSync('fit-out/cubemods/stops.txt', out.join('\n') + '\n');
});
import { rotation } from '../../src/curvy/orient';
function rotM(axis: Parameters<typeof rotation>[0], c: number, s: number) { return rotation(axis, c, s); }
