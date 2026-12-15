import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

function run(name: string, D: number, d: number, walks = 300, tol = 1e-4) {
  const spec = { ...getMixupSpec('son-mum-v2'), tCut: d, tOut: D, straddleTol: tol };
  const rng = mulberry32(5);
  let sonSplit = 0;
  let wingSplit = 0;
  const used = new Map<string, number>();
  for (let w = 0; w < walks; w++) {
    const s = MixupState.solved(spec);
    for (let k = 0; k < 40; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (s.tryTurn(pick.id, step)) used.set(pick.id, (used.get(pick.id) ?? 0) + 1);
    }
    for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) {
      const set = new Set(s.pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.label.startsWith(`Center-${f}`) || p.label.startsWith(`SonEdge-${f}`) || p.label.startsWith(`SonCorner-${f}`)).map(({ i }) => s.getOrientationIndex(i)));
      if (set.size > 1) sonSplit++;
    }
    const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
    s.pieces.forEach((p, i) => {
      if (p.kind === 'sm-wing' && bars.get('Edge-' + p.label.split('-')[1].slice(0, 2)) !== s.getOrientationIndex(i)) wingSplit++;
    });
  }
  const legal = (st: MixupState) => st.slices.filter((x) => st.checkTurn(x.id, 1).ok).map((x) => x.id).sort().join('');
  const t0 = MixupState.solved(spec); t0.turn('E', 1);
  console.log(name, `D=${D.toFixed(4)} d=${d.toFixed(4)}`, 'after E1:', legal(t0), '| son splits', sonSplit, 'wing!=bar', wingSplit, '| moves', [...used.entries()].sort().map(([k, v]) => k + ':' + v).join(' '));
}

it('constants vs separation', () => {
  for (const tol of [1e-4, 0.03, 0.05, 0.08]) {
    run(`tol ${tol}`, 5 / 9, 5 / 18, 200, tol);
  }
});
