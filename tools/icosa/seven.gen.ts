/** Which faces of the Icosahedron 77 can turn when solved, and what is in the way of the others. */
import { it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { Model } from '../../src/icosa/model';
import { State } from '../../src/icosa/state';
import { specOf } from '../../src/icosa/specs';
it('seven', () => {
  const m = new Model(specOf('verypuzzle-icosahedron-77')); const s = State.solved(m); const { petals } = m.spec;
  const name = (a: readonly number[]) => m.axes.find((x) => dot(x.a, a as never) > 0.999)!.name;
  m.axes.forEach((x, i) => {
    const near = m.axes.filter((y) => dot(x.a, y.a) > 0.7 && y !== x);
    const [c] = x.cuts; const by: Record<string, number> = {}; const at: string[] = [];
    m.pieces.forEach((p, k) => { if (s.relation(k).across[c >> 5] & (1 << (c & 31))) { const n = m.shapes[p.shape].name + '#' + p.shape; by[n] = (by[n] ?? 0) + 1; at.push(near.map((y) => (dot(y.a, p.center) > 0.8 ? y.name : '')).join('')); } });
    console.log(x.name, m.spec.families[x.family].label, 'turns', s.canTurn(i), x.family ? '' : `lined up with ${name(petals!.lined(x.a))}`, 'beside', near.map((y) => y.name + (y.family ? '' : petals!.owner(x.a, y.a) ? ' (wins)' : ' (loses)')).join(' '), 'in the way', JSON.stringify(by), at.join(' '));
  });
});
it('kinds', () => {
  const m = new Model(specOf('verypuzzle-icosahedron-77'));
  m.shapes.forEach((h, i) => console.log(i, h.name, 'pieces', m.pieces.filter((p) => p.shape === i).length));
});
