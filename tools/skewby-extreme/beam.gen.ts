/**
 * Beam search for a CUBE-KEEPING sequence that parts a twin pair. Seeds: UF to a twin-cut stop;
 * every state kept has at least one pair parted; ranked by how many pieces are out of cube shape.
 *   npx vitest run -c tools/skewby-extreme/vitest.config.ts beam --reporter=verbose --silent=false
 */
import { it } from 'vitest';
import { twinPairs } from '../../src/skewbyextreme/scramble';
import { type AppliedTurn, labelFor } from '../../src/skewbyextreme/notation';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { ExtremeState } from '../../src/skewbyextreme/state';

const RAD = Math.PI / 180;
const model = buildModel();
const pairs = twinPairs(model);
const parted = (st: ExtremeState) => pairs.filter(([i, j]) => st.orient[i] !== st.orient[j]).length;
const BEAM = 600;
const MAXDEPTH = 12;

it('beam search', () => {
  const t0 = Date.now();
  type Node = { st: ExtremeState; labels: string[]; disp: number };
  const keyOf = (st: ExtremeState) => Array.from(st.orient).join(',');
  const seen = new Set<string>();
  const solved = ExtremeState.solved(model);
  let level: Node[] = [];
  for (const dir of [1, -1] as const) {
    for (const stop of solved.stops('UF', dir)) {
      const deg = Math.round(Math.abs(stop.angle) / RAD);
      if (deg !== 55 && deg !== 125) continue;
      const t: AppliedTurn = { turn: 'UF', angle: stop.angle, c: stop.c, s: stop.s, label: labelFor('UF', dir, Math.abs(stop.angle) / RAD) };
      const st = solved.clone();
      st.apply(t);
      level.push({ st, labels: [t.label], disp: st.displaced().length });
    }
  }
  const found: Node[] = [];
  for (let depth = 2; depth <= MAXDEPTH && level.length && Date.now() - t0 < 420_000; depth++) {
    const next: Node[] = [];
    for (const { st, labels } of level) {
      for (const turn of st.freeTurns()) {
        for (const dir of [1, -1] as const) {
          for (const x of st.stops(turn, dir).filter((y) => Math.abs(y.angle) <= Math.PI + 1e-6)) {
            const t: AppliedTurn = { turn, angle: x.angle, c: x.c, s: x.s, label: labelFor(turn, dir, Math.abs(x.angle) / RAD) };
            const n = st.clone();
            n.apply(t);
            if (parted(n) === 0 && depth > 2) continue; // a pair must stay parted... (depth 2 may still be unparted)
            const k = keyOf(n);
            if (seen.has(k)) continue;
            seen.add(k);
            const disp = n.displaced().length;
            const node = { st: n, labels: [...labels, t.label], disp };
            if (disp === 0 && parted(n) > 0) found.push(node);
            next.push(node);
          }
        }
      }
    }
    next.sort((a, b) => a.disp - b.disp);
    level = next.filter((n) => parted(n.st) > 0).slice(0, BEAM);
    console.log('depth', depth, 'candidates', next.length, 'kept', level.length, 'best displaced', level[0]?.disp, 'found', found.length, 'sec', Math.round((Date.now() - t0) / 1000));
    if (found.length) break;
  }
  for (const f of found.slice(0, 10)) console.log('FOUND len', f.labels.length, 'parted', parted(f.st), f.labels.join(' '));
  if (!found.length) console.log('none found; best remaining:', level.slice(0, 3).map((n) => n.disp + ' ' + n.labels.join(' ')).join(' | '));
});
