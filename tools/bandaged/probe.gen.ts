import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { BANDAGED } from '../../src/bandaged/ids';
import { Model } from '../../src/bandaged/model';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
it('x', () => {
  const out: string[] = [];
  for (const { id } of BANDAGED) {
    if (env.ONLY && !env.ONLY.split(',').includes(id)) continue;
    const t = performance.now();
    try {
      const m = new Model(specOf(id));
      const s = State.solved(m);
      const kinds = new Map<string, number>();
      for (const p of m.pieces ?? m.spec.pieces) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
      out.push(`${id}: ${m.visible}/${m.spec.pieces.length} pieces, ${m.stickerCount} tiles, r ${m.radius.toFixed(2)}, ${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ')} | free: ${[...s.free()].map((i) => m.spec.grips[i].name).join(' ')} / ${m.spec.grips.length} | solved ${s.isSolved()} | ${Math.round(performance.now() - t)} ms`);
    } catch (e) { out.push(`${id}: ${(e as Error).stack?.split('\n').slice(0, 4).join(' ')}`); }
  }
  writeFileSync('fit-out/bandaged/probe.txt', out.join('\n') + '\n');
});
