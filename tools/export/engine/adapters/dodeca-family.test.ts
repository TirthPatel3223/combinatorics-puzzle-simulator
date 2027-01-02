/** Scratch exploration of the dodeca engine (replaced by the adapter's self-test later). */
import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { DODECA_IDS } from '../../../../src/dodeca/ids';
import { dodecaModel } from '../../../../src/dodeca/model';
import { DodecaState, spotsOf } from '../../../../src/dodeca/state';

const OUT = 'C:/Users/tirth/AppData/Local/Temp/claude/s/553692626674/scratchpad/work/dodeca/explore.txt';

it('explores', () => {
  writeFileSync(OUT, '');
  const want = (process.env.IDS ?? '').split(',').filter(Boolean);
  for (const id of DODECA_IDS) {
    if (want.length && !want.includes(id)) continue;
    const t0 = Date.now();
    const model = dodecaModel(id);
    const t1 = Date.now();
    const spots = spotsOf(model);
    const s = DodecaState.solved(model);
    const lines: string[] = [];
    lines.push(`== ${id}: build ${t1 - t0} ms, pieces ${model.pieces.length}, surface ${model.surface}, kinds ${model.kinds.length}, caps ${model.caps.length}, grips ${model.grips.length}, glued ${model.glued}, spots ${spots.flat().length}, group ${model.spec.group.length}, jumbles ${model.spec.jumbles}`);
    model.kinds.forEach((k, ki) => {
      const first = model.pieces.find((p) => p.kind === ki)!;
      const sp = spots[first.id] ?? [];
      lines.push(`  kind ${ki}: n ${k.at.length} body ${k.body} inside [${k.inside.map((i) => model.caps[i].id).join(' ')}] cuts [${k.cuts.map((i) => model.caps[i].id).join(' ')}] faces [${k.faces.join(' ')}] pts ${k.points.length} lumps ${k.lumps}${k.pit ? ' PIT' : ''}${k.wedge !== undefined ? ' wedge' : ''} spots ${sp.length} zones [${sp.map((x) => x.zone).join(' ')}] home0 ${first.home.map((x) => x.toFixed(2)).join(',')}`);
    });
    lines.push(`  grips: ${model.grips.map((g) => `${g.id}/${g.order}${g.stops ? '/s' + g.stops : ''}${g.rare ? '/rare' : ''}${g.code ? '/c' + g.code : ''}`).join(' ')}`);
    lines.push(`  free at home: ${s.freeGrips().length}; stops(0,+): ${s.stops(0, 1).map((t) => `${t.label}=${((t.angle * 180) / Math.PI).toFixed(2)}`).join(' ')}`);
    appendFileSync(OUT, lines.join('\n') + '\n');
  }
});
