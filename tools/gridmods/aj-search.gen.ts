/**
 * The set-ups that open the thin layers of the AJ Pyramid: shortest runs of 3×3 face turns after which every cell of
 * one side is halved across that side. Each cell of the 3×3 is halved across one of its own stickers, so all that such
 * turns can change is which sticker that is: 2^12 × 3^8 = 27 million states, searched breadth first (about 140 MB).
 * Set-ups are kept until there are enough for each side and every halved cell has been brought to a thin side twice.
 * Every algorithm found is played on the engine.
 *   npx vite-node tools/gridmods/aj-search.gen.ts
 */
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import type { Block } from '../../src/gridmods/spec';
import { specOf } from '../../src/gridmods/specs';
import { State, type Turn, invertTurn, reduce, stepsOf } from '../../src/gridmods/state';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';

const model = new Model(specOf('aj-pyramid'));
const { grips } = model.spec;
const faces = ['R', 'L', 'U', 'D', 'F', 'B'].map((n) => model.gripNamed(n));
const moves: Turn[] = faces.flatMap((grip) => Array.from({ length: stepsOf(grips[grip]) - 1 }, (_, i): Turn => ({ grip, steps: reduce(grips[grip], i + 1) })));
const say = (list: readonly Turn[]) => list.map((t) => formatTurn(model, t)).join(' ');

/** How many set-ups are wanted for each thin side at least, and how often each cell is to be reached. */
const WANTED = 8;
const TWICE = 2;

const key = (c: Vec3) => c.join();
/** The cell of the 3×3 a half belongs to, as -1, 0 or 1 along each axis. */
const cellOfBlock = (b: Block) => [0, 1, 2].map((k) => (b.hi[k] < 0 ? -1 : b.lo[k] > 0 ? 1 : 0)) as unknown as Vec3;
const cellOfPoint = (c: Vec3) => c.map((v) => (Math.abs(v) < 1 / 3 ? 0 : Math.sign(v))) as unknown as Vec3;
const solved = State.solved(model);
/** The axis each solved cell is halved across: the one along which its two halves end at different heights. */
const halved = new Map<string, number>();
const halves = new Map<string, Block[]>();
for (const b of model.spec.blocks) halves.set(key(cellOfBlock(b)), [...(halves.get(key(cellOfBlock(b))) ?? []), b]);
for (const [cell, [a, b]] of halves) if (b) halved.set(cell, [0, 1, 2].find((k) => a.lo[k] !== b.lo[k])!);

const slots: Vec3[] = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1) slots.push([x, y, z]);
const edges = slots.filter((s) => s.filter(Boolean).length === 2);
const corners = slots.filter((s) => s.filter(Boolean).length === 3);
/** The axes a cell has stickers on. */
const stuck = (s: Vec3) => [0, 1, 2].filter((k) => s[k] !== 0);
for (const s of slots) if (!stuck(s).includes(halved.get(key(s))!)) throw new Error(`cell ${key(s)} is not halved across a sticker`);

/** Where each move takes the cell of a slot, and the axis it is halved across. */
const turnsOf = moves.map((t) => {
  const s = solved.clone();
  if (!s.apply(t)) throw new Error(`${say([t])} is blocked`);
  const moved = model.pieces.map((_, i) => i).filter((i) => s.turnOf(i) !== 0);
  const m = s.matrix(moved[0]);
  const layer = new Set(moved.map((i) => key(cellOfPoint(model.pieces[i].center))));
  const round = (v: Vec3) => v.map((x) => Math.round(x) + 0) as unknown as Vec3;
  return (cell: Vec3, axis: number) => {
    if (!layer.has(key(cell))) return { cell, axis };
    const unit = [0, 0, 0].map((_, k) => (k === axis ? 1 : 0)) as unknown as Vec3;
    return { cell: round(mat3Vec(m, cell)), axis: round(mat3Vec(m, unit)).findIndex((v) => v !== 0) };
  };
});

