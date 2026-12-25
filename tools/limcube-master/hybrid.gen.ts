/** What can and cannot part on the Son-Mum Hybrid, and how well its scramble mixes. */
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { homeNeighbours, mixing } from '../../src/mixup/mixing';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

it('looks at the hybrid', () => {
  const spec = getMixupSpec('son-mum-hybrid');
  const solved = MixupState.solved(spec);
  console.log(solved.pieces.length, solved.pieces.reduce((n, p) => n + p.stickers.length, 0), solved.legalSlices().map((s) => s.id).join(' '));
  const nb = homeNeighbours(solved.pieces);
  const parted = new Set<number>();
  let least = 99;
  const across = (s: MixupState, a: number) => s.pieces.filter((_, i) => { const v = s.worldVertices(i).map((x) => x[a]); return Math.min(...v) < -1e-5 && Math.max(...v) > 1e-5; }).length;
  for (let seed = 1; seed <= 40; seed++) {
    const s = solved.clone(), rng = mulberry32(seed * 31337);
    for (let i = 0; i < 400; i++) {
      const sl = s.slices[Math.floor(rng() * s.slices.length)];
      if (!s.tryTurn(sl.id, 1 + Math.floor(rng() * (sl.stepOrder - 1)))) continue;
      nb.forEach((n, k) => { if (s.getOrientationIndex(n.a) !== s.getOrientationIndex(n.b)) parted.add(k); });
      if (i % 20 === 0) for (const a of [0, 1, 2]) least = Math.min(least, across(s, a));
    }
  }
  const never = nb.filter((_, k) => !parted.has(k));
  console.log('neighbours', nb.length, 'never parted', never.length, 'all across the middle', never.every((n) => n.across === 'middle'), 'middle pairs', nb.filter((n) => n.across === 'middle').length, 'fewest pieces across a middle plane', least);
  for (const [name, run] of [['random 60', null], ['scramble', scrambleMixup]] as const) {
    const rows = Array.from({ length: 24 }, (_, k) => {
      const s = solved.clone(); let n = 60; const t0 = performance.now();
      if (run) n = run(s, undefined, (k + 1) * 7368787).length;
      else { const rng = mulberry32(k + 1); for (let i = 0; i < 60;) { const l = s.legalSlices(); const sl = l[Math.floor(rng() * l.length)]; if (s.tryTurn(sl.id, 1 + Math.floor(rng() * (sl.stepOrder - 1)))) i++; } }
      const can = nb.filter((_, j) => parted.has(j)); const m = mixing(s);
      return [n, can.filter((q) => s.getOrientationIndex(q.a) === s.getOrientationIndex(q.b)).length / can.length, m.chunk, m.calmestFace, (performance.now() - t0) / 1000, s.legalSlices().length];
    });
    console.log(name, ['turns', 'joined', 'chunk', 'calmest', 'seconds', 'free'].map((q, i) => { const v = rows.map((r) => r[i]).sort((a, b) => a - b); return `${q} ${v[0].toFixed(3)}..${v[12].toFixed(3)}..${v[23].toFixed(3)}`; }).join(' | '));
  }
});
