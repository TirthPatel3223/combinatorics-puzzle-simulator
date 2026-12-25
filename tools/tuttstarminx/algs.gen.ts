/**
 * What the plain third turns can reach, and which short jumbling sequences bring the solid back with an
 * effect they cannot have.  npx vitest run --config tools/tuttstarminx/vitest.config.ts algs
 */
import { test } from 'vitest';
import { GROUP, TURNS } from '../../src/tuttstarminx/geometry';
import { PIECES, PIECE_KINDS, COLOURED } from '../../src/tuttstarminx/pieces';
import { StarminxState, type Turn } from '../../src/tuttstarminx/state';

const T = (2 * Math.PI) / 3;
const J = (44.4775122 * Math.PI) / 180;

/** Effect of an in-shape state: per kind the slots permuted (cycle type) and pieces twisted in place. */
export function effect(s: StarminxState): string {
  const parts: string[] = [];
  for (const kind of PIECE_KINDS.slice(0, 4)) {
    const ids = COLOURED.filter((i) => PIECES[i].kind === kind);
    const slotOf = new Map(ids.map((i) => [PIECES[i].caps.join(), i]));
    const at = new Map<number, number>();
    let twisted = 0;
    for (const i of ids) {
      const c = s.turnCaps(i);
      const slot = slotOf.get(c.join())!;
      at.set(i, slot);
      if (slot === i && s.place[i] !== StarminxState.solved().place[i]) twisted++;
    }
    const seen = new Set<number>();
    const cyc: number[] = [];
    for (const i of ids) {
      let n = 0;
      for (let x = i; !seen.has(x); x = at.get(x)!) (seen.add(x), n++);
      if (n > 1) cyc.push(n);
    }
    if (cyc.length || twisted) parts.push(`${kind}: ${cyc.sort((a, b) => b - a).join('+') || '-'}${twisted ? ` twist ${twisted}` : ''}${cyc.filter((c) => c % 2 === 0).length % 2 ? ' ODD' : ''}`);
  }
  return parts.join(' | ');
}

test.skipIf(!process.argv.join().includes("algs"))('orbits', () => {
  // Places a piece reaches by third turns: each turn acts on the place by the group.
  for (const kind of PIECE_KINDS.slice(0, 4)) {
    const i0 = PIECES.findIndex((p) => p.kind === kind);
    const s0 = StarminxState.solved();
    const seen = new Set([s0.place[i0]]);
    const queue = [s0];
    while (queue.length) {
      const s = queue.pop()!;
      for (let h = 0; h < 20; h++) {
        const n = s.clone();
        n.apply({ part: h, angle: T });
        if (!seen.has(n.place[i0])) (seen.add(n.place[i0]), queue.push(n));
      }
    }
    console.log(kind, 'places reached', seen.size, 'of', GROUP.length);
  }
});

test.skipIf(!process.argv.join().includes("algs"))('conjugates', () => {
  const start = StarminxState.solved();
  const found = new Map<string, string>();
  const show = (w: Turn[]) => w.map((t) => TURNS[t.part] + ((t.angle < 0 ? '+' : '-') + (Math.abs(t.angle) * 180 / Math.PI).toFixed(1)).replace('+120.0', '').replace('-120.0', "'")).join(' ');
  const note = (w: Turn[], s: StarminxState) => {
    if (!s.isInShape() || s.isHome()) return;
    const e = effect(s);
    if (!found.has(e)) found.set(e, show(w));
  };
  const setups: Turn[] = [J, T - J].flatMap((a) => [{ part: 0, angle: a }, { part: 0, angle: -a }]);
  const inv = (t: Turn): Turn => ({ part: t.part, angle: -t.angle });
  for (const a of setups) {
    const s1 = start.clone();
    s1.apply(a);
    const rec = (s: StarminxState, w: Turn[], depth: number) => {
      if (s.canTurn(0)) {
        const e = s.clone();
        e.apply(inv(a));
        note([...w, inv(a)], e);
      }
      if (!depth) return;
      for (const p of s.freeParts()) {
        if (p === w[w.length - 1].part) continue;
        for (const dir of [1, -1] as const)
          for (const t of s.stops(p, dir)) {
            if (Math.abs(t.angle) > Math.PI) continue;
            const n = s.clone();
            n.apply(t);
            rec(n, [...w, t], depth - 1);
          }
      }
    };
    rec(s1, [a], 2);
  }
  console.log(found.size);
  for (const [e, w] of [...found].sort((x, y) => x[1].length - y[1].length || x[0].length - y[0].length).slice(0, 60)) console.log(w.padEnd(40), e);
}, 600000);
