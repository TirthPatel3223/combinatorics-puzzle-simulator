import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';

type Mv = [SliceId, number];
const parse = (s: string): Mv[] => s.trim().split(/\s+/).map((t) => [t.replace(/-?\d+$/, '') as SliceId, Number(t.match(/-?\d+$/)![0])]);
const show = (m: Mv[]) => m.map(([a, b]) => a + b).join(' ');
const aligned = (m: readonly number[]) => m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6);

/** From the split state (video macro + extra turn), beam-search a way back to cube shape that keeps a wing apart. */
it('route back to cube shape with a wing split', () => {
  const spec = getMixupSpec('son-mum-v2');
  const start = process.env.START ?? 'E1 R1 U-1 R-1 E-1 F1 E1 R1';
  const s0 = MixupState.solved(spec);
  for (const [a, b] of parse(start)) if (!s0.tryTurn(a, b)) throw new Error('start blocked');
  const misaligned = (s: MixupState) => s.pieces.reduce((n, _, i) => n + (aligned(s.getPieceMatrix(i)) ? 0 : 1), 0);
  const key = (s: MixupState) => s.pieces.map((_, i) => s.getOrientationIndex(i)).join(',');
  type Node = { s: MixupState; path: Mv[]; h: number };
  let beam: Node[] = [{ s: s0, path: [], h: misaligned(s0) }];
  const seen = new Set<string>([key(s0)]);
  const found: string[] = [];
  for (let depth = 1; depth <= 10 && found.length < 6; depth++) {
    const next: Node[] = [];
    for (const n of beam) {
      for (const sl of n.s.slices) {
        const steps = sl.stepOrder === 4 ? [1, -1, 2] : [1, -1, 2, -2, 3, -3, 4];
        for (const st of steps) {
          const last = n.path[n.path.length - 1];
          if (last && last[0] === sl.id) continue;
          const t = n.s.clone();
          if (!t.tryTurn(sl.id, st)) continue;
          const k = key(t);
          if (seen.has(k)) continue;
          seen.add(k);
          const h = misaligned(t);
          const path: Mv[] = [...n.path, [sl.id, st]];
          if (h === 0) {
            const w = sonMumMixing(t).wingsApart;
            if (w > 0) found.push(`${start} | ${show(path)}  wingsApart=${w}`);
            continue;
          }
          next.push({ s: t, path, h });
        }
      }
    }
    next.sort((a, b) => a.h - b.h);
    beam = next.slice(0, Number(process.env.BEAM ?? 300));
    console.log(`depth ${depth}: beam ${beam.length}, best h ${beam[0]?.h}, found ${found.length}`);
  }
  const b = beam[0];
  if (b) { console.log('best path', show(b.path)); b.s.pieces.forEach((p, i) => { if (!aligned(b.s.getPieceMatrix(i))) console.log('  misaligned', p.label, b.s.worldCentroid(i).map((x) => x.toFixed(2)).join(',')); }); }
  console.log(found.join('\n') || 'none');
});
