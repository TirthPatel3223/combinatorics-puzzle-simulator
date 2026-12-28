/**
 * Every state of Kanyon's 2x2 Constrained Square-1 by the number of slices it takes, by breadth-first search over all 65.5 million
 * ways the slice can be free: is the plain mechanism (edges of 30, corners of 60, corners of 90 degrees) the whole of the
 * puzzle? The shop says its parity algorithm is 70 moves long.   node --max-old-space-size=4000 tools/shapemods/constrained.mjs
 * `algs` lists the algorithms the app scrambles with, `mix` compares ways to scramble with the true spread, `turns` counts single turns.
 *
 * A layer is read anticlockwise from above: its right half from the front to the back, then its left half. The slice turns
 * the right halves over, so each comes out the other way up and reversed. A state is a shape (which wedge is where) and, for
 * each of the three kinds, which piece stands in which of its four places.
 */
import { existsSync, readFileSync } from 'node:fs';

const mode = process.argv[2] ?? '';
const perms = [];
(function rec(p) { if (p.length === 4) perms.push(p); else for (let i = 0; i < 4; i++) if (!p.includes(i)) rec([...p, i]); })([]);
const permId = new Map(perms.map((p, i) => [p.join(''), i]));
// after[q][p]: place i now shows what was in place q[i]
const after = new Uint8Array(24 * 24);
perms.forEach((q, a) => perms.forEach((p, b) => { after[a * 24 + b] = permId.get(q.map((i) => p[i]).join('')); }));

const halves = [];
(function rec(s, seq) { if (!s) halves.push(seq); else for (const w of [1, 2, 3]) if (w <= s) rec(s - w, [...seq, w]); })(6, []);
const shapes = [];
const shapeId = new Map();
for (const a of halves) for (const b of halves) for (const c of halves) for (const d of halves) {
  const all = [...a, ...b, ...c, ...d];
  if ([1, 2, 3].every((w) => all.filter((x) => x === w).length === 4)) { shapeId.set([a, b, c, d].map((h) => h.join('')).join('|'), shapes.length); shapes.push([a, b, c, d]); }
}
/** Halves with places marked, to a transition: the new shape, and where each kind's places went. */
const mark = (shape) => { const n = [0, 0, 0, 0]; return shape.map((h) => h.map((w) => ({ w, i: n[w]++ }))); };
const read = (hs) => {
  const to = shapeId.get(hs.map((h) => h.map((x) => x.w).join('')).join('|'));
  const places = [1, 2, 3].map((w) => permId.get(hs.flat().filter((x) => x.w === w).map((x) => x.i).join('')));
  return [to, ...places];
};
const turns = (r, l) => {
  const ring = [...r, ...l];
  const out = [];
  let at = 0;
  for (let s = 0; s < ring.length; s++) {
    const seq = [...ring.slice(s), ...ring.slice(0, s)];
    let sum = 0, k = 0;
    while (sum < 6) sum += seq[k++].w;
    if (sum === 6) out.push({ by: at, r: seq.slice(0, k), l: seq.slice(k) });
    at += ring[s].w;
  }
  return out;
};
const moves = shapes.map((shape) => {
  const [tr, tl, br, bl] = mark(shape);
  return turns(tr, tl).flatMap((t) => turns(br, bl).map((b) => ({ t: t.by, b: b.by, stay: read([t.r, t.l, b.r, b.l]), cut: read([[...b.r].reverse(), t.l, [...t.r].reverse(), b.l]) })));
});
const N = shapes.length * 13824;
const seen = new Int8Array(N).fill(-1);
const flat = moves.map((ms) => Int32Array.from(ms.flatMap((m) => [...m.stay, ...m.cut])));
const start = shapeId.get('1212|1212|33|33');
const id = (s, e, c, b) => ((s * 24 + e) * 24 + c) * 24 + b;
let front = [id(start, 0, 0, 0)];
let total = 0;
let next = [];
const tally = [];
/** Marks a state and every turn of its layers as reached in `depth` slices. */
for (let depth = 0; front.length; depth++) {
  next = [];
  let count = 0;
  for (const at of front) {
    if (seen[at] >= 0) continue;
    const b = at % 24, c = Math.floor(at / 24) % 24, e = Math.floor(at / 576) % 24, s = Math.floor(at / 13824);
    const f = flat[s];
    for (let i = 0; i < f.length; i += 8) {
      const st = id(f[i], after[f[i + 1] * 24 + e], after[f[i + 2] * 24 + c], after[f[i + 3] * 24 + b]);
      if (seen[st] < 0) { seen[st] = depth; count++; }
      const cu = id(f[i + 4], after[f[i + 5] * 24 + e], after[f[i + 6] * 24 + c], after[f[i + 7] * 24 + b]);
      if (seen[cu] < 0) next.push(cu);
    }
  }
  total += count;
  tally.push(count);
  front = next;
}
console.log(`${shapes.length} shapes with a free slice, ${N} states, ${total} reached`);
console.log('states by slices', tally.join(' '));
// One pair swapped in the solved shape: the slices it takes.
const swapped = (k) => perms.flatMap((q, p) => { const v = [0, 0, 0]; v[k] = p; return q.filter((x, i) => x !== i).length === 2 ? [id(start, ...v)] : []; });
const PAIRS = [['two edges', 0], ['two corners', 1], ['two big corners', 2]];
console.log('slices to swap', PAIRS.map(([name, k]) => `${name}: ${Math.min(...swapped(k).map((x) => seen[x]))} to ${Math.max(...swapped(k).map((x) => seen[x]))}`).join(', '));

