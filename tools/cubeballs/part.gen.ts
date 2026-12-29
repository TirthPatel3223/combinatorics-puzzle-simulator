/**
 * Algorithms that take the split pieces of the Crazy Chopper F1 apart: some turns, one more, and the first ones undone, where the solid
 * is whole again but the parts of an overlap are not together. Every find is printed and written at once, so a stopped run loses nothing.
 *   SECONDS=55 SEED=1 npx vite-node tools/cubeballs/part.gen.ts   -> fit-out/cubeballs/part-<seed>.txt
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { Model } from '../../src/assorted/model';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/assorted/notation';
import { halvesOf, kindsOf, seededRng, stillest } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State, type Turn, invertTurn } from '../../src/assorted/state';

const seed = Number(env.SEED ?? 1);
const file = `fit-out/cubeballs/part-${seed}.txt`;
const model = new Model(specOf('verypuzzle-crazy-chopper-f1'));
const halves = halvesOf(model);
const kinds = kindsOf(model);
const rng = seededRng(seed);
const end = Date.now() + 1000 * Number(env.SECONDS ?? 55);
mkdirSync('fit-out/cubeballs', { recursive: true });
writeFileSync(file, '');
const apart = (st: State) => halves.filter(([a, b]) => st.orientation(a) !== st.orientation(b)).length;
/** Which two of the three slices of an overlap are apart, by their kinds, and how often. */
const sorts = (st: State) => { const n = new Map<string, number>(); for (const [a, b] of halves) if (st.orientation(a) !== st.orientation(b)) { const k = [kinds[a], kinds[b]].sort((x, y) => x - y).join('-'); n.set(k, (n.get(k) ?? 0) + 1); } return [...n].sort().map(([k, v]) => `${k}:${v}`).join(' '); };
const splitBy = new Map<string, number>();
const turnsOf = (st: State, last: number): Turn[] => st.free().filter((g) => g !== last).flatMap((g) => ([1, -1] as const).flatMap((dir) => st.stops(g, dir).filter((s) => s.angle < Math.PI + 1e-6 && (dir > 0 || s.angle < Math.PI - 1e-6)).map((s) => s.turn)));
const seen = new Set<string>();
const tally = { setups: 0, splits: 0, closed: 0, found: 0 };

function tryFrom(st: State, setup: readonly Turn[]): void {
  tally.setups++;
  const before = apart(st);
  for (const m of turnsOf(st, setup.at(-1)!.grip)) {
    const s = st.clone();
    s.apply(m, false);
    if (apart(s) <= before) continue;
    tally.splits++;
    const at = sorts(s).replace(/:\d+/g, '');
    splitBy.set(at, (splitBy.get(at) ?? 0) + 1);
    if (![...setup].reverse().every((t) => s.apply(invertTurn(model, t)))) continue;
    tally.closed++;
    const n = apart(s);
    if (!n || !s.inShape()) continue;
    const still = stillest(s);
    const moved = model.pieces.flatMap((_, i) => (s.orientation(i) !== still ? [i] : []));
    const by = [...new Set(kinds)].map((k) => moved.filter((i) => kinds[i] === k).length).join('/');
    const names: string[] = [];
    const again = State.solved(model);
    for (const t of [...setup, m, ...[...setup].reverse().map((t) => invertTurn(model, t))]) {
      names.push(formatMove(model, nameTurn(again, t)));
      again.apply(t);
    }
    if (seen.has(names.join(' '))) continue;
    seen.add(names.join(' '));
    tally.found++;
    appendFileSync(file, `${names.length}\t${n}\t${moved.length}\t${by}\t${names.join(' ')}\t${sorts(s)}\n`);
  }
}

const solved = State.solved(model);
// What search.gen.ts found: which of those part anything.
const older = 'fit-out/assorted/algs-verypuzzle-crazy-chopper-f1.txt';
if (env.OLDER && existsSync(older)) {
  let [looked, parting] = [0, 0];
  for (const line of readFileSync(older, 'utf8').split('\n').slice(1)) {
    const text = line.split('\t')[3];
    if (!text) continue;
    const st = State.solved(model);
    for (const m of parseSequence(model, text)) st.apply(resolveMove(st, m)!, false);
    looked++;
    if (apart(st)) { parting++; appendFileSync(file, `${line}\t${sorts(st)}\n`); }
  }
  console.log('older finds', looked, 'that part something', parting);
}
const first = (['UF', 'U'] as const).flatMap((name) => turnsOf(solved, -1).filter((t) => t.grip === model.gripNamed(name)));
let level: { st: State; path: Turn[] }[] = first.map((t) => { const st = solved.clone(); st.apply(t); return { st, path: [t] }; });
for (let depth = 1; depth <= 3 && Date.now() < end; depth++) {
  const next: typeof level = [];
  // Deeper than two there are too many: a random share, another for every seed.
  if (depth > 2) for (let i = level.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [level[i], level[j]] = [level[j], level[i]]; }
  let done = 0;
  for (const { st, path } of level) {
    if (Date.now() > end) break;
    tryFrom(st, path);
    done++;
    if (depth < 3) for (const t of turnsOf(st, path.at(-1)!.grip)) { const s = st.clone(); s.apply(t, false); if (!s.inShape()) next.push({ st: s, path: [...path, t] }); }
  }
  console.log(`setups of ${depth}: ${done} of ${level.length}`, JSON.stringify(tally));
  level = next;
}
console.log('slices a turn on the way parts', JSON.stringify([...splitBy]));
