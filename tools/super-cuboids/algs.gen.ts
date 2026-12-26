/**
 * Looks for short algorithms that keep a cuboid in shape and move only a few pieces, one kind of piece at a time.
 *   IDS=3x3x6-super SECONDS=15 npx vitest run -c tools/super-cuboids/vitest.config.ts algs --maxWorkers=1 --disable-console-intercept
 * ANYSHAPE=1 only asks that every layer can turn again. The ones chosen are in src/cuboids/algorithms.ts.
 */
import { it } from 'vitest';
import { CUBOID_CATALOG } from '../../src/cuboids/catalog';
import { boxKey, buildCuboidModel } from '../../src/cuboids/model';
import { formatSequence, invertMove } from '../../src/cuboids/notation';
import { type CuboidMove, CuboidState } from '../../src/cuboids/state';
import { discFace } from '../../src/cuboids/circles';
import { mulberry32 } from '../../src/puzzle/moves';

const ids = (process.env.IDS ?? '').split(',').filter(Boolean);
const seconds = Number(process.env.SECONDS ?? 15);

it('algs', () => {
  for (const spec of CUBOID_CATALOG.filter((c) => ids.includes(c.id))) {
    const model = buildCuboidModel(spec);
    const home = CuboidState.solved(model);
    const rng = mulberry32(12);
    const slices = home.catalog.primary;
    const first = slices.filter((s) => home.checkMove(s.token, s.quarterAllowed ? 1 : 2).ok);
    const open = (s: CuboidState) => (process.env.ANYSHAPE ? true : s.isCuboidShape()) && first.every((x) => s.checkMove(x.token, x.quarterAllowed ? 1 : 2).ok);
    const place = (s: CuboidState, i: number) => `${boxKey(s.boxes[i])}/${model.pieces[i].circle ? discFace(s, i) : ''}`;
    const turn = (last?: string): CuboidMove => {
      for (;;) {
        const s = slices[Math.floor(rng() * slices.length)];
        if (s.token !== last) return { token: s.token, amount: s.quarterAllowed ? ([1, -1, 2] as const)[Math.floor(rng() * 3)] : 2 };
      }
    };
    // Kinds of piece: which homes a piece ever reaches.
    const parent = model.pieces.map((_, i) => i);
    const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    const at = new Map(model.pieces.map((_, i) => [place(home, i), i]));
    for (let w = 0; w < 6; w++) {
      const s = home.clone();
      for (let k = 0; k < 400; k++) {
        const m = turn();
        if (!s.checkMove(m.token, m.amount).ok) continue;
        s.apply(m, false);
        model.pieces.forEach((_, i) => { const j = at.get(place(s, i)); if (j !== undefined) parent[root(i)] = root(j); });
      }
    }
    const kinds = new Map<number, number[]>();
    model.pieces.forEach((_, i) => kinds.set(root(i), [...(kinds.get(root(i)) ?? []), i]));
    const names = new Map([...kinds].map(([r, list], n) => [r, `${String.fromCharCode(65 + n)}${list.length}`]));
    console.log(`\n${spec.id}: ${[...kinds].map(([r, l]) => `${names.get(r)}=${model.pieces[l[0]].id}@${boxKey(model.pieces[l[0]].homeBox)}${model.pieces[l[0]].circle?.disc ? '/disc' : ''}`).join('  ')}`);

    const inv = (q: readonly CuboidMove[]) => q.slice().reverse().map(invertMove);
    const seq = (n: number) => { const q: CuboidMove[] = []; for (let k = 0; k < n; k++) q.push(turn(q[k - 1]?.token)); return q; };
    const n13 = () => 1 + Math.floor(rng() * 3);
    const found = new Map<string, { text: string; n: number; moved: number }[]>();
    const t0 = performance.now();
    let tried = 0;
    while (performance.now() - t0 < seconds * 1000) {
      tried++;
      const r = rng();
      let q: CuboidMove[];
      if (r < 0.25) { const p = seq(n13()); q = [...p, ...seq(1), ...inv(p)]; }
      else if (r < 0.6) { const a = seq(n13()); const b = seq(rng() < 0.7 ? 1 : 2); q = [...a, ...b, ...inv(a), ...inv(b)]; }
      else if (r < 0.8) { const a = seq(1); const c = [...a, ...seq(1), ...inv(a)]; const b = seq(1); q = [...c, ...b, ...inv(c), ...inv(b)]; }
      else if (r < 0.9) { const a = seq(1); const b = seq(1); q = [...a, ...b, ...a, ...inv(b), ...a]; }
      else q = seq(3 + Math.floor(rng() * 5));
      if (q.some((m, i) => i && m.token === q[i - 1].token)) continue;
      const s = home.clone();
      let ok = true;
      for (const m of q) { const c = s.checkMove(m.token, m.amount); if (!c.ok) { ok = false; break; } s.apply(m, false); }
      if (!ok || !open(s)) continue;
      const by = new Map<string, number>();
      let moved = 0;
      model.pieces.forEach((_, i) => { if (s.ori[i] !== 0 || place(s, i) !== place(home, i)) { moved++; const k = names.get(root(i))!; by.set(k, (by.get(k) ?? 0) + 1); } });
      if (!moved || moved > model.pieces.length * 0.5) continue;
      const key = [...by].sort().map(([k, v]) => `${k}:${v}`).join(' ');
      const list = found.get(key) ?? [];
      list.push({ text: formatSequence(q), n: q.length, moved });
      list.sort((a, b) => a.n - b.n);
      found.set(key, list.slice(0, 2));
    }
    const rows = [...found].sort((a, b) => a[1][0].moved - b[1][0].moved || a[1][0].n - b[1][0].n);
    console.log(`  tried ${tried}, ${rows.length} effects`);
    // The smallest effects on every kind of piece.
    const shown = new Set<string>();
    for (const k of names.values()) for (const [key, l] of rows.filter(([x]) => new RegExp(`(^| )${k}:`).test(x)).slice(0, 4)) if (!shown.has(key)) { shown.add(key); console.log(`  ${key.padEnd(34)} ${l.map((x) => x.text).join('   |   ')}`); }
  }
}, 600_000);
