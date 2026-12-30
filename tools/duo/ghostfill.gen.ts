/** npx vite-node tools/duo/ghostfill.gen.ts: which cuts of the Duo Ghost's three hidden corners, and which thin axis, turns can reach. */
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { reopenerOf } from '../../src/gridmods/reopen';
import { mulberry32 } from '../../src/gridmods/scramble';
import { finish } from '../../src/gridmods/specs';
import { ghostDraft } from '../../src/gridmods/duos';
import { State } from '../../src/gridmods/state';
for (const thin of [0, 1, 2] as const) for (const a of [0, 1, 2] as const) for (const b of [0, 1, 2] as const) for (const c of [0, 1, 2] as const) {
  const model = new Model(finish('aj-duo-ghost-cube', ghostDraft(thin, [a, b, c])));
  const s = State.solved(model);
  for (const n of model.spec.lead) for (const t of parseTurns(model, n)) s.apply(t);
  try { console.log('thin', thin, 'hidden', a, b, c, 'pieces', model.pieces.length, 'opens after', reopenerOf(model).solve(s, mulberry32(1)).length, 'turns, lead', model.spec.lead.join(' ')); } catch { /* not reachable */ }
}
