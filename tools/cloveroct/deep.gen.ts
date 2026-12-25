/**
 * Deep search for algorithms with a few discs, aimed at chosen kinds of pieces.
 *
 * Like search.gen.ts it meets in the middle: two routes from solved to the same shape with pieces in different
 * places make one algorithm. It is far faster (tables of poses, no state objects), and it only
 * reports pairs in which a piece of the wanted KINDS is somewhere else.
 *
 *   DISCS=RU,RF,RD,RB KINDS=petal,kite,sliver BUDGET=50 npx vitest run --disable-console-intercept -c tools/cloveroct/vitest.config.ts deep
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { rotation } from '../../src/curvy/orient';
import { AXES, AXIS_NAMES, NEIGHBOURS, OCTA_ROTATIONS } from '../../src/cloveroct/geometry';
import { formatMove, nameTurn } from '../../src/cloveroct/notation';
import { PIECES, SHAPES } from '../../src/cloveroct/pieces';
import { CloverOctModel, CloverOctState, type Turn, invertTurn } from '../../src/cloveroct/state';
import { length, mat3Mul, mat3Vec, sub } from '../../src/puzzle/vec';

const DISCS = (process.env.DISCS ?? 'RU,RF,RD,RB').split(',').map((n) => AXIS_NAMES.indexOf(n));
const KINDS = (process.env.KINDS ?? 'petal,kite,sliver').split(',');
/** FAR=1: only what goes to another vertex counts; for lens bars, another equator. */
const FAR = !!process.env.FAR;
/** SPLIT=leaf,lens,kite: only what parts pieces that are side by side when solved counts, and KINDS is not used. */
const SPLIT = process.env.SPLIT?.split(',');
const SPLITS: Record<string, readonly [string, string]> = { leaf: ['leaf bar', 'leaf tip'], lens: ['lens bar', 'lens tip'], kite: ['kite', 'sliver'], petal: ['petal', 'sliver'], saddle: ['saddle', 'leaf bar'] };
/**
 * START=FL:0:1,LD:1:0 looks for loops from the shape those turns lead to (disc, times 132.7 deg, times 180 deg) and
 * reports them with the turns before and their undoing after.
 */
const START = (process.env.START ?? '').split(',').filter(Boolean).map((x) => x.split(':')).map(([d, m, h]) => ({ axis: AXIS_NAMES.indexOf(d), m: Number(m), h: Number(h) }));
const DEPTH = Number(process.env.DEPTH ?? 9);
const BUDGET = Number(process.env.BUDGET ?? 50) * 1000;
/** Most states kept; beyond that new ones are only looked up. */
const KEEP = Number(process.env.KEEP ?? 1_500_000);
/** Pairs worked out in full, which is the slow part. */
const HITS = Number(process.env.HITS ?? 15000);
const TAG = process.env.TAG ?? DISCS.map((d) => AXIS_NAMES[d]).join('');

