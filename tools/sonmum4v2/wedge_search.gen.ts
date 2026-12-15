import { appendFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { isCubeShaped } from '../../src/mixup/sonmum4Scramble';
import { mulberry32 } from '../../src/puzzle/moves';

/**
 * Random search for cube-shaped sequences from solved that leave at least one wedge off its wing:
 *   conjugates  S X S'  (S 1-4 random turns, X 1-3 random turns) and  S X S' Y  with Y 1-2 closing turns.
 * Hits are appended to dev-assets/son-mum-4x4-v2/wedge_hits.txt as "<wedges split> | <moves>".
 */
const ids: SliceId[] = ['U', 'D', 'L', 'R', 'F', 'B', 'Uw', 'Dw', 'Lw', 'Rw', 'Fw', 'Bw', 'M', 'E', 'S', 'Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb'];
const OUT = process.env.OUT ?? 'C:/Users/tirth/OneDrive/Desktop/Projects/Cube_Modeling/dev-assets/son-mum-4x4-v2/wedge_hits.txt';

it('searches wedge-splitting cube-shaped sequences', () => {
  const spec = getMixupSpec('4x4-son-mum-v2');
  const proto = MixupState.solved(spec);
  const idx = new Map<string, number>();
  proto.pieces.forEach((p, i) => idx.set(p.label, i));
  const pairs: [number, number][] = [];
  for (const p of proto.pieces) if (p.kind === 'wedge') pairs.push([idx.get(p.label)!, idx.get(p.label.replace('Wedge', 'Wing'))!]);
  const rng = mulberry32(Number(process.env.SEED ?? 11));
  const budgetMs = Number(process.env.BUDGET_MS ?? 240000);
  const t0 = Date.now();
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
  const step = (id: SliceId, s: MixupState) => {
    const order = s.sliceMap.get(id)!.stepOrder;
    return order === 4 ? pick([1, -1, 2]) : pick([1, -1, 2, -2, 3, -3, 4]);
  };
  const rand = (s: MixupState, n: number) => Array.from({ length: n }, () => { const id = pick(ids); return { id, st: step(id, s) }; });
  const inv = (seq: { id: SliceId; st: number }[]) => [...seq].reverse().map((m) => ({ id: m.id, st: -m.st }));
  let trials = 0, hits = 0, legal = 0, cubic = 0;
  writeFileSync(OUT, '');
  while (Date.now() - t0 < budgetMs) {
    const ref = proto;
    const S = rand(ref, 1 + Math.floor(rng() * 4));
    const X = rand(ref, 1 + Math.floor(rng() * 3));
    const Y = rng() < 0.5 ? rand(ref, 1 + Math.floor(rng() * 2)) : [];
    const seq = [...S, ...X, ...inv(S), ...Y];
    const s = MixupState.solved(spec);
    trials++;
    let ok = true;
    for (const m of seq) if (!s.tryTurn(m.id, m.st)) { ok = false; break; }
    if (!ok) continue;
    legal++;
    if (!isCubeShaped(s)) continue;
    cubic++;
    const split = pairs.filter(([a, b]) => s.getOrientationIndex(a) !== s.getOrientationIndex(b)).length;
    if (split > 0) {
      hits++;
      appendFileSync(OUT, `${split} | ${seq.map((m) => m.id + m.st).join(' ')}\n`);
    }
  }
  console.log(`trials ${trials} legal ${legal} cube-shaped ${cubic} hits ${hits}`);
});
