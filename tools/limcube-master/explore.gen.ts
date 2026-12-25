import { it } from 'vitest';
import { MIXUP_CATALOG } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

/** Piece counts, volumes and what a plain random walk does. */
it('explores', () => {
  for (const spec of MIXUP_CATALOG.filter((s) => s.family === 'limcube-master')) {
    const s = MixupState.solved(spec);
    const n: Record<string, number> = {};
    let v = 0;
    for (const p of s.pieces) { n[p.kind] = (n[p.kind] ?? 0) + 1; v += p.poly.volume; }
    const st = s.pieces.reduce((k, p) => k + p.stickers.length, 0);
    console.log(spec.id, s.pieces.length, spec.expectedPieces, st, spec.expectedStickers, JSON.stringify(n), 'vol', v.toFixed(4), 'legal', s.legalSlices().length + '/' + s.slices.length, s.legalSlices().map((x) => x.id).join(' '));
    const rng = mulberry32(7);
    const t0 = performance.now();
    const free: number[] = [];
    for (let i = 0; i < 400; i++) {
      const l = s.legalSlices();
      if (i % 20 === 0) free.push(l.length);
      const sl = l[Math.floor(rng() * l.length)];
      s.tryTurn(sl.id, 1 + Math.floor(rng() * (sl.stepOrder - 1)));
    }
    console.log('  free along a walk', free.join(' '), 'orients', s.orients.size, (performance.now() - t0).toFixed(0) + 'ms');
  }
});
