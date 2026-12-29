/**
 * Are two bandaged cubes the same puzzle (B234, the museum says, plays as the Wall Cube)? Every shape of the first is tried against the solved shape of the second, turned all 24
 * ways: from there both are walked together, and they count as the same when the same turns are free all along and lead to
 * shapes that pair up one to one. Writes fit-out/bandaged/same.txt.
 *   npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/same.gen.ts
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { Vec3 } from '../../src/puzzle/vec';
import { Model } from '../../src/bandaged/model';
import { specOf } from '../../src/bandaged/specs';
import * as big from '../../src/bandaged/specs/big';
import type { Draft } from '../../src/bandaged/specs/common';
import type { Grip } from '../../src/bandaged/spec';
import { neighbours } from '../../src/bandaged/scramble';
import { State } from '../../src/bandaged/state';
import { shapeOf } from './shape';

const OUT = 'fit-out/bandaged/same.txt';
const CAP = 20000;

/** The 24 rotations of a cube, as the images of the three axes. */
const AXES: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TURNS = AXES.flatMap((x) => AXES.filter((y) => x.every((v, i) => v * y[i] === 0)).map((y) => [x, y, cross(x, y)] as const));
const turned = (r: (typeof TURNS)[number], v: Vec3): Vec3 => [0, 1, 2].map((i) => r[0][i] * v[0] + r[1][i] * v[1] + r[2][i] * v[2] + 0) as unknown as Vec3;

const regionKey = (g: Grip, f: (v: Vec3) => Vec3) => g.region.map(([n, d]) => `${f(n).map((x) => x + 0).join()}:${d}`).sort().join(';');

interface Graph {
  readonly name: string;
  readonly model: Model;
  readonly states: State[];
  readonly keys: string[];
  /** Shape after each free turn, "grip,steps" → shape. */
  readonly next: Map<string, number>[];
  readonly whole: boolean;
}

function graph(name: string, model: Model): Graph {
  const shape = shapeOf(model);
  const home = State.solved(model);
  const states = [home];
  const keys = [shape(home).key];
  const at = new Map([[keys[0], 0]]);
  const next: Map<string, number>[] = [];
  let i = 0;
  for (; i < states.length && states.length < CAP; i++) {
    const to = new Map<string, number>();
    for (const g of states[i].free()) for (const k of states[i].stops(g)) {
      const n = states[i].clone();
      n.apply({ grip: g, steps: k }, false);
      const key = shape(n).key;
      let j = at.get(key);
      if (j === undefined) {
        at.set(key, (j = states.length));
        states.push(n);
        keys.push(key);
      }
      to.set(`${g},${k}`, j);
    }
    next.push(to);
  }
  return { name, model, states, keys, next, whole: i >= states.length };
}

/** Which turn of `a` each turn of `b` is when `b` is held turned by `r`. */
function map(a: Model, b: Model, r: (typeof TURNS)[number]): number[] | null {
  const own = new Map(a.spec.grips.map((g, i) => [regionKey(g, (v) => v), i]));
  const out = b.spec.grips.map((g) => own.get(regionKey(g, (v) => turned(r, v))) ?? -1);
  return out.includes(-1) ? null : out;
}

/** How many shapes of `b`, opened in both, behave alike; 0 as soon as one does not. */
function alike(a: Graph, start: number, b: Graph, m: number[]): number {
  const there = new Map([[0, start]]);
  const back = new Map([[start, 0]]);
  const queue = [0];
  let seen = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const j = there.get(i)!;
    if (i >= b.next.length || j >= a.next.length) continue;
    if (a.next[j].size !== b.next[i].size) return 0;
    seen++;
    for (const [turn, to] of b.next[i]) {
      const [g, k] = turn.split(',').map(Number);
      const other = a.next[j].get(`${m[g]},${k}`);
      if (other === undefined) return 0;
      const old = there.get(to);
      if (old === undefined) {
        if (back.has(other)) return 0;
        there.set(to, other);
        back.set(other, to);
        queue.push(to);
      } else if (old !== other) return 0;
    }
  }
  return seen;
}

/** Pairs of pieces that touch and have never come apart in any state of the graph. */
function glued(g: Graph): string {
  const near = neighbours(g.model);
  return `${near.filter(([i, j]) => g.states.every((s) => s.at[i] === s.at[j])).length} of ${near.length} neighbouring pairs never part`;
}

