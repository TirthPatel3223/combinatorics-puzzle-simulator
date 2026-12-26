/** Which commutators do what the owners say. npx vitest run -c tools/sunfamily/cullinan/vitest.config.ts facts */
import { it } from 'vitest';
import { loadSpec } from '../../../src/sunfamily/specs';
import { shapeKind } from '../../../src/sunfamily/pieces';
import { SunState, createModel } from '../../../src/sunfamily/state';

it('triple commutators of two neighbouring faces', async () => {
  const m = createModel(await loadSpec('cullinan'));
  console.log(m.pieceCount, m.stickerCount, m.geometry.faces.map((f) => `${f.name}:${f.neighbours.map((n) => `${m.geometry.faces[n.face].name}@${n.slot}(${n.fudge.toFixed(1)})`).join(' ')}`).join('\n'));
  const g = m.geometry;
  for (const [a, b] of [['F', 'R'], ['F', 'U'], ['F', 'DF']]) {
    const [f, h] = [g.faceIndex(a), g.faceIndex(b)];
    for (const i of [1, 2, 3, 4]) for (const j of [-4, -3, -2, -1, 1, 2, 3, 4]) {
      const s = SunState.solved(m);
      let ok = 0;
      for (let r = 0; r < 3; r++) for (const [face, k] of [[f, i], [h, j], [f, -i], [h, -j]]) if (s.apply({ face, k })) ok++;
      if (ok < 12) { console.log(a, i, b, j, 'blocked after', ok); continue; }
      const c: Record<string, number> = {};
      m.pieces.forEach((p, id) => { if (s.place(id) !== m.home[id]) c[shapeKind(p.shape)] = (c[shapeKind(p.shape)] ?? 0) + 1; });
      console.log(a, i, b, j, JSON.stringify(c), 'shape', s.inShape(), 'wrong', s.wrongStickers());
    }
  }
});