const parts = (at) => [Math.floor(at / 13824), Math.floor(at / 576) % 24, Math.floor(at / 24) % 24, at % 24];
const step = (at, j, sliced) => { const [s, e, c, b] = parts(at); const f = flat[s]; const i = 8 * j + (sliced ? 4 : 0); return id(f[i], after[f[i + 1] * 24 + e], after[f[i + 2] * 24 + c], after[f[i + 3] * 24 + b]); };
const short = (k) => (k > 6 ? k - 12 : k);
/** The shortest way from a state to the solved one, in the app's notation; the bottom layer turns 15 degrees out of the solved shape first and back in at the end. */
function solve(at, pick = (list) => list[0]) {
  const out = [];
  for (let d = seen[at]; d > 0; d--) {
    const ways = moves[parts(at)[0]].flatMap((_, j) => (seen[step(at, j, true)] === d - 1 ? [j] : []));
    // The fewest single turns next.
    const cost = (j) => { const m = moves[parts(at)[0]][j]; return (m.t ? 1 : 0) + (m.b ? 1 : 0); };
    const least = Math.min(...ways.map(cost));
    const j = pick(ways.filter((w) => cost(w) === least));
    out.push(moves[parts(at)[0]][j]);
    at = step(at, j, true);
  }
  const last = moves[parts(at)[0]].findIndex((_, j) => step(at, j, false) === id(start, 0, 0, 0));
  const pairs = [...out, moves[parts(at)[0]][last]].map((m) => [m.t, -m.b]);
  pairs[0][1] -= 0.5;
  pairs[pairs.length - 1][1] += 0.5;
  return pairs.map(([x, y]) => (x || y ? `(${short(((x % 12) + 12) % 12)},${short(((y % 12) + 12) % 12)})` : '')).join(' / ').trim();
}
let seed = 1;
const rng = () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const any = (list) => list[Math.floor(rng() * list.length)];

if (mode === 'algs') {
  const kept = Array.from({ length: 13824 }, (_, p) => start * 13824 + p);
  const by = new Map();
  for (const at of kept) by.set(seen[at], (by.get(seen[at]) ?? 0) + 1);
  console.log('ways to stand in the solved shape, by slices', [...by].sort((a, b) => a[0] - b[0]).map(([d, k]) => `${d}:${k}`).join(' '));
  const cycles = (p) => { const q = perms[p]; const left = new Set([0, 1, 2, 3]); const out = []; for (const i of left) { let k = 0; for (let j = i; left.delete(j); j = q[j]) k++; if (k > 1) out.push(k); } return out.sort().join('+') || '-'; };
  for (let d = 1; d <= 8; d++) {
    const own = kept.filter((at) => seen[at] === d);
    for (let k = 0; k < Math.min(own.length, 6); k++) { const at = any(own); const [, e, c, b] = parts(at); console.log(d, `edges ${cycles(e)} corners ${cycles(c)} big ${cycles(b)}`, solve(at)); }
  }
  for (const [name, k] of PAIRS) for (const at of swapped(k)) console.log(name, perms[parts(at)[1 + k]].join(''), seen[at], solve(at));
}

