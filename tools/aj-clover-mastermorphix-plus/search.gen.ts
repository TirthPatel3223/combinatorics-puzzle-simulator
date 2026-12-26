/**
 * Searches for algorithms: turn sequences that leave the tetrahedron and come back with pieces moved.
 *
 * Meets in the middle. Two different routes from solved to the same shape, with the pieces in different
 * places, make one algorithm: out by the first, back by the second. Routes are listed up to the 12
 * rotations of the tetrahedron, so DEPTH=5 finds everything of up to 10 turns.
 *
 *   DEPTH=5 npx vitest run --config tools/aj-clover-mastermorphix-plus/vitest.config.ts search
 */
import { it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { AXES, AXIS_NAMES, CUT_SPHERES, FACE_NORMAL, TETRA_ROTATIONS } from '../../src/ajmorphix/geometry';
import { FRAME, PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { formatMove, nameTurn } from '../../src/ajmorphix/notation';
import { AjMorphixModel, AjMorphixState, type Turn, invertTurn } from '../../src/ajmorphix/state';
import { dot, length, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';

const DEPTH = Number(process.env.DEPTH ?? 4);
/** Only these discs turn, e.g. DISCS=GB,GY,GR,BG: fewer discs, longer algorithms. */
const DISCS = process.env.DISCS?.split(',').map((n) => AXIS_NAMES.indexOf(n));
const TAG = process.env.TAG ?? '';
/** The last level can be split over processes: SHARD=0/4 to 3/4. Up to 2 DEPTH - 1 turns nothing is missed. */
const [SHARD, SHARDS] = (process.env.SHARD ?? '0/1').split('/').map(Number);
/** Stop early after this many seconds. */
const BUDGET = Number(process.env.BUDGET ?? 85) * 1000;

it('searches', () => {
  const t0 = performance.now();
  const model = new AjMorphixModel();
  const table = model.table;
  const symmetries = SHAPES.map((s) =>
    TETRA_ROTATIONS.filter(
      (g) =>
        s.inside.every((k) => s.inside.some((j) => length(sub(mat3Vec(g, CUT_SPHERES[k].axis), CUT_SPHERES[j].axis)) < 1e-6)) &&
        s.faces.every((f) => s.faces.some((h) => dot(mat3Vec(g, FACE_NORMAL[f]), FACE_NORMAL[h]) > 0.999)),
    ),
  );
  const canon = (shape: number, id: number) => Math.min(...symmetries[shape].map((g) => table.intern(mat3Mul(table.get(id), g))));
  const hash = (a: number, b: number) => {
    let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12;
    h = Math.imul(h, 0x297a2d39);
    return (h ^ (h >>> 15)) >>> 0;
  };
  // For a piece shape at an orientation: its share of the shape hash, for each rotation of the whole puzzle.
  const G = TETRA_ROTATIONS.length;
  const gIds = TETRA_ROTATIONS.map((g) => table.intern(g));
  const parts = new Map<number, Float64Array>();
  const partOf = (shape: number, id: number) => {
    const key = id * 8 + shape;
    let p = parts.get(key);
    if (!p) {
      p = new Float64Array(2 * G);
      gIds.forEach((g, k) => {
        const c = canon(shape, table.mul(g, id));
        p![2 * k] = hash(shape, c);
        p![2 * k + 1] = hash(c, shape + 50) & 0x1fffff;
      });
      parts.set(key, p);
    }
    return p;
  };
  const ids = (s: AjMorphixState) => (s as unknown as { worldIds: Int32Array }).worldIds;
  const acc = new Float64Array(2 * G);
  const signatures = (w: Int32Array): Float64Array => {
    acc.fill(0);
    for (let i = 0; i < w.length; i++) {
      if (i === FRAME) continue;
      const p = partOf(PIECES[i].shape, w[i]);
      for (let k = 0; k < 2 * G; k++) acc[k] += p[k];
    }
    const out = new Float64Array(G);
    for (let k = 0; k < G; k++) out[k] = (acc[2 * k] % 0x100000000) * 0x200000 + (acc[2 * k + 1] % 0x200000);
    return out;
  };
  const memo = new Map<string, Turn[]>();
  const turnsOf = (s: AjMorphixState, axis: number) => {
    const w = ids(s);
    const key = `${axis}:${s.members(axis).map((i) => `${PIECES[i].shape}.${w[i]}`).sort().join()}`;
    let t = memo.get(key);
    if (!t) memo.set(key, (t = s.stops(axis, 1).map((x) => x.turn)));
    return t;
  };
  const label = (w: Int32Array) => {
    let x = 0;
    let y = 0;
    for (let i = 0; i < w.length; i++) {
      x = (x + hash(i, w[i])) >>> 0;
      y = (y + hash(w[i], i + 100)) & 0x1fffff;
    }
    return x * 0x200000 + y;
  };

  interface Node { readonly s: AjMorphixState; readonly from: Node | null; readonly turn: Turn | null }
  const route = (n: Node): Turn[] => (n.from ? [...route(n.from), n.turn!] : []);
  const start: Node = { s: AjMorphixState.solved(model), from: null, turn: null };
  const seen = new Map<number, Node>();
  const labels = new Set<number>([label(ids(start.s))]);
  seen.set(signatures(ids(start.s))[0], start);
  const rotated = (n: Node, k: number): Turn[] =>
    route(n).map((t) => {
      const g = TETRA_ROTATIONS[k];
      const a = mat3Vec(g, AXES[t.axis]);
      const inv = table.intern([g[0], g[3], g[6], g[1], g[4], g[7], g[2], g[5], g[8]]);
      return { axis: AXES.findIndex((x) => dot(x, a) > 0.999), angle: t.angle, rotId: table.mul(gIds[k], table.mul(t.rotId, inv)) };
    });
  const kindOf = (i: number) => SHAPES[PIECES[i].shape].name;
  const pairs = (a: string, b: string, near: number) =>
    PIECES.flatMap((p, i) => (kindOf(i) === a ? PIECES.flatMap((q, j) => (kindOf(j) === b && dot(p.center, q.center) / length(p.center) / length(q.center) > near ? [[i, j] as const] : [])) : []));
  const nearest = (a: string, b: string) => {
    const best = Math.max(...PIECES.flatMap((p, i) => (kindOf(i) === a ? PIECES.flatMap((q, j) => (kindOf(j) === b ? [dot(p.center, q.center) / length(p.center) / length(q.center)] : [])) : [])));
    return pairs(a, b, best - 1e-6);
  };
  const bonds = [['half-middle', nearest('half', 'middle')], ['petal-strip', nearest('petal', 'strip')], ['strip-centre', nearest('strip', 'centre')]] as const;
  console.log(bonds.map(([n, l]) => `${n} ${l.length}`).join(', '));
  /** Is b still where a would carry it (allowing for the centre's own symmetry)? */
  const together = (st: AjMorphixState, a: number, b: number) => length(sub(mat3Vec(st.deltaMatrix(a), PIECES[b].center), st.center(b))) < 1e-3;
  const found = new Map<string, { text: string; n: number }>();
  let level: Node[] = [start];
  outer: for (let d = 1; d <= DEPTH; d++) {
    const next: Node[] = [];
    let hits = 0;
    let clean = 0;
    for (const [at, n] of level.entries()) {
      if (d === DEPTH && at % SHARDS !== SHARD) continue;
      if (performance.now() - t0 > BUDGET) { console.log('out of time'); break outer; }
      for (const axis of DISCS ? DISCS.filter((k) => n.s.canTurn(k)) : d === 1 ? [0] : n.s.freeAxes()) {
        if (n.turn?.axis === axis) continue;
        for (const t of turnsOf(n.s, axis)) {
          const s = n.s.clone();
          s.apply(t, false);
          const w = ids(s);
          const L = label(w);
          if (labels.has(L)) continue;
          labels.add(L);
          const node: Node = { s, from: n, turn: t };
          if (s.blockedMask() === 0) clean++;
          const sg = signatures(w);
          let known = false;
          for (let k = 0; k < G; k++) {
            const m = seen.get(sg[k]);
            if (!m) continue;
            known = true;
            // Turned by k this node has m's shape: out by it, back by m.
            const seq = [...rotated(node, k), ...route(m).reverse().map((x) => invertTurn(model, x))];
            const st = AjMorphixState.solved(model);
            const names: string[] = [];
            if (!seq.every((x) => {
              if (!st.canTurn(x.axis)) return false;
              names.push(formatMove(nameTurn(st, x)));
              return st.apply(x);
            })) continue;
            if (!st.isTetraShape()) continue;
            const count: Record<string, number> = {};
            PIECES.forEach((p, i) => {
              if (length(sub(mat3Vec(st.matrix(i), [0.1, 0.2, 0.3]), mat3Vec(p.orientation, [0.1, 0.2, 0.3]))) > 1e-3) count[SHAPES[p.shape].name] = (count[SHAPES[p.shape].name] ?? 0) + 1;
            });
            if (!Object.keys(count).length) continue;
            // Pairs of solved neighbours that no longer sit together.
            const apart = bonds.map(([, list]) => list.filter(([a, b]) => !together(st, a, b)).length);
            const desc = `${Object.entries(count).map(([a, b]) => `${a} ${b}`).join(', ')} | apart: ${bonds.map(([name], i) => `${name} ${apart[i]}`).join(', ')}`;
            hits++;
            const old = found.get(desc);
            if (!old || seq.length < old.n) found.set(desc, { text: names.join(' '), n: seq.length });
          }
          if (!known) seen.set(sg[0], node);
          next.push(node);
        }
      }
    }
    console.log(`depth ${d}: ${next.length} new, no disc blocked ${clean}, algorithms ${hits}, ${((performance.now() - t0) / 1000).toFixed(1)} s, orientations ${table.size}`);
    level = next;
  }
  const lines = [...found].sort((a, b) => a[1].n - b[1].n).map(([k, v]) => `${v.n} turns  [${k}]  ${v.text}`);
  mkdirSync('fit-out/aj-clover', { recursive: true });
  writeFileSync(`fit-out/aj-clover/algorithms${TAG}${SHARDS > 1 ? SHARD : ''}.txt`, lines.join('\n'));
  console.log(lines.slice(0, 40).join('\n'));
}, 115000);
