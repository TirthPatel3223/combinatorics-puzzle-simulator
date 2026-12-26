/**
 * Short sequences of 120° turns that change few kinds of piece, for the solver's rungs (rungs.gen.ts):
 *   npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts search
 */
import { it } from 'vitest';
import { AXES, AXIS_COUNT, AXIS_NAMES, FACE_NORMAL } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { BauhiniaModel, BauhiniaState, thirdTurn } from '../../src/bauhinia2/state';
import { type Vec3, add, mat3Vec, scale } from '../../src/puzzle/vec';

type Perm = Uint8Array;
it('search', () => {
  const model = new BauhiniaModel();
  // Every sticker as a point; a turn is a permutation of the 252 places.
  const spots = PIECES.flatMap((p, i) => p.colors.map((f, k) => ({ piece: i, kind: p.shape, face: f, at: add(scale(FACE_NORMAL[f], 2), p.center), k })));
  const key = (v: Vec3) => v.map((x) => Math.round(x * 1e4) + 0).join();
  const index = new Map(spots.map((s, i) => [key(s.at), i]));
  const n = spots.length;
  const turns: { name: string; p: Perm; inv: number; axis: number }[] = [];
  for (let a = 0; a < AXIS_COUNT; a++) for (const dir of [-1, 1] as const) {
    const s = BauhiniaState.solved(model); s.apply(thirdTurn(model, a, dir));
    turns.push({ name: AXIS_NAMES[a] + (dir > 0 ? "'" : ''), axis: a, inv: turns.length ^ 1, p: Uint8Array.from(spots, (q) => index.get(key(mat3Vec(s.deltaMatrix(q.piece), q.at)))!) });
  }
  const then = (a: Perm, b: Perm): Perm => a.map((x) => b[x]);
  const inverse = (a: Perm): Perm => { const r = new Uint8Array(n); a.forEach((x, i) => (r[x] = i)); return r; };
  type Seq = { t: number[]; p: Perm };
  const one = turns.map((t, i): Seq => ({ t: [i], p: t.p }));
  const inv = (s: Seq): Seq => ({ t: [...s.t].reverse().map((i) => turns[i].inv), p: inverse(s.p) });
  const cat = (...s: Seq[]): Seq => ({ t: s.flatMap((x) => x.t), p: s.map((x) => x.p).reduce(then) });
  const comm = (a: Seq, b: Seq) => cat(a, b, inv(a), inv(b));
  const best = new Map<string, { len: number; text: string; count: string }>();
  const note = (s: Seq) => {
    const moved = SHAPES.map(() => new Set<number>());
    for (let i = 0; i < n; i++) if (spots[s.p[i]].face !== spots[i].face) moved[spots[i].kind].add(spots[i].piece);
    const k = moved.map((m, i) => (m.size ? SHAPES[i].name : '')).filter(Boolean).join('+');
    if (!k) return;
    const size = moved.reduce((x, m) => x + m.size, 0);
    // free cancellation
    const t: number[] = [];
    for (const m of s.t) { if (t.length && turns[t[t.length - 1]].inv === m) t.pop(); else if (t.length && t[t.length - 1] === m) t[t.length - 1] = turns[m].inv; else t.push(m); }
    const old = best.get(k);
    if (!old || t.length < old.len || (t.length === old.len && size < +old.count.split(' ')[0])) best.set(k, { len: t.length, text: t.map((m) => turns[m].name).join(' '), count: `${size} (${moved.map((m) => m.size).join('/')})` });
  };
  const firsts = one.slice(0, 2);
  const c4 = firsts.flatMap((a) => one.filter((b) => turns[b.t[0]].axis !== 0).map((b) => comm(a, b))).filter((s) => s.p.some((x, i) => x !== i));
  const c3 = firsts.flatMap((a) => one.filter((b) => turns[b.t[0]].axis !== 0).map((b) => cat(a, b, inv(a))));
  c4.forEach(note);
  const c8 = c3.flatMap((a) => one.map((b) => comm(a, b))); c8.forEach(note);
  const c10 = c4.flatMap((a) => one.map((b) => comm(a, b))); c10.forEach(note);
  const all4 = one.flatMap((a) => one.map((b) => comm(a, b))).filter((s) => s.p.some((x, i) => x !== i));
  const all3 = one.flatMap((a) => one.filter((b) => b.t[0] >> 1 !== a.t[0] >> 1).map((b) => cat(a, b, inv(a))));
  for (const a of c4) for (const b of all3) note(comm(a, b));
  for (const a of c4) for (const b of all4) note(comm(a, b));
  for (const a of c3) for (const b of all3) note(comm(a, b));
  console.log([...best].sort((a, b) => a[0].length - b[0].length).map(([k, v]) => `${k.padEnd(36)} ${v.len} moves, moves ${v.count}: ${v.text}`).join('\n'));
  void AXES;
}, 120000);
