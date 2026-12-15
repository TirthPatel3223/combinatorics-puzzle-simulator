import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { type SliceSpec } from '../../src/mixup/geometry';
import { mulberry32 } from '../../src/puzzle/moves';

function withInner(base: readonly SliceSpec[], d: number): SliceSpec[] {
  return [
    ...base,
    ...base.filter((s) => s.stepOrder === 4).map((s) => ({
      ...s, id: (s.id + 'i') as never, lo: s.lo > 0 ? d : -1.5, hi: s.lo > 0 ? 1.5 : -d,
      cutCoords: [s.lo > 0 ? d : -d], stepTicks15: 3 as const, stepOrder: 8 as const,
    })),
  ];
}

function run(name: string, D: number, d: number, walks = 300) {
  const spec = { ...getMixupSpec('son-mum-v2'), tCut: d, tOut: D };
  const base = MixupState.solved(spec).slices;
  const slices = withInner(base, d);
  const legal = (s: MixupState) => s.slices.filter((x) => s.checkTurn(x.id, 1).ok).map((x) => x.id).sort().join(' ');
  const s0 = new MixupState(spec, undefined, slices);
  console.log(name, 'solved legal:', legal(s0));
  for (const m of ['E', 'M']) {
    const t = s0.clone(); t.turn(m as never, 1);
    console.log('  after', m + '1:', legal(t));
  }
  const rng = mulberry32(5);
  let sonSplit = 0, wingSplit = 0, barTilt = 0;
  const used = new Map<string, number>();
  for (let w = 0; w < walks; w++) {
    const s = new MixupState(spec, undefined, slices);
    for (let k = 0; k < 40; k++) {
      const lg = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = lg[Math.floor(rng() * lg.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (s.tryTurn(pick.id, step)) used.set(pick.id, (used.get(pick.id) ?? 0) + 1);
    }
    for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) {
      const set = new Set(s.pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.label.startsWith(`Center-${f}`) || p.label.startsWith(`SonEdge-${f}`) || p.label.startsWith(`SonCorner-${f}`)).map(({ i }) => s.getOrientationIndex(i)));
      if (set.size > 1) sonSplit++;
    }
    const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
    s.pieces.forEach((p, i) => { if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) wingSplit++; });
  }
  console.log('  son splits', sonSplit, 'wing!=bar', wingSplit, 'moves', [...used.entries()].sort().map(([k, v]) => `${k}:${v}`).join(' '));
}

it('identity constants + inner slabs', () => {
  const r2 = Math.SQRT2;
  run('fitted 5/9 5/18', 5 / 9, 5 / 18);
  run('identity D=.5617', 0.5617, (1 - 0.5617) / r2);
  run('identity D=.556', 0.5556, (1 - 0.5556) / r2);
  run('Plus', (1 + r2) / (1 + 2 * r2), 1 / (1 + 2 * r2));
});
