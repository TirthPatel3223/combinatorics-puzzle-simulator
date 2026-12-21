import { expect, it } from 'vitest';
import { PIECES } from '../../../../src/ajmorphix/pieces';
import { AjMorphixState } from '../../../../src/ajmorphix/state';
import { adapter } from './aj-clover-mastermorphix-plus';

const ACCESS = adapter as unknown as { solved(): AjMorphixState };

/** Scratch check 1: no position (rounded sticker frame) is ever occupied by stickers of two different piece shapes. */
it('frames identify the piece shape', () => {
  const owner = new Map<string, number>();
  let bad = 0;
  const note = (state: AjMorphixState) => {
    for (const s of adapter.stickers(state)) {
      const piece = Number(s.key.split(':')[0]);
      const shape = PIECES[piece].shape;
      const k = [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])].map((x) => Math.round(x * 1e4) || 0).join(',');
      const o = owner.get(k);
      if (o === undefined) owner.set(k, shape);
      else if (o !== shape) bad++;
    }
  };
  let seed = 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let w = 0; w < 30; w++) {
    let st = ACCESS.solved();
    for (let i = 0; i < 300; i++) {
      const toks = [...adapter.tokens].sort(() => rnd() - 0.5);
      for (const t of toks) { const nx = adapter.apply(st, t); if (nx) { st = nx; note(st); break; } }
    }
  }
  console.log('frames', owner.size, 'cross-shape clashes', bad);
  expect(bad).toBe(0);
});

/** Scratch check 2: every stop the engine lists (any cut, any state of random engine walks) is a token angle. */
it('stop angles are all tokens', () => {
  const seen = new Map<string, number>();
  let seed = 5;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let w = 0; w < 60; w++) {
    let st = AjMorphixState.solved();
    for (let i = 0; i < 200; i++) {
      const cuts = st.freeCuts();
      if (!cuts.length) break;
      for (const c of cuts) for (const s of st.stops(c, 1)) {
        let a = s.turn.angle % (2 * Math.PI);
        if (a > Math.PI + 1e-9) a -= 2 * Math.PI;
        const k = (a * 180 / Math.PI).toFixed(2);
        seen.set(k, (seen.get(k) ?? 0) + 1);
      }
      const c = cuts[Math.floor(rnd() * cuts.length)];
      const stops = st.stops(c, 1);
      const p = stops[Math.floor(rnd() * stops.length)];
      st = st.clone();
      st.apply(p.turn);
    }
  }
  console.log([...seen.entries()].sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${v}`).join(' '));
});
