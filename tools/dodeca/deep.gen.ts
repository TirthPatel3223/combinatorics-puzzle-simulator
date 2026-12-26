/**
 * npx vite-node tools/dodeca/deep.gen.ts <id> <grip,grip,...> [pair kinds or all] [seconds] [depth]
 * Deep search for algorithms (src/dodeca/algorithms.ts) with a few axes: from solved, every shape these axes can reach is
 * kept with the way there; two ways to one shape with different pieces side by side are an algorithm, one way undoing the
 * other. Works on tables of poses, after tools/cloveroct/deep.gen.ts, so it gets far deeper than algs.gen.ts.
 * Appends what it finds to fit-out/dodeca/algs/<id>.json; choose.gen.ts picks the list.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { type Vec3, axisAngleMat3, cross, dot, length, mat3Mul, mat3Vec, normalize, scale, sub } from '../../src/puzzle/vec';
import type { DodecaId } from '../../src/dodeca/ids';
import { neighbours } from '../../src/dodeca/mixing';
import { ACROSS, INSIDE, dodecaModel, sideOf } from '../../src/dodeca/model';
import { nameOf } from '../../src/dodeca/scramble';
import { DodecaState, type Turn, invertTurn } from '../../src/dodeca/state';

const [id, discs, kindsArg = 'all', secondsArg = '45', depthArg = '14'] = process.argv.slice(2);
const model = dodecaModel(id as DodecaId);
const { grips, pieces, kinds, surface, table, caps, spec } = model;
const DISCS = discs.split(',').map((n) => model.gripById.get(n)!.index);
const ND = DISCS.length;
const BUDGET = Number(secondsArg) * 1000;
const KEEP = 1_200_000;
const HITS = 6000;
const t0 = performance.now();

// Angles that bring one axis to the place of another, and sums of two of them.
const TAU = 2 * Math.PI;
const mod = (a: number) => { const x = ((a % TAU) + TAU) % TAU; return x > TAU - 1e-6 ? 0 : x; };
const list = (xs: number[]) => xs.map(mod).filter((a) => a > 1e-5).sort((a, b) => a - b).filter((a, i, all) => !i || a - all[i - 1] > 1e-5);
const angles = DISCS.map((d) => {
  const n = grips[d].n;
  const u = normalize(cross(Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], n));
  const v = cross(n, u);
  const around = caps.filter((c) => dot(c.n, n) < 1 - 1e-6 && dot(c.n, n) > 0.2).map((c) => ({ h: dot(c.n, n), a: Math.atan2(dot(c.n, v), dot(c.n, u)) }));
  const one = list(around.flatMap((p) => around.filter((q) => q !== p && Math.abs(q.h - p.h) < 1e-6).map((q) => q.a - p.a)));
  const two = list([...one, ...one.flatMap((a) => one.map((b) => a + b))]);
  return two.length <= 26 ? two : one;
});
const NA = Math.max(...angles.map((a) => a.length));
const rot = DISCS.map((d, k) => angles[k].map((a) => table.intern(axisAngleMat3(grips[d].n, a))));
const solved = DodecaState.solved(model);
const involved = [...new Set(DISCS.flatMap((d) => solved.check(d).moving))].filter((i) => i < surface).sort((a, b) => a - b);
const P = involved.length;
const near = DISCS.map((d) => DISCS.reduce((m, e, k) => (e !== d && pieces.some((_, i) => i < surface && solved.side(i, d) === INSIDE && solved.side(i, e) === INSIDE) ? m | (1 << k) : m), 0));

// Poses: a kind of piece at an orientation, seen from the first piece of the kind.
const first = kinds.map((k) => pieces.find((p) => kinds[p.kind] === k)!);
const sym = first.map((p) => spec.group.filter((g) => length(sub(mat3Vec(g, p.centre), p.centre)) < 1e-3));
const homeOri = pieces.map((p) => table.intern(p.home));
const poseOf = new Map<number, number>();
const pKind: number[] = []; const pOri: number[] = []; const pIn: number[] = []; const pAcross: number[] = []; const pSig: number[] = []; const canonOf: number[] = [];
const classes = new Map<number, number>();
const canonSig: number[] = [];
const rnd = () => Math.floor(Math.random() * 2 ** 44);
const pose = (kind: number, ori: number): number => {
  const key = ori * 32 + kind;
  let p = poseOf.get(key);
  if (p === undefined) {
    p = pKind.length;
    poseOf.set(key, p);
    let inside = 0;
    let across = 0;
    DISCS.forEach((d, k) => {
      const s = sideOf(first[kind], table.get(ori), caps[grips[d].parts[0]!.within[0]].region);
      if (s === INSIDE) inside |= 1 << k;
      else if (s === ACROSS) across |= 1 << k;
    });
    pKind.push(kind); pOri.push(ori); pIn.push(inside); pAcross.push(across);
    const c = Math.min(...sym[kind].map((g) => table.intern(mat3Mul(table.get(ori), g)))) * 32 + kind;
    let k = classes.get(c);
    if (k === undefined) { classes.set(c, (k = classes.size)); canonSig.push(rnd()); }
    canonOf.push(k);
    pSig.push(canonSig[k]);
  }
  return p;
};
const trans = Array.from({ length: ND * NA }, () => new Int32Array(4096).fill(-1));
const move = (t: number, p: number): number => {
  let a = trans[t];
  if (p >= a.length) { const b = new Int32Array(Math.max(2 * a.length, p + 1)).fill(-1); b.set(a); trans[t] = a = b; }
  let q = a[p];
  if (q < 0) a[p] = q = pose(pKind[p], table.compose(rot[Math.floor(t / NA)][t % NA], pOri[p]));
  return q;
};
const place = new Map(involved.map((i, x) => [i, x]));
const allPairs = neighbours(model);
const pairs = allPairs.filter((p) => (kindsArg === 'all' || kindsArg.split(',').includes(p.kind)) && place.has(p.a) && place.has(p.b)).map((p) => ({ x: place.get(p.a)!, y: place.get(p.b)! }));
const pairSig = new Map<number, number>();
const pairLabel = (p: number, q: number): number => {
  const key = canonOf[p] * 4194304 + canonOf[q];
  let v = pairSig.get(key);
  if (v === undefined) pairSig.set(key, (v = rnd()));
  return v;
};

const CAP = 1 << 22;
const hKey = new Float64Array(CAP);
const hNode = new Int32Array(CAP).fill(-1);
const slot = (k: number) => { let h = (k % CAP) ^ (Math.floor(k / CAP) % CAP); while (hNode[h] >= 0 && hKey[h] !== k) h = (h + 1) & (CAP - 1); return h; };
const parent = new Int32Array(KEEP + 1);
const via = new Int32Array(KEEP + 1);
const want = new Float64Array(KEEP + 1);
via[0] = -1;
let nodes = 1;
const w0 = involved.map((i) => pose(pieces[i].kind, homeOri[i]));
const sig0 = w0.reduce((s, p) => s + pSig[p], 0);
const lab0 = pairs.reduce((s, q) => s + pairLabel(w0[q.x], w0[q.y]), 0);
{ const h = slot(sig0); hNode[h] = 0; hKey[h] = sig0; want[0] = lab0; }

const routeOf = (n: number): number[] => { const r: number[] = []; for (; n > 0; n = parent[n]) r.push(via[n]); return r.reverse(); };
/** The engine counts turns clockwise. */
const toTurn = (t: number): Turn => { const a = angles[Math.floor(t / NA)][t % NA]; return { grip: DISCS[Math.floor(t / NA)], angle: -(a > Math.PI ? a - TAU : a), label: '' }; };
interface Found { readonly text: string; readonly n: number; readonly parted: Record<string, number> }
const found = new Map<string, Found>();
const report = (out: number[], back: number[]) => {
  const seq: Turn[] = [];
  for (const t of [...out.map(toTurn), ...back.map(toTurn).reverse().map(invertTurn)]) {
    const u = seq[seq.length - 1];
    if (u?.grip !== t.grip) { seq.push(t); continue; }
    seq.pop();
    const a = u.angle + t.angle;
    if (Math.abs(Math.sin(a / 2)) > 1e-4) seq.push({ ...t, angle: Math.atan2(Math.sin(a), Math.cos(a)) });
  }
  if (!seq.length) return;
  const at = DodecaState.solved(model);
  const names: string[] = [];
  for (const x of seq) {
    if (!at.canTurn(x.grip)) return;
    try { names.push(nameOf(at, x)); } catch { return; }
    at.apply(x);
  }
  if (at.protruding()) return;
  const parted: Record<string, number> = {};
  for (const p of allPairs) if (at.orients[p.a] !== at.orients[p.b]) parted[p.kind] = (parted[p.kind] ?? 0) + 1;
  if (!Object.keys(parted).length) return;
  const sig = Object.entries(parted).sort().map(([k, n]) => k + n).join();
  const old = found.get(sig);
  if (!old || old.n > seq.length) found.set(sig, { text: names.join(' '), n: seq.length, parted });
};

