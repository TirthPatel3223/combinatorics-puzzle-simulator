import { expect, it } from 'vitest';
import { ROUNDS } from '../../src/rounds/ids';
import { specOf } from '../../src/rounds/specs';
import { roundViews } from '../../src/rounds/views';

it('a flat puzzle is seen from the front only; the three that turn out of the plane keep three views', () => {
  const deep = ['verypuzzle-seven-star-ufo', 'verypuzzle-snow-mystery', 'verypuzzle-super-star'];
  for (const { id } of ROUNDS) expect(Object.keys(roundViews(specOf(id))), id).toEqual(deep.includes(id) ? ['corner', 'face', 'edge'] : ['front']);
});
