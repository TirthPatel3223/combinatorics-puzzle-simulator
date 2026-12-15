import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

function run(tol: number, walks = 300) {
  const spec = { ...getMixupSpec('son-mum-v2'), straddleTol: tol };
  const legal = (s: MixupState) => s.slices.filter((x) => s.checkTurn(x.id, 1).ok).map((x) => x.id).sort().join('');
  const s0 = MixupState.solved(spec);
  const t = s0.clone(); t.turn('E', 1);
  const rng = mulberry32(5);
  let sonSplit = 0, wingSplit = 0, barSplit = 0;
  const used = new Map<string, number>();
  for (let w = 0; w < walks; w++) {
    const s = MixupState.solved(spec);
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
  console.log(`tol ${tol}: solved ${legal(s0)} | after E1 ${legal(t)} | son splits ${sonSplit} wing!=bar ${wingSplit} | moves ${[...used.entries()].sort().map(([k, v]) => k + ':' + v).join(' ')}`);
}

it('tolerance sweep', () => {
  for (const tol of [1e-4, 0.03, 0.05, 0.06, 0.08, 0.1, 0.15]) run(tol);
});
