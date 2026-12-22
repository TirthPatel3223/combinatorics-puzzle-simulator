/**
 * Loops of a puzzle whose shapes are too many to list: words that leave the solved shape and come back to it.
 *
 *   PUZZLE=lanlan-andromeda-cube MAX_SECONDS=600 npx vitest run --config tools/export/engine/vitest.config.ts loops.gen
 *
 * A breadth-first export (harness.ts) meets no loop when even the shapes three turns away number hundreds of thousands. But near home
 * there are shapes in which two turns t and u interlock cleanly: t u t' u', played once or a few times (REPEAT, default 6), gives the
 * shape back. In the shape a random prefix x (up to PREFIX turns, default 3) leads to, random pairs of the turns that are possible
 * there are tried (PAIRS, default 400); x (t u t' u')^k x^-1 is a loop.
 * Every loop is also played as each rotation of the cube shows it, if the puzzle looks the same from there, and loops.json files
 * already there (of this and, with SEEDS_FROM=<dir>,<dir>, of other runs) are the start.
 * Everything is played on the app's own engine. Written to <EXPORT_DIR>/<id>/loops.json: each loop's tokens and, for every sticker
 * of the solved puzzle, the place (index of the sticker that starts there) where the loop leaves it; one loop, the shortest, for
 * every permutation found.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import type { AnyAdapter } from './adapter';
import { allAdapters } from './all';

const num = (k: string, d: number): number => (process.env[k] ? Number(process.env[k]) : d);

function frames(a: AnyAdapter, state: unknown): Map<string, string> {
  const f = 10 ** (a.decimals ?? 4);
  const out = new Map<string, string>();
  for (const s of a.stickers(state)) {
    out.set(s.key, [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])].map((x) => Math.round(x * f) || 0).join());
  }
  return out;
}

type M = number[][];
/** The 24 rotations of the cube. */
function rotations(): M[] {
  const out: M[] = [];
  for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    for (let bits = 0; bits < 8; bits++) {
      const m: M = p.map((c, r) => [0, 1, 2].map((x) => (x === c ? ((bits >> r) & 1 ? -1 : 1) : 0)));
      const d = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      if (d === 1) out.push(m);
    }
  }
  return out;
}

/** Which axis each axis becomes under every rotation that keeps the solved puzzle's places and turns. */
function symmetries(a: AnyAdapter, axis: (t: string) => string): Map<string, string>[] {
  const f = 10 ** (a.decimals ?? 4);
  const read = (state: unknown) => new Map(a.stickers(state).map((s) => [s.key, [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])]]));
  const key = (v: number[]): string => v.map((x) => Math.round(x * f) || 0).join();
  const turned = (m: M, v: number[]): number[] => [0, 3, 6].flatMap((o) => m.map((row) => row[0] * v[o] + row[1] * v[o + 1] + row[2] * v[o + 2]));
  const home = read(a.solved());
  // what a turn does: where the sticker of every place it empties or changes goes
  const effect = (t: string, m: M | null): string | null => {
    const next = a.apply(a.solved(), t);
    if (next === null) return null;
    const now = read(next);
    const lines: string[] = [];
    for (const [k, v] of home) if (key(v) !== key(now.get(k)!)) lines.push(m ? key(turned(m, v)) + '>' + key(turned(m, now.get(k)!)) : key(v) + '>' + key(now.get(k)!));
    return lines.sort().join(';');
  };
  const plain = new Map<string, string>();
  for (const t of a.tokens) {
    const e = effect(t, null);
    if (e !== null) plain.set(e, t);
  }
  const first = new Map<string, string>();
  for (const t of plain.values()) if (!first.has(axis(t))) first.set(axis(t), t);
  const out: Map<string, string>[] = [];
  for (const m of rotations()) {
    const map = new Map<string, string>();
    for (const [ax, t] of first) {
      const to = plain.get(effect(t, m)!);
      if (to !== undefined && to.slice(axis(to).length) === t.slice(ax.length)) map.set(ax, axis(to));
    }
    if (map.size === first.size) out.push(map);
  }
  return out;
}

const shapeOf = (m: Map<string, string>): string => [...m.values()].sort().join(';');

