import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

/** Do the cells of a son block, or a wing and its bar, ever get different orientations? */
it('separation events in random walks', () => {
  const spec = getMixupSpec('son-mum-v2');
  const rng = mulberry32(11);
  let sonSplit = 0;
  let wingSplit = 0;
  let walks = 0;
  const idx = (s: MixupState, pred: (l: string) => boolean) => s.pieces.map((p, i) => ({ p, i })).filter(({ p }) => pred(p.label));
  for (let w = 0; w < 1500; w++) {
    const s = MixupState.solved(spec);
    for (let k = 0; k < 40; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      s.tryTurn(pick.id, step);
    }
    walks++;
    for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) {
      const set = new Set(idx(s, (l) => (l.startsWith(`Center-${f}`) || l.startsWith(`SonEdge-${f}`) || l.startsWith(`SonCorner-${f}`))).map(({ i }) => s.getOrientationIndex(i)));
      if (set.size > 1) sonSplit++;
    }
    // wing vs its bar: wings are named Wing-<fa><fb><side>-<face>; bar Edge-<fa><fb>
    const bars = new Map(s.pieces.map((p, i) => [p.label, s.getOrientationIndex(i)]));
    for (const p of s.pieces) {
      if (p.kind !== 'sm-wing') continue;
      const key = 'Edge-' + p.label.split('-')[1].slice(0, 2);
      const i = s.pieces.indexOf(p);
      if (bars.get(key) !== s.getOrientationIndex(i)) wingSplit++;
    }
  }
  console.log('walks', walks, 'son-block splits', sonSplit, 'wing!=bar', wingSplit);
});