it('searches deep', () => {
  const t0 = performance.now();
  const model = new CloverOctModel();
  const table = model.table;
  const start = CloverOctState.solved(model);
  // 132.7 deg exactly; every stop met is a sum of these and half turns.
  const T = start.stops(0, 1).find((x) => Math.abs((x.angle * 180) / Math.PI - 132.734) < 0.01)!.angle;
  const TAU = 2 * Math.PI;
  const angles: number[] = [];
  for (let m = -3; m <= 3; m++) for (const h of [0, Math.PI]) if (m || h) angles.push((((m * T + h) % TAU) + TAU) % TAU);
  const NA = angles.length;
  const setup = START.map(({ axis, m, h }): Turn => {
    const a = m * T + h * Math.PI;
    const turn = { axis, angle: Math.atan2(Math.sin(a), Math.cos(a)), rotId: table.intern(rotation(AXES[axis], Math.cos(a), Math.sin(a))) };
    if (!start.apply(turn)) throw new Error(`${AXIS_NAMES[axis]} is blocked in START`);
    return turn;
  });
  const oriOf = (i: number) => table.intern(start.matrix(i));
  const rot = DISCS.map((d) => angles.map((a) => table.intern(rotation(AXES[d], Math.cos(a), Math.sin(a)))));
  const ND = DISCS.length;

  const involved = [...new Set(DISCS.flatMap((d) => start.members(d)))].sort((a, b) => a - b);
  const P = involved.length;
  const wanted = involved.map((i) => KINDS.includes(SHAPES[PIECES[i].shape].name));
  const sym = SHAPES.map((x) => OCTA_ROTATIONS.filter((g) => length(sub(mat3Vec(g, x.seed), x.seed)) < 1e-6));

  // Poses: a shape at an orientation.
  const poseOf = new Map<number, number>();
  const pShape: number[] = [];
  const pOri: number[] = [];
  const pIn: number[] = [];
  const pOut: number[] = [];
  const pSig: number[] = [];
  const canonSig = new Map<number, number>();
  /** Number of the pose's class: poses that look the same. */
  const canonOf: number[] = [];
  const classes = new Map<number, number>();
  const rnd = () => Math.floor(Math.random() * 2 ** 44);
  const pose = (shape: number, ori: number) => {
    const key = ori * 16 + shape;
    let p = poseOf.get(key);
    if (p === undefined) {
      p = pShape.length;
      poseOf.set(key, p);
      const r = model.relation(shape, ori);
      let inside = 0;
      let straddle = 0;
      DISCS.forEach((d, k) => {
        if (r.inside & (1 << d)) inside |= 1 << k;
        if (r.straddle & (1 << d)) straddle |= 1 << k;
      });
      pShape.push(shape);
      pOri.push(ori);
      pIn.push(inside);
      pOut.push(straddle);
      const c = Math.min(...sym[shape].map((g) => table.intern(mat3Mul(table.get(ori), g)))) * 16 + shape;
      let s = canonSig.get(c);
      if (s === undefined) canonSig.set(c, (s = rnd()));
      pSig.push(s);
      if (!classes.has(c)) classes.set(c, classes.size);
      canonOf.push(classes.get(c)!);
    }
    return p;
  };
  const trans: Int32Array[] = Array.from({ length: ND * NA }, () => new Int32Array(4096).fill(-1));
  const move = (t: number, p: number) => {
    let a = trans[t];
    if (p >= a.length) {
      const b = new Int32Array(Math.max(2 * a.length, p + 1)).fill(-1);
      b.set(a);
      trans[t] = a = b;
    }
    let q = a[p];
    if (q < 0) a[p] = q = pose(pShape[p], table.mul(rot[(t / NA) | 0][t % NA], pOri[p]));
    return q;
  };
  // Labels of the wanted pieces, and of all pieces, per pose.
  const region = (v: readonly number[], kind: string) => {
    const abs = v.map(Math.abs);
    if (kind.startsWith('lens')) return `e${abs.indexOf(Math.min(...abs))}`;
    const k = abs.indexOf(Math.max(...abs));
    return `${k}${v[k] > 0}`;
  };
  const regionOf = (i: number) => region(PIECES[i].center, SHAPES[PIECES[i].shape].name);
  const far = new Map<string, Map<number, number>>();
  const own = involved.map((i) => {
    if (!FAR) return new Map<number, number>();
    let m = far.get(regionOf(i));
    if (!m) far.set(regionOf(i), (m = new Map()));
    return m;
  });
  const labelOf = (i: number, p: number) => {
    let v = own[i].get(p);
    if (v === undefined) own[i].set(p, (v = rnd()));
    return v;
  };
  // Solved neighbours, as positions in `involved`. Their label says which poses sit together, whoever is in them.
  const pairs = (SPLIT ?? []).flatMap((name) => {
    const [a, b] = SPLITS[name];
    const cos = involved.flatMap((i, x) => (SHAPES[PIECES[i].shape].name !== a ? [] : involved.flatMap((j, y) => {
      if (SHAPES[PIECES[j].shape].name !== b) return [];
      const [u, v] = [PIECES[i].center, PIECES[j].center];
      return [{ name, x, y, c: (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / length(u) / length(v) }];
    })));
    const most = Math.max(...cos.map((q) => q.c));
    return cos.filter((q) => q.c > most - 1e-6);
  });
  const pairSig = new Map<number, number>();
  const pairLabel = (p: number, q: number) => {
    const key = canonOf[p] * 4194304 + canonOf[q];
    let v = pairSig.get(key);
    if (v === undefined) pairSig.set(key, (v = rnd()));
    return v;
  };
  const near = DISCS.map((d) => DISCS.reduce((m, e, k) => (NEIGHBOURS[d].includes(e) ? m | (1 << k) : m), 0));

  const CAP = 1 << 23;
  const hKey = new Float64Array(CAP);
  const hNode = new Int32Array(CAP).fill(-1);
  const slot = (k: number) => {
    let h = (k % CAP) ^ (Math.floor(k / CAP) % CAP);
    while (hNode[h] >= 0 && hKey[h] !== k) h = (h + 1) & (CAP - 1);
    return h;
  };
  const MAX = KEEP + 200000;
  const parent = new Int32Array(MAX);
  const via = new Int16Array(MAX);
  const want = new Float64Array(MAX);
  const labels = new Set<number>();
  let nodes = 1;
  via[0] = -1;
  const w0 = involved.map((i) => pose(PIECES[i].shape, oriOf(i)));
  let sig0 = 0;
  let lab0 = 0;
  w0.forEach((p, i) => {
    sig0 += pSig[p];
    if (wanted[i] && !SPLIT) lab0 += labelOf(i, p);
  });
  for (const q of pairs) lab0 += pairLabel(w0[q.x], w0[q.y]);
  hNode[slot(sig0)] = 0;
  hKey[slot(sig0)] = sig0;
  want[0] = lab0;

  const routeOf = (n: number): number[] => (n > 0 ? [...routeOf(parent[n]), via[n]] : []);
  const toTurn = (t: number): Turn => {
    const a = angles[t % NA];
    return { axis: DISCS[(t / NA) | 0], angle: a > Math.PI ? a - TAU : a, rotId: rot[(t / NA) | 0][t % NA] };
  };
  const found = new Map<string, { n: number; text: string }>();
  const report = (out: number[], back: number[]) => {
    const undo = (l: Turn[]) => [...l].reverse().map((x) => invertTurn(model, x));
    const seq: Turn[] = [];
    for (const t of [...setup, ...out.map(toTurn), ...undo(back.map(toTurn)), ...undo(setup)]) {
      const u = seq[seq.length - 1];
      if (u?.axis !== t.axis) seq.push(t);
      else {
        // Two turns of one disc in a row are one, or none.
        const a = u.angle + t.angle;
        seq.pop();
        if (Math.abs(Math.sin(a / 2)) > 1e-4) seq.push({ axis: t.axis, angle: Math.atan2(Math.sin(a), Math.cos(a)), rotId: table.mul(t.rotId, u.rotId) });
      }
    }
    const st = CloverOctState.solved(model);
    const names: string[] = [];
    for (const x of seq) {
      if (!st.canTurn(x.axis)) return;
      names.push(formatMove(nameTurn(st, x)));
      st.apply(x);
    }
    if (!st.isOctahedron()) return;
    const count: Record<string, number> = {};
    involved.forEach((i) => {
      const { name } = SHAPES[PIECES[i].shape];
      if (length(sub(st.center(i), PIECES[i].center)) > 1e-3) count[name] = (count[name] ?? 0) + 1;
      if (FAR && KINDS.includes(name) && region(st.center(i), name) !== regionOf(i)) count[`far ${name}`] = (count[`far ${name}`] ?? 0) + 1;
    });
    if (SPLIT) {
      const apart: Record<string, number> = {};
      for (const q of pairs) {
        const [a, b] = [st.deltaMatrix(involved[q.x]), st.deltaMatrix(involved[q.y])];
        if (a.some((v, k) => Math.abs(v - b[k]) > 1e-6)) apart[q.name] = (apart[q.name] ?? 0) + 1;
      }
      if (!Object.keys(apart).length) return;
      for (const [k, n] of Object.entries(apart)) count[`split ${k}`] = n;
    } else {
      if (FAR && !KINDS.some((k) => count[`far ${k}`])) return;
      if (!KINDS.some((k) => count[k])) return;
    }
    const desc = Object.entries(count).map(([a, b]) => `${a} ${b}`).join(', ');
    const old = found.get(desc);
    if (!old || old.n > seq.length) found.set(desc, { n: seq.length, text: names.join(' ') });
  };

  let front = Int32Array.from(w0);
  let ids = Int32Array.of(0);
  let sigs = Float64Array.of(sig0);
  let labs = Float64Array.of(lab0);
  const nw = new Int32Array(P);
  const members = new Int32Array(P);
  const now = new Int32Array(P);
  let hits = 0;
  let over = false;
  for (let d = 1; d <= DEPTH && !over; d++) {
    const n = ids.length;
    let room = Math.min(MAX - nodes, Math.max(1024, n * 40));
    let nf = new Int32Array(Math.min(room, KEEP) * P);
    const nid: number[] = [];
    const nsig: number[] = [];
    const nlab: number[] = [];
    room = nf.length / P;
    let looked = 0;
    for (let f = 0; f < n && !over; f++) {
      if ((f & 255) === 0 && performance.now() - t0 > BUDGET) { over = true; console.log(`out of time at depth ${d}: ${f} of ${n}`); }
      const base = f * P;
      let blocked = 0;
      for (let i = 0; i < P; i++) now[i] = front[base + i];
      for (let i = 0; i < P; i++) blocked |= pOut[front[base + i]];
      const v = via[ids[f]];
      const last = v < 0 ? -1 : (v / NA) | 0;
      for (let k = 0; k < ND; k++) {
        if (k === last || blocked & (1 << k)) continue;
        // Discs that do not overlap commute: keep one order.
        if (last > k && !(near[k] & (1 << last))) continue;
        let m = 0;
        for (let i = 0; i < P; i++) if (pIn[front[base + i]] & (1 << k)) members[m++] = i;
        for (let a = 0; a < NA; a++) {
          const t = k * NA + a;
          let clear = near[k];
          let sig = sigs[f];
          let lab = labs[f];
          for (let j = 0; j < m; j++) {
            const i = members[j];
            const p = front[base + i];
            const q = move(t, p);
            clear &= ~pOut[q];
            if (!clear) break;
            nw[j] = q;
            sig += pSig[q] - pSig[p];
            if (wanted[i] && !SPLIT) lab += labelOf(i, q) - labelOf(i, p);
          }
          if (!clear) continue;
          if (SPLIT) {
            for (let j = 0; j < m; j++) now[members[j]] = nw[j];
            lab = 0;
            for (const q of pairs) lab += pairLabel(now[q.x], now[q.y]);
            for (let j = 0; j < m; j++) now[members[j]] = front[base + members[j]];
          }
          looked++;
          const h = slot(sig);
          const known = hNode[h];
          if (known >= 0) {
            if (want[known] !== lab && hits < HITS) {
              const r = [...routeOf(ids[f]), t];
              hits++;
              report(r, routeOf(known));
            } else continue;
          }
          if (nodes >= KEEP || nid.length >= room) continue;
          const L = sig * 1.000000059604644775390625 + lab * 3.7;
          if (labels.has(L)) continue;
          labels.add(L);
          const id = nodes++;
          parent[id] = ids[f];
          via[id] = t;
          want[id] = lab;
          if (known < 0) { hNode[h] = id; hKey[h] = sig; }
          const at = nid.length * P;
          for (let i = 0; i < P; i++) nf[at + i] = front[base + i];
          for (let j = 0; j < m; j++) nf[at + members[j]] = nw[j];
          nid.push(id);
          nsig.push(sig);
          nlab.push(lab);
        }
      }
    }
    console.log(`${TAG} depth ${d}: ${looked} routes, ${nid.length} new, ${hits} hits, ${found.size} kinds, poses ${pShape.length}, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    front = nf.slice(0, nid.length * P);
    nf = new Int32Array(0);
    ids = Int32Array.from(nid);
    sigs = Float64Array.from(nsig);
    labs = Float64Array.from(nlab);
    if (!nid.length) break;
  }
  /** Pieces moved, or pairs split, per turn. */
  const worth = (k: string, n: number) => k.split(', ').filter((y) => !SPLIT || y.startsWith('split')).reduce((x, y) => x + Number(y.split(' ').pop()), 0) / n;
  const lines = [...found].sort((a, b) => worth(b[0], b[1].n) - worth(a[0], a[1].n)).map(([k, v]) => `${worth(k, v.n).toFixed(2)} a turn, ${v.n} turns  [${k}]  ${v.text}`);
  mkdirSync('fit-out/cloveroct', { recursive: true });
  writeFileSync(`fit-out/cloveroct/deep-${TAG}.txt`, lines.join('\n'));
  console.log(lines.slice(0, 25).join('\n'));
}, 1200000);
