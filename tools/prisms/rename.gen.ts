/** Writes the algorithms by angle (STEP=1), and reads them back into names after the numbering of stops has changed (STEP=2). */
import { readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { rotationByAngle } from '../../src/curvy/orient';
import { Model } from '../../src/prisms/model';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/prisms/notation';
import { specOf } from '../../src/prisms/specs';
import { State } from '../../src/prisms/state';
it('rename', () => {
  const file = 'fit-out/prisms/by-angle.json', out: Record<string, unknown> = {};
  for (const id of ['jumble-prism-1', 'rhomdo-plus'] as const) {
    const model = new Model(specOf(id));
    if (env.STEP === '1') out[id] = model.spec.algorithms!.map((text) => { const st = State.solved(model); return parseSequence(model, text).map((m) => { const t = resolveMove(st, m)!; st.apply(t); return [t.grip, t.angle]; }); });
    else out[id] = (JSON.parse(readFileSync(file, 'utf8'))[id] as [number, number][][]).map((seq) => { const st = State.solved(model); return seq.map(([grip, angle]) => { const turn = { grip, angle, rotId: model.table.intern(rotationByAngle(model.spec.grips[grip].axis, angle)) }; const move = nameTurn(st, turn); const again = resolveMove(st, move)!; const off = Math.abs(Math.sin((again.angle - angle) / 2)); st.apply(again); return formatMove(model, move) + (off > 1e-6 ? '?!' : ''); }).join(' ') + (st.inShape() && !st.isSolved() ? '' : ' BROKEN'); });
  }
  writeFileSync(env.STEP === '1' ? file : 'fit-out/prisms/renamed.json', JSON.stringify(out, null, 1));
});
