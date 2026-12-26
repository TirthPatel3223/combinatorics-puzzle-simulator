/** Pieces and stops:  ONLY=id,id npx vitest run --config tools/icosa/vitest.config.ts tools/icosa/probe.gen.ts --disable-console-intercept */
import { it } from 'vitest';
import { env } from 'node:process';
import { Model } from '../../src/icosa/model';
import { State } from '../../src/icosa/state';
import { SPECS } from '../../src/icosa/specs';
it('probe', () => {
  for (const s of SPECS.filter((q) => !env.ONLY || env.ONLY.split(',').includes(q.id))) {
    try {
      const t0 = performance.now(); const m = new Model(s); const t = performance.now() - t0; const st = State.solved(m);
      const seen = new Set<string>();
      m.axes.forEach((x, a) => x.cuts.forEach((_, l) => seen.add(`${s.families[x.family].label} ${l}: ${[1, -1].map((d) => st.stops(a, d as 1, l).map((q) => (q.angle * 57.29578).toFixed(1)).join(' ')).join(' | ')}`)));
      console.log(`${s.id}: pieces ${m.visibleCount}/${m.pieces.length} stickers ${m.stickerCount} (${m.shapes.map((x) => `${x.count}x${x.faces.length}`).join(' ')}) free ${st.free().length}/${m.axes.reduce((n, x) => n + x.cuts.length, 0)} solved ${st.isSolved()} ${t.toFixed(0)} ms\n   ${[...seen].join('\n   ')}`);
    } catch (e) { console.log(s.id, 'ERROR', String(e)); }
  }
});
