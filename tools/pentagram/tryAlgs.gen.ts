import { it } from 'vitest';
import { ALGORITHMS } from '../../src/pentagram/algorithms';
import { parseSequence, resolveMove } from '../../src/pentagram/notation';
import { PIECES, SHAPES } from '../../src/pentagram/pieces';
import { PentagramModel, PentagramState } from '../../src/pentagram/state';
import { length, sub } from '../../src/puzzle/vec';
it('tries', () => {
  const model = new PentagramModel();
  for (const a of ALGORITHMS) {
    const s = PentagramState.solved(model); let ok = true;
    for (const m of parseSequence(a.text)) { const t = resolveMove(s, m); if (!t) { ok = false; break; } s.apply(t); }
    console.log(a.name, ok, s.isDodecahedron(), SHAPES.slice(0, 4).map((x, k) => `${x.name} ${PIECES.filter((p, i) => p.shape === k && length(sub(s.center(i), p.center)) > 1e-3).length}`).join(' '));
  }
});