/** For each move, the code of the edges (or corners) after it: a digit for every slot, which sticker it is halved across. */
function tableOf(set: Vec3[], base: number): Uint16Array[] {
  const size = base ** set.length;
  const at = new Map(set.map((s, i) => [key(s), i]));
  return turnsOf.map((turn) => {
    const to = set.map((cell) => stuck(cell).map((axis) => {
      const got = turn(cell, axis);
      const slot = at.get(key(got.cell))!;
      return base ** slot * stuck(set[slot]).indexOf(got.axis);
    }));
    const table = new Uint16Array(size);
    for (let code = 0; code < size; code++) for (let i = 0, rest = code; i < set.length; i++, rest = Math.floor(rest / base)) table[code] += to[i][rest % base];
    return table;
  });
}
const E = tableOf(edges, 2);
const C = tableOf(corners, 3);
const EDGES = 2 ** edges.length;
const CORNERS = 3 ** corners.length;
const codeOf = (set: Vec3[], base: number) => set.reduce((code, s, i) => code + base ** i * stuck(s).indexOf(halved.get(key(s))!), 0);

/** Whether every cell on the side x = sign is halved across x. */
const open = (sign: number) => {
  const want = (set: Vec3[], base: number) => Array.from({ length: base ** set.length }, (_, code) => set.every((s, i) => s[0] !== sign || stuck(s)[Math.floor(code / base ** i) % base] === 0));
  return { e: want(edges, 2), c: want(corners, 3) };
};
const sides = { '1R': open(1), '1L': open(-1) };

// Breadth first from solved; `came` holds the move that first reached a state, plus one.
const came = new Uint8Array(EDGES * CORNERS);
const queue = new Int32Array(EDGES * CORNERS);
const start = codeOf(corners, 3) * EDGES + codeOf(edges, 2);
came[start] = 255;
queue[0] = start;
const found: Record<string, Turn[][]> = { '1R': [], '1L': [] };
/** How often each cell has been brought to a thin side. */
const reached = new Map([...halved.keys()].map((cell) => [cell, 0]));
const slotCells = new Set(slots.map(key));
const enough = () => Object.values(found).every((l) => l.length >= WANTED) && [...reached].every(([cell, n]) => !slotCells.has(cell) || n >= TWICE);
/** The cells whose halves a set-up puts into the layer of a thin grip. */
const brought = (run: readonly Turn[], thin: string) => {
  const s = State.solved(model);
  for (const t of run) s.apply(t);
  return [...new Set((s.members(model.gripNamed(thin)) ?? []).map((i) => key(cellOfBlock(model.pieces[i].block))))].filter((cell) => slotCells.has(cell));
};
const back = moves.map((t) => moves.findIndex((u) => u.grip === t.grip && u.steps === reduce(grips[t.grip], -t.steps)));
const pathTo = (code: number) => {
  const run: Turn[] = [];
  while (code !== start) {
    const m = came[code] - 1;
    run.unshift(moves[m]);
    code = C[back[m]][Math.floor(code / EDGES)] * EDGES + E[back[m]][code % EDGES];
  }
  return run;
};
let head = 0;
let tail = 1;
while (head < tail && !enough()) {
  const code = queue[head++];
  const e = code % EDGES;
  const c = (code - e) / EDGES;
  for (let m = 0; m < moves.length; m++) {
    const next = C[m][c] * EDGES + E[m][e];
    if (came[next]) continue;
    came[next] = m + 1;
    queue[tail++] = next;
    for (const [thin, want] of Object.entries(sides)) {
      if (!want.e[next % EDGES] || !want.c[Math.floor(next / EDGES)]) continue;
      const run = pathTo(next);
      const cells = brought(run, thin);
      // Past the first few, only a set-up that reaches a cell still wanting is kept.
      if (found[thin].length >= WANTED && !cells.some((cell) => reached.get(cell)! < TWICE)) continue;
      found[thin].push(run);
      for (const cell of cells) reached.set(cell, reached.get(cell)! + 1);
      console.log(thin, 'opens after', say(run), `(${tail} states)`);
    }
  }
}

console.log('reached', [...reached].map(([cell, n]) => `${cell}:${n}`).join(' '));

// Each set-up gives algorithms: open, turn a half of the layer, undo. Every turn of them is legal and the cells end up
// halved as before; a half that is trimmed otherwise than the one whose place it takes may reach over another cut.
for (const [thin, list] of Object.entries(found)) {
  for (const run of list) {
    const line = `${say(run)} | ${say([...run].reverse().map(invertTurn))}`;
    const s = State.solved(model);
    const all = [thin, thin.replace('1', '2')].every((name) => parseTurns(model, `${say(run)} ${name} ${say([...run].reverse().map(invertTurn))}`).every((t) => s.apply(t)));
    console.log(all ? 'SETUP' : 'BLOCKED', thin[1], line);
  }
}
