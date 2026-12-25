/** Breadth-first count of the states a few discs reach, and what a random walk does. DISCS=.. npx vitest run --disable-console-intercept -c tools/cloveroctahedron/vitest.config.ts walk */
import { it } from 'vitest';
import { AXIS_NAMES } from '../../src/cloveroctahedron/geometry';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { seededRng } from '../../src/cloveroctahedron/rng';
import { CloverOctModel, CloverOctState } from '../../src/cloveroctahedron/state';
import { formatMove, nameTurn } from '../../src/cloveroctahedron/notation';
import { length, sub } from '../../src/puzzle/vec';

const deg = (r: number) => ((r * 180) / Math.PI).toFixed(1);

it('from solved: chains of two and three turns', () => {
  const model = new CloverOctModel();
  const s0 = CloverOctState.solved(model);
  const uf = AXIS_NAMES.indexOf('UF');
  const base = new Map(AXIS_NAMES.map((_, k) => [k, s0.stops(k).length]));
  const go = (s: CloverOctState, axis: number, depth: number, text: string) => {
    for (const x of s.stops(axis)) {
      const t = s.clone();
      const name = `${text} ${AXIS_NAMES[axis]}@${deg(x.angle)}`;
      t.apply(x.turn);
      const free = t.freeAxes();
      const blocked = AXIS_NAMES.filter((_, k) => !free.includes(k));
      console.log(`${name}: blocked ${blocked.join(' ')}`);
      if (depth > 1) for (const k of free) if (k !== axis && blocked.length && t.stops(k).map((y) => y.angle.toFixed(3)).join() !== s0.stops(k).map((y) => y.angle.toFixed(3)).join()) go(t, k, depth - 1, name);
    }
  };
  void base;
  go(s0, uf, 2, '');
});

it('random walks: turns by angle, and pieces that left their equator', () => {
  const model = new CloverOctModel();
  for (let seed = 1; seed <= 4; seed++) {
    const rng = seededRng(seed);
    const s = CloverOctState.solved(model);
    const angles = new Map<string, number>();
    const free: number[] = [];
    for (let i = 0; i < 400; i++) {
      const f = s.freeAxes();
      free.push(f.length);
      const k = f[Math.floor(rng() * f.length)];
      const st = s.stops(k, 1);
      if (!st.length) continue;
      const x = st[Math.floor(rng() * st.length)];
      angles.set(deg(x.angle), (angles.get(deg(x.angle)) ?? 0) + 1);
      s.apply(x.turn);
    }
    const kinds = SHAPES.map((sh, k) => {
      const own = PIECES.flatMap((p, i) => (p.shape === k ? [i] : []));
      const homeVertex = (v: readonly number[]) => v.map(Math.abs).indexOf(Math.max(...v.map(Math.abs)));
      return `${sh.name} moved ${own.filter((i) => length(sub(s.center(i), PIECES[i].center)) > 1e-3).length}/${own.length} other axis ${own.filter((i) => homeVertex(s.center(i)) !== homeVertex(PIECES[i].center)).length}`;
    });
    console.log(`seed ${seed} mean free ${(free.reduce((a, b) => a + b) / free.length).toFixed(1)} min ${Math.min(...free)} orientations ${model.table.size}`, [...angles].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([a, n]) => `${a}:${n}`).join(' '), '|', kinds.join(', '));
  }
  void formatMove; void nameTurn;
}, 100000);