const model = (d: Draft, id = 'evgeniy-fence-4x4') => new Model({ ...d, id, scramble: { moves: 1 } } as never);

it('compares', () => {
  mkdirSync('fit-out/bandaged', { recursive: true });
  writeFileSync(OUT, '');
  const say = (t: string) => appendFileSync(OUT, `${t}\n`);
  const fresh = ['wall4', 'b234', 'b334', 'b443a', 'b244', 'revenge3', 'dia4'] as const;
  const graphs = [
    ...fresh.map((k) => graph(k, model(big[k]()))),
    ...(['calvins-4x4-challenger', 'evgeniy-bricks-4x4', 'evgeniy-fence-4x4', 'evgeniy-spiral-4x4', 'witeden-ai-bandaged-cube'] as const).map((id) => graph(id, new Model(specOf(id)))),
  ];
  for (const g of graphs) say(`${g.name}: ${g.states.length}${g.whole ? '' : '+'} shapes, ${g.model.pieces.filter((p) => !p.hidden).length} pieces, open ${[...g.states[0].free()].map((i) => g.model.spec.grips[i].name).join(' ')}, ${glued(g)}`);
  for (const b of graphs.slice(0, fresh.length)) {
    for (const a of graphs) {
      if (a === b || (a.whole && b.whole && a.states.length < b.states.length)) continue;
      // Where a graph stops at the cap, a match has to hold over this many shapes to count.
      const enough = Math.min(2000, b.states.length);
      let found = '';
      for (const r of TURNS) {
        const m = map(a.model, b.model, r);
        if (!m) continue;
        for (let s = 0; s < a.states.length && !found; s++) {
          const n = alike(a, s, b, m);
          if (n >= enough) found = `shape ${s}, over ${n} shapes`;
        }
        if (found) break;
      }
      if (found) say(`SAME ${b.name} plays as ${a.name} at ${found}`);
    }
    say(`done ${b.name}`);
  }
  // Does a state of the Wall Cube show the faces of the Burr Cube on the museum's photo (top: ring of bricks round two that lie across)?
  const wall = graphs[0];
  const top = (s: State): string => {
    const own = new Map<string, number>();
    wall.model.pieces.forEach((p, i) => p.tiles.forEach((t) => {
      const pts = t.outline.map(([x, y]) => [0, 1, 2].map((c) => t.plane.o[c] + x * t.plane.u[c] + y * t.plane.v[c]));
      const m = wall.model.motions.get(s.at[i]).r;
      const moved = pts.map((v) => [0, 1, 2].map((c) => m[3 * c] * v[0] + m[3 * c + 1] * v[1] + m[3 * c + 2] * v[2]));
      const span = [0, 1, 2].map((c) => [Math.min(...moved.map((v) => v[c])), Math.max(...moved.map((v) => v[c]))]);
      for (let face = 0; face < 6; face++) {
        const axis = face >> 1;
        const edge = face % 2 ? -2 : 2;
        if (Math.abs(span[axis][0] - edge) > 0.01 || Math.abs(span[axis][1] - edge) > 0.01) continue;
        const [p1, p2] = [0, 1, 2].filter((c) => c !== axis);
        for (let u = -2; u < 2; u++) for (let v = -2; v < 2; v++) if (u + 0.5 > span[p1][0] && u + 0.5 < span[p1][1] && v + 0.5 > span[p2][0] && v + 0.5 < span[p2][1]) own.set(`${face}:${u}:${v}`, i);
      }
    }));
    return [0, 1, 2, 3, 4, 5].map((face) => {
      const seen = new Map<number, string>();
      let text = '';
      for (let v = -2; v < 2; v++) {
        for (let u = -2; u < 2; u++) {
          const i = own.get(`${face}:${u}:${v}`)!;
          if (!seen.has(i)) seen.set(i, 'abcdefghijklmnop'[seen.size]);
          text += seen.get(i);
        }
        text += ' ';
      }
      return text.trim();
    }).join(' | ');
  };
  const BURR = 'aabb cdde cffe gghh';
  const hits = wall.states.map((s, i) => [i, top(s)] as const).filter(([, t]) => t.split(' | ').includes(BURR));
  say(`Burr top found in ${hits.length} shapes of the Wall Cube`);
  if (hits.length) say(`first at shape ${hits[0][0]}: ${hits[0][1]}`);
}, 3600000);
