/**
 * Algorithms that mix pieces and end in shape, by meeting in the middle: two sequences of jumbling turns that reach the
 * same outline with different pieces.  P=<id> AXES=UF,FU,UR DEPTH=6 npx vitest run --config ... tools/icosa/search.gen.ts
 * MOST=1 lists those first that part the most pairs a move.
 */
import { it } from 'vitest';
import { env } from 'node:process';
import { Model } from '../../src/icosa/model';
import { specOf } from '../../src/icosa/specs';
import { State, type Turn, gripAxis, gripLayer, invertTurn } from '../../src/icosa/state';
import { formatMove, nameTurn } from '../../src/icosa/notation';
import { length, mat3Vec, sub } from '../../src/puzzle/vec';
import { pairsOf } from '../../src/icosa/scramble';
import { GROUP } from '../../src/icosa/frame';

it('search', { timeout: 600000 }, () => {
  const m = new Model(specOf(env.P ?? 'verypuzzle-clover-icosahedron-d1'));
  const max = Number(env.DEPTH ?? 6);
  // Neighbours of two kinds that belong to one piece of the puzzle without the extra cut: PAIR=1-3 shows the finds that part them.
  const near = env.PAIR ? pairsOf(m).find((q) => q.name === env.PAIR)!.list : [];
  const limit = Number(env.MAX ?? 150000);
  const budget = Number(env.SECS ?? 45) * 1000;
  for (const set of (env.AXES ?? 'UF,FU,UR').split('/')) {
    const allowed = new Set(set.split(',').map((n) => { const i = m.axes.findIndex((x) => x.name === n); if (i < 0) throw new Error(n); return i; }));
    // Rotations that carry a shape onto itself.
    const stab = m.shapes.map((s) => GROUP.filter((g) => length(sub(mat3Vec(g, s.center), s.center)) < 1e-6).map((g) => m.table.intern(g)));
    const canon = new Map<number, number>();
    const outline = (shape: number, id: number) => {
      const k = id * m.shapes.length + shape;
      let v = canon.get(k);
      if (v === undefined) canon.set(k, (v = Math.min(...stab[shape].map((h) => m.table.mul(id, h)))));
      return v;
    };
    const rand = new Map<number, number>();
    const r = (k: number) => { let v = rand.get(k); if (v === undefined) rand.set(k, (v = Math.floor(Math.random() * 2 ** 45))); return v; };
    const world = (s: State, i: number) => (s as unknown as { worldIds: Int32Array }).worldIds[i];
    const keys = (s: State): [number, string] => {
      let a = 0; let h1 = 0; let h2 = 0;
      m.pieces.forEach((p, i) => { a = (a + r(outline(p.shape, world(s, i)) * m.shapes.length + p.shape)) % 2 ** 50; h1 = (Math.imul(h1, 31) + s.deltaId(i)) | 0; h2 = (Math.imul(h2, 1000003) ^ s.deltaId(i)) | 0; });
      return [a, `${h1},${h2}`];
    };
    interface Node { s: State; path: Turn[]; full: string }
    const start: Node = { s: State.solved(m), path: [], full: keys(State.solved(m))[1] };
    const byOutline = new Map<number, Node[]>([[keys(start.s)[0], [start]]]);
    const seen = new Set([start.full]);
    const found = new Map<string, { len: number; text: string; moved: string; n: number }>();
    let level = [start]; const t0 = performance.now(); let total = 1;
    for (let d = 1; d <= max && total < limit && performance.now() - t0 < budget; d++) {
      const next: Node[] = [];
      for (const n of level) {
        if (total > limit || performance.now() - t0 > budget) break;
        const lastAxis = n.path.length ? n.path[n.path.length - 1].axis : -1;
        for (const g of n.s.free()) {
          const axis = gripAxis(g);
          if (!allowed.has(axis) || axis === lastAxis) continue;
          for (const { turn } of n.s.stops(axis, 1, gripLayer(g))) {
            const s = n.s.clone(); s.apply(turn, false);
            const [o, full] = keys(s);
            if (seen.has(full)) continue;
            seen.add(full); total++;
            const node = { s, path: [...n.path, turn], full };
            next.push(node);
            const mates = byOutline.get(o);
            if (!mates) byOutline.set(o, [node]);
            else {
              for (const b of mates) {
                const seq = [...node.path, ...[...b.path].reverse().map((t) => invertTurn(m, t))];
                const st = State.solved(m); const names: string[] = [];
                let ok = true;
                for (const t of seq) { names.push(formatMove(m, nameTurn(st, t))); if (!st.apply(t)) { ok = false; break; } }
                if (!ok || !st.inShape()) continue;
                const moved = m.shapes.map((_, k) => m.pieces.filter((p, i) => p.shape === k && length(sub(st.center(i), p.center)) > 1e-3).length);
                const spun = m.pieces.filter((_, i) => st.deltaId(i) !== 0 && length(sub(st.center(i), m.pieces[i].center)) < 1e-3).length;
                const parted = near.filter(([a, b]) => st.deltaId(a) !== st.deltaId(b)).length;
                if (env.PAIR && !parted) continue;
                const id = `${moved.join(' ')} ~${spun} parts ${parted}`;
                const old = found.get(id);
                if (old) { old.n++; if (old.len <= seq.length) continue; }
                found.set(id, { len: seq.length, text: names.join(' '), moved: id, n: (old?.n ?? 0) + 1 });
              }
              if (mates.length < 6) mates.push(node);
            }
          }
        }
      }
      console.log(set, 'depth', d, 'states', total, 'outlines', byOutline.size, 'kinds', found.size, `${((performance.now() - t0) / 1000).toFixed(1)}s`);
      level = next;
    }
    const parted = (f: { moved: string }) => Number(f.moved.split('parts ')[1]);
    [...found.values()].sort((a, b) => (env.MOST ? parted(b) / b.len - parted(a) / a.len : 0) || a.len - b.len).slice(0, 14).forEach((f) => console.log(`  ${f.len}: ${f.text}   moved ${f.moved} (${f.n})`));
  }
});
