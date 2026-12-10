/** How well does the current scramble mix? `npx vitest run -c tools/andromeda/vitest.config.ts scramble_stats` */
import { it } from 'vitest';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { generateScramble } from '../../src/andromeda/scramble';
import { AndromedaModel, AndromedaState } from '../../src/andromeda/state';
import { mulberry32 } from '../../src/puzzle/moves';

it('mixing report', { timeout: 600_000 }, () => {
  const model = new AndromedaModel();
  const solved = AndromedaState.solved(model);
  for (let seed = 1; seed <= 8; seed++) {
    const t0 = performance.now();
    const { turns, mixed } = generateScramble(model, mulberry32(seed));
    const ms = performance.now() - t0;
    const st = AndromedaState.solved(model);
    const touched = new Set<number>();
    const axes = new Set<number>();
    let free = 0;
    for (const t of turns) {
      free += st.freeAxes().length;
      axes.add(t.axis);
      for (const i of st.apply(t, false)) touched.add(i);
    }
    const moved: Record<string, number> = {};
    for (let i = 0; i < PIECES.length; i++) {
      if (st.pose[i] !== solved.pose[i]) {
        const k = SHAPES[PIECES[i].shape].kind;
        moved[k] = (moved[k] ?? 0) + 1;
      }
    }
    let away = 0;
    for (let i = 0; i < PIECES.length; i++) {
      if (SHAPES[PIECES[i].shape].kind !== 'petal') continue;
      const was = solved.matrix(i), now = st.matrix(i);
      const c = (m: typeof was) => [m[2], m[5], m[8]];
      if (c(was).some((v, k) => Math.abs(v - c(now)[k]) > 1e-6)) away++;
    }
    const total = Object.values(moved).reduce((a, b) => a + b, 0);
    console.log(
      `seed ${seed}: turns ${turns.length} (mix ${mixed}), cube ${st.isCubeShape()}, out of shape ${st.pose.filter((p) => p >= 24).length}, axes used ${axes.size}/24, mean free ${(free / turns.length).toFixed(1)}, touched ${touched.size}, displaced ${total}/116 ${JSON.stringify(moved)}, free at end ${st.freeAxes().length}, ${ms.toFixed(0)} ms, petals off their face ${away}`,
    );
  }
});