let front = Int32Array.from(w0);
let ids = Int32Array.of(0);
let sigs = Float64Array.of(sig0);
let labs = Float64Array.of(lab0);
const labels = new Set<number>();
const nw = new Int32Array(P); const members = new Int32Array(P); const now = new Int32Array(P);
let hits = 0;
let over = false;
let note = '';
for (let d = 1; d <= Number(depthArg) && !over; d++) {
  const n = ids.length;
  const room = Math.min(KEEP - nodes, Math.max(1024, n * 60), Math.floor(4e8 / P / 4));
  const nf = new Int32Array(Math.max(1, room) * P);
  const nid: number[] = []; const nsig: number[] = []; const nlab: number[] = [];
  for (let f = 0; f < n && !over; f++) {
    if ((f & 63) === 0 && performance.now() - t0 > BUDGET) { over = true; note = `stopped at depth ${d}, ${f} of ${n}`; break; }
    const base = f * P;
    let blocked = 0;
    for (let i = 0; i < P; i++) { now[i] = front[base + i]; blocked |= pAcross[now[i]]; }
    const v = via[ids[f]];
    const last = v < 0 ? -1 : Math.floor(v / NA);
    for (let k = 0; k < ND; k++) {
      if (k === last || blocked & (1 << k)) continue;
      if (last > k && !(near[k] & (1 << last))) continue;
      let m = 0;
      for (let i = 0; i < P; i++) if (pIn[now[i]] & (1 << k)) members[m++] = i;
      for (let a = 0; a < angles[k].length; a++) {
        const t = k * NA + a;
        // Useful only where another of the axes is free afterwards.
        let clear = near[k];
        let sig = sigs[f];
        for (let j = 0; j < m; j++) {
          const p = now[members[j]];
          const q = move(t, p);
          clear &= ~pAcross[q];
          if (!clear) break;
          nw[j] = q;
          sig += pSig[q] - pSig[p];
        }
        if (!clear) continue;
        for (let j = 0; j < m; j++) now[members[j]] = nw[j];
        let lab = 0;
        for (const q of pairs) lab += pairLabel(now[q.x], now[q.y]);
        for (let j = 0; j < m; j++) now[members[j]] = front[base + members[j]];
        const h = slot(sig);
        const known = hNode[h];
        if (known >= 0) {
          if (want[known] === lab || hits >= HITS) continue;
          hits++;
          report([...routeOf(ids[f]), t], routeOf(known));
        }
        if (nodes >= KEEP || nid.length >= room) continue;
        const L = sig * 1.000000059604644775390625 + lab * 3.7;
        if (labels.has(L)) continue;
        labels.add(L);
        const x = nodes++;
        parent[x] = ids[f]; via[x] = t; want[x] = lab;
        if (known < 0) { hNode[h] = x; hKey[h] = sig; }
        const to = nid.length * P;
        for (let i = 0; i < P; i++) nf[to + i] = now[i];
        for (let j = 0; j < m; j++) nf[to + members[j]] = nw[j];
        nid.push(x); nsig.push(sig); nlab.push(lab);
      }
    }
  }
  if (!nid.length) break;
  note = over ? note : `depth ${d} done`;
  front = nf.slice(0, nid.length * P);
  ids = Int32Array.from(nid); sigs = Float64Array.from(nsig); labs = Float64Array.from(nlab);
}
void labs; void scale; void (0 as unknown as Vec3);
mkdirSync('fit-out/dodeca/algs', { recursive: true });
const file = `fit-out/dodeca/algs/${id}.json`;
const old: Found[] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
writeFileSync(file, JSON.stringify([...old, ...found.values()]));
const best = new Map<string, Found>();
for (const f of found.values()) for (const [k, x] of Object.entries(f.parted)) if (!best.has(k) || x / f.n > best.get(k)!.parted[k] / best.get(k)!.n) best.set(k, f);
console.log(`${id} ${discs}: ${angles.map((a) => a.length).join('/')} angles, ${P} pieces, ${note}, ${nodes} shapes, ${hits} meetings, ${found.size} algorithms, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
for (const [k, f] of best) console.log(`   ${k}: ${f.parted[k]} pairs in ${f.n} moves (${JSON.stringify(f.parted)})  ${f.text}`);
