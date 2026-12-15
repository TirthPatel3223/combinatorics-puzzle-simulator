import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { type SliceSpec } from '../../src/mixup/geometry';
import { mulberry32 } from '../../src/puzzle/moves';

/** Experiment: extend the slice set and count how often groups separate. */
function variant(name: string, build: (base: readonly SliceSpec[], d: number, D: number) => SliceSpec[]) {
  const spec = getMixupSpec('son-mum-v2');
  const d = spec.tCut;
  const D = spec.tOut!;
  const base = MixupState.solved(spec).slices;
  const slices = build(base, d, D);
  const rng = mulberry32(5);
  let sonSplit = 0;
  let wingSplit = 0;
  const used = new Map<string, number>();
  for (let w = 0; w < 400; w++) {
    const s = new MixupState(spec, undefined, slices);
    for (let k = 0; k < 40; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (s.tryTurn(pick.id, step)) used.set(pick.id, (used.get(pick.id) ?? 0) + 1);
    }
    for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) {
      const set = new Set(
        s.pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.label.startsWith(`Center-${f}`) || p.label.startsWith(`SonEdge-${f}`) || p.label.startsWith(`SonCorner-${f}`)).map(({ i }) => s.getOrientationIndex(i)),
      );
      if (set.size > 1) sonSplit++;
    }
    const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
    s.pieces.forEach((p, i) => {
      if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) wingSplit++;
    });
  }
  console.log(name, 'son-block splits', sonSplit, 'wing!=bar', wingSplit, 'moves used', [...used.entries()].sort().map(([k, v]) => `${k}:${v}`).join(' '));
}

it('which extension separates the groups?', () => {
  variant('outer 45deg', (base) => base.map((s) => (s.stepOrder === 4 ? { ...s, stepTicks15: 3, stepOrder: 8 } : s)));
  variant('outer 45deg + inner slabs', (base, d) => [
    ...base.map((s) => (s.stepOrder === 4 ? { ...s, stepTicks15: 3, stepOrder: 8 } : s)),
    ...base.filter((s) => s.stepOrder === 4).map((s) => ({ ...s, id: (s.id + 'i') as never, lo: s.lo > 0 ? d : -1.5, hi: s.lo > 0 ? 1.5 : -d, cutCoords: [s.lo > 0 ? d : -d], stepTicks15: 3 as const, stepOrder: 8 as const })),
  ]);
  variant('inner slabs 45deg only', (base, d) => [
    ...base,
    ...base.filter((s) => s.stepOrder === 4).map((s) => ({ ...s, id: (s.id + 'i') as never, lo: s.lo > 0 ? d : -1.5, hi: s.lo > 0 ? 1.5 : -d, cutCoords: [s.lo > 0 ? d : -d], stepTicks15: 3 as const, stepOrder: 8 as const })),
  ]);
});
