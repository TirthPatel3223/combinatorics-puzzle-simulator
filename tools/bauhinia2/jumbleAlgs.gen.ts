/**
 * Jumbling algorithms: sequences with jumbling stops that come back to the dodecahedron with pieces moved.
 * Two paths from solved that end in the same shape with different pieces in it give one: the first path,
 * then the second backwards.
 *   npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts jumbleAlgs
 */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { AXES, DODECA_ROTATIONS, NEIGHBOURS } from '../../src/bauhinia2/geometry';
import { formatMove, nameTurn } from '../../src/bauhinia2/notation';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState, type Turn, invertTurn } from '../../src/bauhinia2/state';
import { length, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';

const FAMILY = process.env.FAMILY === 'nested';
const LIMIT = Number(process.env.MS ?? 25000);
it('jumbling algorithms', () => {
  const t0 = performance.now();
  const model = new BauhiniaModel();
  const rng = seededRng(77);
  const zob = new Map<number, number>();
  const z = (k: number) => { let v = zob.get(k); if (v === undefined) zob.set(k, (v = Math.floor(rng() * 2 ** 45))); return v; };
  // The turns that leave each kind of piece looking the same: a corner twisted in its place is the same shape.
  const own = SHAPES.map((x) => DODECA_ROTATIONS.filter((g) => length(sub(mat3Vec(g, x.seed), x.seed)) < 1e-6));
  const places = new Map<number, number>();
  const place = (shape: number, id: number) => {
    const k = id * 8 + shape;
    let v = places.get(k);
    if (v === undefined) places.set(k, (v = Math.min(...own[shape].map((g) => model.table.intern(mat3Mul(model.table.get(id), g))))));
    return v;
  };
  // Which pieces sit where decides the arrangement; which kinds sit where decides the shape.
  const hash = (s: BauhiniaState) => {
    let shape = 0; let arr = 0;
    PIECES.forEach((p, i) => {
      const w = (s as unknown as { worldIds: Int32Array }).worldIds[i];
      const c = place(p.shape, w);
      shape += z(c * 8 + p.shape);
      arr += z(1e9 + (SHAPES[p.shape].name === 'centre' ? c : w) * 256 + i);
    });
    return { shape: shape % 2 ** 52, arr: arr % 2 ** 52 };
  };
  interface Node { s: BauhiniaState; path: Turn[] }
  const solved = BauhiniaState.solved(model);
  const byShape = new Map<number, Map<number, Turn[]>>();
  const add = (n: Node) => {
    const h = hash(n.s);
    let m = byShape.get(h.shape);
    if (!m) byShape.set(h.shape, (m = new Map()));
    if (m.has(h.arr)) return false;
    m.set(h.arr, n.path);
    return true;
  };
  const grow = (n: Node): Node[] => {
    const out: Node[] = [];
    const last = n.path[n.path.length - 1]?.axis ?? -1;
    for (const k of n.s.freeAxes()) {
      if (k === last || (last >= 0 && k < last && !NEIGHBOURS[k].includes(last))) continue;
      for (const { turn } of n.s.stops(k, 1)) {
        const s = n.s.clone(); s.apply(turn, false);
        const x = { s, path: [...n.path, turn] };
        if (add(x)) out.push(x);
      }
    }
    return out;
  };
  // All first turns, but second and later turns only from first turns of corner A and its neighbours: the rest is symmetry.
  add({ s: solved, path: [] });
  const near = new Set([0, ...NEIGHBOURS[0]]);
  let level = grow({ s: solved, path: [] }).filter((n) => near.has(n.path[0].axis));
  const sizes = [level.length];
  for (let d = 2; d <= 4 && !FAMILY && performance.now() - t0 < LIMIT; d++) {
    const next: Node[] = [];
    const order = level.map((x) => [rng(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    for (const n of order) { if (performance.now() - t0 > LIMIT) break; next.push(...grow(n)); }
    level = next; sizes.push(level.length);
  }
  console.log('states per depth', sizes, 'shapes', byShape.size, ((performance.now() - t0) / 1000).toFixed(0), 's');

  const parity = (perm: number[]) => { const seen = perm.map(() => false); let odd = 0; perm.forEach((_, i) => { let l = 0; for (let j = i; !seen[j]; j = perm[j]) { seen[j] = true; l++; } if (l && l % 2 === 0) odd ^= 1; }); return odd; };
  const found = new Map<string, { len: number; moved: number; text: string }>();
  let pairs = 0;
  const caps = AXES.map((_, k) => new Set(solved.members(k)));
  const third = (t: Turn) => Math.abs(Math.cos(t.angle) + 0.5) < 1e-6;
  const note = (seq: readonly Turn[]) => {
    const st = BauhiniaState.solved(model);
    const names: string[] = [];
    let ok = true; let jumbled = false;
    for (const t of seq) { if (!st.canTurn(t.axis)) { ok = false; break; } names.push(formatMove(nameTurn(st, t))); st.apply(t, false); jumbled ||= !st.isDodecahedron(); }
    if (!ok || !jumbled || !st.isDodecahedron()) return;
    // Only the real ones: out of shape all the way from the first turn to the last, no corner turned twice in a row.
    const probe = BauhiniaState.solved(model);
    if (seq.some((t, n) => { probe.apply(t, false); return n < seq.length - 1 && (probe.isDodecahedron() || seq[n + 1].axis === t.axis); })) return;
    const at = PIECES.map((p, a) => PIECES.findIndex((q) => q.shape === p.shape && length(sub(q.center, st.center(a))) < 1e-4));
    if (at.includes(-1)) { console.log('off the grid', names.join(' ')); return; }
    const moved = SHAPES.map((_, sh) => PIECES.reduce((n, p, a) => n + (p.shape === sh && (at[a] !== a || length(sub(mat3Vec(st.deltaMatrix(a), [0.3, 0.5, 0.7]), [0.3, 0.5, 0.7])) > 1e-6) ? 1 : 0), 0));
    const odd = SHAPES.map((_, sh) => { const ids = PIECES.flatMap((p, a) => (p.shape === sh ? [a] : [])); return parity(ids.map((a) => ids.indexOf(at[a]))); });
    const total = moved.reduce((a, b) => a + b, 0);
    if (!total) return;
    // How scattered the moved pieces are: the most of them under one corner (31 of 31 for a plain turn).
    const gone = PIECES.flatMap((_, a) => (at[a] !== a ? [a] : []));
    const spread = Math.max(...caps.map((c) => gone.filter((a) => c.has(a)).length));
    const key = `${Math.round((100 * spread) / gone.length)}% under one corner ${seq.length} long ${moved.join('/')} odd ${odd.join('')}`;
    const old = found.get(key);
    if (!old || seq.length < old.len) found.set(key, { len: seq.length, moved: total, text: names.join(' ') });
  };
  for (const m of byShape.values()) {
    if (m.size < 2 || FAMILY) continue;
    const list = [...m.values()].sort((a, b) => a.length - b.length).slice(0, 12);
    for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) {
      if (i === j || !list[i].length) continue;
      const seq = [...list[i], ...[...list[j]].reverse().map((t) => invertTurn(model, t))];
      if (seq.length > 1 && list[j].length && list[i][list[i].length - 1].axis === list[j][list[j].length - 1].axis && list[i].length === 1) continue;
      pairs++;
      note(seq);
    }
    if (performance.now() - t0 > LIMIT * 1.7) break;
  }
  // Longer ones: two or three jumbling turns, one or two turns there, and the setup undone.
  while (FAMILY && performance.now() - t0 < LIMIT * 1.7) {
    const st = BauhiniaState.solved(model); const set: Turn[] = []; const mid: Turn[] = [];
    const step = (into: Turn[], ok: (t: Turn) => boolean) => {
      const free = st.freeAxes().filter((k) => (into[into.length - 1] ?? set[set.length - 1])?.axis !== k);
      if (!free.length) return;
      const l = st.stops(free[Math.floor(rng() * free.length)], 1).filter((x) => ok(x.turn));
      if (l.length) { const { turn } = l[Math.floor(rng() * l.length)]; st.apply(turn, false); into.push(turn); }
    };
    const depth = 2 + Math.floor(rng() * 2);
    while (set.length < depth) { const n = set.length; step(set, (t) => set.length > 0 || !third(t)); if (set.length === n && rng() < 0.1) break; }
    step(mid, third);
    if (rng() < 0.5) step(mid, third);
    if (mid.length === 2) { step(mid, third); mid[2] && (st.apply(invertTurn(model, mid.pop()!), false)); }
    const seq = [...set, ...mid, ...(mid.length === 2 ? [invertTurn(model, mid[0]), invertTurn(model, mid[1])] : []), ...[...set].reverse().map((t) => invertTurn(model, t))];
    note(seq);
  }
  const rows = [...found].sort((a, b) => a[1].len - b[1].len || a[1].moved - b[1].moved);
  writeFileSync(`${process.env.CLAUDE_JOB_DIR ?? '.'}/tmp/algs${FAMILY ? '-nested' : ''}.txt`, rows.map(([k, v]) => `${v.len}\t${v.moved}\t${k}\t${v.text}`).join('\n'));
  console.log('pairs', pairs, 'kinds of result', rows.length, 'odd', rows.filter(([k]) => /odd .*1/.test(k)).length, `(moved ${SHAPES.map((s) => s.name).join('/')})`);
  console.log(rows.slice(0, 25).map(([k, v]) => `${v.len} ${v.moved} ${k}: ${v.text}`).join('\n'));
  console.log('ODD\n' + rows.filter(([k]) => /odd .*1/.test(k)).slice(0, 25).map(([k, v]) => `${v.len} ${v.moved} ${k}: ${v.text}`).join('\n'));
}, 200000);
