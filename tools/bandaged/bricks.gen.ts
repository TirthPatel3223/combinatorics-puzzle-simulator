/** Which hidden faces of the Bricks Cube agree with the photo and with the one free turn, and still leave a puzzle? */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUBE_VIEWS, cubeGrips, even, gridPieces } from '../../src/bandaged/grids';
import { Model } from '../../src/bandaged/model';
import { CALVIN, bandagedLook } from '../../src/bandaged/specs/common';
import { State } from '../../src/bandaged/state';
import { shapeOf } from './shape';
it('x', () => {
  const s = even(4);
  const out: string[] = [];
  const grid = (r: string[]) => r.join(' ');
  // Back, seen from behind: top half, then where the bars that block the outer left and right cuts lie.
  const tops = [['d..a', 'd..a'], ['dtua', 'dtua'], ['dtta', 'd..a'], ['d..a', 'dtta'], ['dtta', 'dtta']];
  const lows: [string[], string][] = [[['ppqq', '....'], '....'], [['....', 'ppqq'], '....'], [['ppqq', 'ppqq'], '....'], [['....', '....'], 'qqpp'], [['.p.q', '....'], '']].slice(0, 4) as [string[], string][];
  const mixed: [string[], string][] = [[['pp..', '..qq'], '....'], [['..qq', 'pp..'], '....'], [['pp..', '....'], 'qq..'], [['pp..', 'pp..'], 'qq..']];
  const Ds = [['o..r', 'o..r', 'o..r'], ['offr', 'offr', 'o..r'], ['o..r', 'offr', 'offr'], ['offr', 'offr', 'offr'], ['offr', 'o..r', 'o..r'], ['o..r', 'offr', 'o..r'], ['ofgr', 'ofgr', 'ofgr']];
  for (const t of tops) for (const [low, back] of [...lows, ...mixed]) for (const d of Ds) {
    const pieces = gridPieces({ at: [s, s, s], tiles: { U: 'a..d aeed aeed .ee.', F: '.ii. .... o..r o..r', R: '.vvv .vvv xxx. xxx.', L: 'aaa. aaa. .ooo .ooo', B: grid([...t, ...low]), D: grid([...d, back]) } });
    const model = new Model({ id: 'evgeniy-bricks-4x4', name: '', kind: '', meta: '', about: '', example: '', colors: CALVIN, look: bandagedLook(4), pieces, grips: cubeGrips(4), views: CUBE_VIEWS, scramble: { moves: 1 } });
    const home = State.solved(model);
    const free = [...home.free()].map((g) => model.spec.grips[g].name).join('');
    if (free !== 'UwDw') continue;
    const shape = shapeOf(model);
    const seen = new Set([shape(home).key]);
    const list = [home];
    for (let i = 0; i < list.length && list.length < 3000; i++) for (const g of list[i].free()) for (const k of list[i].stops(g)) {
      const n = list[i].clone();
      n.apply({ grip: g, steps: k }, false);
      const key = shape(n).key;
      if (!seen.has(key)) { seen.add(key); list.push(n); }
    }
    out.push(`${String(list.length).padStart(5)} shapes ${pieces.filter((p) => !p.hidden).length} pieces  B ${grid([...t, ...low])}  D ${grid([...d, back])}`);
  }
  writeFileSync('fit-out/bandaged/bricks.txt', out.sort().reverse().join('\n'));
});