if (mode === 'mix') {
  const share = tally.map((n) => n / total);
  const row = (h) => h.map((x) => (100 * x).toFixed(1).padStart(5)).join('');
  console.log('slices to solve       ', share.map((_, i) => String(i).padStart(5)).join(''));
  console.log('all states, %         ', row(share));
  // Which half of the states, by the oddness of all three kinds together with the shape, is told by the distance alone.
  const walk = (at, n) => { for (let i = 0; i < n; i++) { const f = moves[parts(at)[0]].length; let j; do j = Math.floor(rng() * f); while (f > 1 && !moves[parts(at)[0]][j].t && !moves[parts(at)[0]][j].b); at = step(at, j, true); } return at; };
  const run = (name, make, times = 20000) => {
    const h = share.map(() => 0);
    for (let i = 0; i < times; i++) h[seen[make()]] += 1 / times;
    console.log(name.padEnd(22), row(h), '  off by', (50 * h.reduce((a, x, i) => a + Math.abs(x - share[i]), 0)).toFixed(1), '%');
  };
  const s0 = id(start, 0, 0, 0);
  for (const n of [14, 25, 50, 100, 200, 400]) run(`${n} random slices`, () => walk(s0, n), n > 100 ? 5000 : 20000);
  // The app's own scrambles (mixing.gen.ts), played on this table.
  if (existsSync('fit-out/kanyon2/scrambles.txt')) {
    const texts = readFileSync('fit-out/kanyon2/scrambles.txt', 'utf8').split('\n');
    let k = 0;
    const lands = new Map();
    run('the app', () => {
      let at = s0;
      // The bottom layer is lined up in this table from the start.
      let y0 = 0.5;
      for (const part of texts[k++].split(' ')) {
        const [x, y] = part.replace('/', '').split(',').map(Number);
        const [t, b] = [((x % 12) + 12) % 12, (((-(y + y0)) % 12) + 12) % 12];
        y0 = 0;
        const j = moves[parts(at)[0]].findIndex((m) => m.t === t && m.b === b);
        if (j < 0) { if (part.includes('/')) throw new Error(`blocked: ${texts[k - 1]}`); continue; }
        at = step(at, j, part.includes('/'));
      }
      lands.set(parts(at)[0], (lands.get(parts(at)[0]) ?? 0) + 1);
      return at;
    }, texts.length);
    console.log('  shapes reached', lands.size, 'of', shapes.length);
  }
  // Any arrangement of the solved shape, as algorithms can give it, and then slices.
  for (const n of [8, 12, 16, 20, 25]) run(`any order, then ${n}`, () => walk(start * 13824 + Math.floor(rng() * 13824), n));
}

if (mode === 'turns')
/** The fewest single turns (a layer by any amount, or the slice) from solved to a pair swapped, by Dijkstra. */
{
  const cost = new Uint8Array(N).fill(255);
  const buckets = Array.from({ length: 200 }, () => []);
  const s0 = id(start, 0, 0, 0);
  cost[s0] = 0;
  buckets[0].push(s0);
  const goals = new Map();
  for (const [name, k] of [['two edges', 0], ['two corners', 1], ['two big corners', 2]]) for (let p = 0; p < 24; p++) if (perms[p].filter((x, i) => x !== i).length === 2) { const v = [0, 0, 0]; v[k] = p; goals.set(id(start, ...v), name); }
  const found = {};
  for (let d = 0; d < 80 && Object.keys(found).length < 3; d++) {
    for (const at of buckets[d]) {
      if (cost[at] !== d) continue;
      const b = at % 24, c = Math.floor(at / 24) % 24, e = Math.floor(at / 576) % 24, s = Math.floor(at / 13824);
      const f = flat[s], ms = moves[s];
      for (let j = 0, i = 0; j < ms.length; j++, i += 8) {
        const w = (ms[j].t ? 1 : 0) + (ms[j].b ? 1 : 0);
        const g = goals.get(id(f[i], after[f[i + 1] * 24 + e], after[f[i + 2] * 24 + c], after[f[i + 3] * 24 + b]));
        if (g && !(found[g] <= d + w)) found[g] = d + w;
        const cu = id(f[i + 4], after[f[i + 5] * 24 + e], after[f[i + 6] * 24 + c], after[f[i + 7] * 24 + b]);
        if (d + w + 1 < cost[cu]) { cost[cu] = d + w + 1; buckets[d + w + 1].push(cu); }
      }
    }
    buckets[d] = [];
  }
  console.log('single turns to swap (besides the 15 degrees that line the bottom up)', found);
}