export function findLoops(a: AnyAdapter, seconds: number, prefix: number, repeat: number, pairs: number, seed: number, known: string[][], log: (m: string) => void) {
  let r = seed >>> 0;
  const rnd = (n: number): number => {
    r = (Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    r = (r ^ (r >>> 13)) >>> 0;
    return r % n;
  };
  const home = a.solved();
  const at = frames(a, home);
  const keys = [...at.keys()];
  const placeAt = new Map(keys.map((k, i) => [at.get(k)!, i]));
  if (placeAt.size !== keys.length) throw new Error(`${a.id}: two stickers share a place`);
  const loops = new Map<string, { word: string[]; to: number[] }>();
  const back = (w: string[]): string[] => w.map((t) => a.inverse[t]).reverse();
  const axis = (t: string): string => t.replace(/[*'+\-0-9]/g, '');
  // turns that do not change each other say nothing new: every turn of a word must be about another axis than the one before and
  // must not be possible, with the same outcome, before it
  const apart = (before: unknown, t: string, u: string, after: unknown): boolean => {
    const first = a.apply(before, u);
    const both = first === null ? null : a.apply(first, t);
    return both !== null && [...frames(a, both).values()].join() === [...frames(a, after).values()].join();
  };
  const legal = (state: unknown): string[] => a.tokens.filter((t) => a.apply(state, t) !== null);
  /** Up to n turns, each about another axis than the one before and not possible with the same outcome before it. */
  const walk = (state: unknown, n: number): { state: unknown; word: string[] } => {
    const word: string[] = [];
    let before: unknown = null;
    while (word.length < n) {
      const last = word[word.length - 1];
      const can = legal(state).filter((t) => !word.length || axis(t) !== axis(last));
      let next: unknown = null;
      while (can.length && next === null) {
        const t = can.splice(rnd(can.length), 1)[0];
        next = a.apply(state, t);
        if (next !== null && word.length && apart(before, last, t, next)) next = null;
        else word.push(t);
      }
      if (next === null) break;
      before = state;
      state = next;
    }
    return { state, word };
  };
  const play = (state: unknown, word: string[]): unknown => {
    for (const t of word) {
      const next = a.apply(state, t);
      if (next === null) return null;
      state = next;
    }
    return state;
  };
  const turnedAxes = symmetries(a, axis);
  log(`  ${a.id}: ${turnedAxes.length} of the cube's 24 rotations keep it`);
  /** Play a loop, and what it looks like from every side, and keep those that are new or shorter. */
  const offer = (word: string[]): boolean => {
    let ok = false;
    for (const map of turnedAxes) {
      const w = word.map((t) => map.get(axis(t))! + t.slice(axis(t).length));
      const end = play(home, w);
      if (end === null) continue;
      const now = frames(a, end);
      const to = keys.map((k) => placeAt.get(now.get(k)!) ?? -1);
      if (to.includes(-1) || to.every((p, i) => p === i)) continue;
      ok = true;
      const id = to.join();
      if (!loops.has(id) || loops.get(id)!.word.length > w.length) loops.set(id, { word: w, to });
    }
    return ok;
  };
  for (const w of known) offer(w);
  log(`  ${a.id}: ${known.length} loops known before, ${loops.size} with their rotations`);
  const start = Date.now();
  let shapes = 0;
  let tried = 0;
  let closed = 0;
  let said = start;
  while (Date.now() - start < seconds * 1000) {
    shapes++;
    const x = walk(home, rnd(prefix + 1));
    const base = shapeOf(frames(a, x.state));
    const can = legal(x.state);
    for (let i = 0; i < pairs && can.length > 1; i++) {
      const [t, u] = [can[rnd(can.length)], can[rnd(can.length)]];
      if (axis(t) === axis(u)) continue;
      const one = a.apply(x.state, t);
      const two = one === null ? null : a.apply(one, u);
      if (two === null || apart(x.state, t, u, two)) continue;
      tried++;
      const w = [t, u, a.inverse[t], a.inverse[u]];
      let state: unknown = play(two, w.slice(2));
      for (let k = 1; k <= repeat && state !== null; k++) {
        if (shapeOf(frames(a, state)) === base) {
          closed++;
          offer([...x.word, ...Array.from({ length: k }, () => w).flat(), ...back(x.word)]);
          break;
        }
        state = play(state, w);
      }
    }
    if (Date.now() - said > 20_000) {
      said = Date.now();
      log(`  ${a.id}: ${Math.round((said - start) / 1000)} s, ${shapes} shapes, ${tried} pairs of turns, ${closed} came back, ${loops.size} different loops`);
    }
  }
  log(`${a.id}: ${shapes} shapes, ${tried} pairs of turns, ${closed} came back, ${loops.size} different loops`);
  return { keys, places: keys.map((k) => at.get(k)!), loops: [...loops.values()].sort((p, q) => p.word.length - q.word.length) };
}

it('finds loops of the requested puzzles', async () => {
  const want = (process.env.PUZZLE ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const chosen = (await allAdapters()).filter((a) => want.includes(a.id));
  if (chosen.length !== want.length || !want.length) throw new Error(`set PUZZLE to ids that exist; got ${want.join(', ')}`);
  for (const a of chosen) {
    const out = join(process.env.EXPORT_DIR ?? join(__dirname, '../out/engine'), a.id);
    const known: string[][] = [];
    for (const dir of [out, ...(process.env.SEEDS_FROM ?? '').split(',').filter(Boolean).map((d) => join(d, a.id))]) {
      const file = join(dir, 'loops.json');
      if (existsSync(file)) known.push(...JSON.parse(readFileSync(file, 'utf8')).loops.map((l: { word: string[] }) => l.word));
    }
    const found = findLoops(a, num('MAX_SECONDS', 600), num('PREFIX', 3), num('REPEAT', 6), num('PAIRS', 400), num('SEED', 1), known, (m) => process.stderr.write(m + '\n'));
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'loops.json'), JSON.stringify(found));
  }
});
