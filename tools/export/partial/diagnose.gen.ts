/**
 * Diagnosis, not an export: how the engine's legality rules move the shape count of a Curvy Copter variant.
 *
 * The published shape counts (Matt Galla, via Jaap Scherphuis: 654,117 in a fixed frame, 28,055 up to
 * rotation, 14,098 up to rotation and reflection) were found for the Helicopter Cube; Jaap carries them over
 * to the Curvy Copter on the grounds that both block the same moves. The engine (src/curvy/state.ts) has
 * its own rules: pieces that cross a cut ride with the side holding most of them unless the swept collision
 * test finds them hitting another piece. This runs the same breadth-first search under
 *   - 'engine'       the app's rules (what shapes.gen.ts exports),
 *   - 'clean-cut'    a turn is blocked whenever any piece crosses its cut (the bare mechanism),
 *   - 'no-collision' the engine's partition without its swept collision test,
 * and reports shapes, orbits under the cube's rotations (and reflections), and the first shapes a rule
 * reaches that the engine does not, with the unmodified engine's reason for blocking the move.
 *
 *   DIAGNOSE=1 VARIANT=curvy-copter RULES=engine,clean-cut,no-collision npx vitest run --config tools/export/partial/vitest.config.ts diagnose
 * Writes tools/export/out/partial/diagnose-<variant>.json (or to EXPORT_DIR).
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { type Constraint, EDGES } from '../../../src/curvy/geometry';
import { resolveTurn } from '../../../src/curvy/notation';
import { CUBE_ROTATIONS } from '../../../src/curvy/pieces';
import { CurvyState } from '../../../src/curvy/state';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../../../src/puzzle/vec';
import { type BfsResult, type ShapeAdapter, searchShapes } from './bfs';
import { ALL_TOKENS, CurvyTables, type CurvyVariant, type Rule, type Successor, TOKENS, VARIANTS } from './curvy';
import * as X from './exact';

const OUT = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial');

class Adapter implements ShapeAdapter<Int32Array, Successor> {
  readonly keyLength: number;
  readonly packLength: number;
  constructor(readonly t: CurvyTables) {
    this.keyLength = t.pieces;
    this.packLength = t.pieces;
  }
  home = () => this.t.home();
  key = (s: Int32Array, out: Int32Array) => this.t.key(s, out);
  expand = (s: Int32Array) => this.t.expand(s);
  reverse = (n: Int32Array, succ: Successor) => this.t.reverse(n, succ);
  inverse = (m: number) => this.t.inverseTurn(m);
  pack = (s: Int32Array, out: Int32Array, o: number) => out.set(s, o);
  unpack = (b: Int32Array, o: number) => b.slice(o, o + this.packLength);
  apply = (s: Int32Array, m: number) => this.t.applyMove(s, m);
  describe = (m: number) => `${EDGES[this.t.turnAxis[m]]}@${((this.t.turnAngle(m) * 180) / Math.PI).toFixed(2)}`;
  memo = () => this.t.memoSizes();
}

/** A reflection of the cube mapping a prototype's region onto itself (the kind is achiral), or null. */
function mirrorOf(cons: readonly Constraint[]): Mat3 | null {
  const same = (u: readonly number[], v: readonly number[]) => u.every((x, i) => Math.abs(x - v[i]) < 1e-9);
  for (const g of CUBE_ROTATIONS) {
    const r = g.map((x) => -x) as unknown as Mat3; // improper: inversion times a rotation
    const ok = cons.every((c) => {
      if (c.kind === 'cone') return cons.some((d) => d.kind === 'cone' && d.inside === c.inside && same(d.axis, mat3Vec(r, c.axis)));
      if (c.kind === 'tip') return cons.some((d) => d.kind === 'tip' && same(d.face, mat3Vec(r, c.face)));
      return true;
    });
    if (ok) return r;
  }
  return null;
}

interface RuleRun {
  rule: Rule;
  tables: CurvyTables;
  bfs: BfsResult;
  index: Map<string, number>;
}

function keyString(keys: Int32Array, s: number, w: number): string {
  return keys.subarray(s * w, (s + 1) * w).join(',');
}

function run(variant: CurvyVariant, rule: Rule, log: (m: string) => void): RuleRun {
  const tables = new CurvyTables(variant, rule);
  const bfs = searchShapes(new Adapter(tables), {
    maxShapes: Number(process.env.MAX_SHAPES ?? 8_000_000),
    maxHours: Number(process.env.MAX_HOURS ?? 3),
    maxRssGb: Number(process.env.MAX_RSS_GB ?? 12),
    arrivalCheck: 0,
    log: (m) => log(`[${rule}] ${m}`),
  });
  const index = new Map<string, number>();
  for (let s = 0; s < bfs.shapes; s++) index.set(keyString(bfs.keys, s, tables.pieces), s);
  return { rule, tables, bfs, index };
}

/** Orbits of the shapes under a set of cube symmetries applied to placements. */
function orbits(r: RuleRun, syms: { m: X.Exact; mirror: boolean }[]): { orbits: number | null; missing: number } {
  const t = r.tables;
  const w = t.pieces;
  const mirrors = t.model.shapes.map((sh) => mirrorOf(sh.constraints));
  const maps = syms.map(({ m, mirror }) =>
    t.plMat.map((c, p) => {
      const k = t.plShape[p];
      let w2 = X.mul(m, c, () => 'symmetry');
      if (mirror) {
        const rp = mirrors[k];
        if (!rp) return -1;
        // m is improper; m · c · rp is a proper rotation: the mirror image of the placement
        w2 = X.mul(w2, X.fromInteger(rp), () => 'mirror');
      }
      return t.placementOf(k, w2, false)[0];
    }),
  );
  const least = new Int32Array(r.bfs.shapes).map((_, s) => s);
  let missing = 0;
  const key = new Int32Array(w);
  for (let s = 0; s < r.bfs.shapes; s++) {
    for (const map of maps) {
      let bad = false;
      for (let i = 0; i < w; i++) {
        const q = map[r.bfs.keys[s * w + i]];
        if (q < 0) bad = true;
        key[i] = q;
      }
      const id = bad ? undefined : r.index.get(key.sort().join(','));
      if (id === undefined) {
        missing++;
        continue;
      }
      if (id < least[s]) least[s] = id;
    }
  }
  let n = 0;
  for (let s = 0; s < r.bfs.shapes; s++) if (least[s] === s) n++;
  return { orbits: missing ? null : n, missing };
}

/** The tree path of a shape as tokens of that rule's search, and its representative state. */
function treePath(r: RuleRun, s: number): { moves: number[]; state: Int32Array } {
  const path: number[] = [];
  for (let x = s; x > 0; x = r.bfs.parent[x]) path.push(r.bfs.parentMove[x]);
  path.reverse();
  let st = r.tables.home();
  for (const m of path) st = r.tables.applyMove(st, m);
  return { moves: path, state: st };
}

it.skipIf(process.env.DIAGNOSE !== '1')('diagnoses how the legality rules move the shape count', () => {
  const variant = (process.env.VARIANT ?? 'curvy-copter') as CurvyVariant;
  if (!(variant in VARIANTS)) throw new Error(`unknown VARIANT ${variant}`);
  const rules = (process.env.RULES ?? 'engine,clean-cut,no-collision').split(',') as Rule[];
  mkdirSync(OUT, { recursive: true });
  const logFile = join(OUT, `diagnose-${variant}.log`);
  writeFileSync(logFile, '');
  const log = (m: string) => {
    console.log(m);
    appendFileSync(logFile, `${new Date().toISOString()} ${m}\n`);
  };
  const runs = rules.map((rule) => run(variant, rule, log));
  const proper = CUBE_ROTATIONS.map((g) => ({ m: X.fromInteger(g), mirror: false }));
  const improper = CUBE_ROTATIONS.map((g) => ({ m: X.fromInteger(g.map((x) => -x)), mirror: true }));
  const engine = runs.find((r) => r.rule === 'engine');
  const report: Record<string, unknown> = { variant, published: { fixed_frame: 654117, rotations: 28055, rotations_and_reflections: 14098 } };
  for (const r of runs) {
    // orbits only mean something for a complete search (an incomplete one misses rotated images)
    const none = { orbits: null as number | null, missing: -1 };
    log(`${r.rule}: ${r.bfs.complete ? `orbits of ${r.bfs.shapes} shapes` : 'incomplete: no orbits'}`);
    const rot = r.bfs.complete ? orbits(r, proper) : none;
    const all = r.bfs.complete ? orbits(r, [...proper, ...improper]) : none;
    log(`${r.rule}: ${rot.orbits} orbits under rotations, ${all.orbits} with reflections`);
    const row: Record<string, unknown> = {
      complete: r.bfs.complete,
      reason: r.bfs.reason,
      shapes: r.bfs.shapes,
      depth: r.bfs.depths[r.bfs.depths.length - 1].depth,
      shapes_per_depth: r.bfs.depths.map((d) => d.shapes),
      edges: r.bfs.edgeMove.length,
      orbits_under_rotations: rot.orbits,
      orbits_under_rotations_and_reflections: all.orbits,
      missing_symmetric_images: { rotations: rot.missing, with_reflections: all.missing },
      turns: r.tables.turnCount,
    };
    if (engine && r !== engine) {
      let inEngine = 0;
      for (const k of r.index.keys()) if (engine.index.has(k)) inEngine++;
      let engineOnly = 0;
      for (const k of engine.index.keys()) if (!r.index.has(k)) engineOnly++;
      row.shared_with_engine = inEngine;
      row.engine_only = engineOnly;
      // the first shapes (by depth) this rule reaches and the engine does not: the move the engine refuses
      const examples: unknown[] = [];
      const reasons = new Map<string, number>();
      const w = r.tables.pieces;
      const model = r.tables.model;
      const cap = Number(process.env.BOUNDARY_SAMPLES ?? 2000);
      let boundary = 0;
      let sampled = 0;
      for (let s = 1; s < r.bfs.shapes; s++) {
        if (engine.index.has(keyString(r.bfs.keys, s, w))) continue;
        const p = r.bfs.parent[s];
        if (!engine.index.has(keyString(r.bfs.keys, p, w))) continue; // only the frontier of the difference
        boundary++;
        if (sampled >= cap) continue;
        sampled++;
        const { moves, state } = treePath(r, p);
        const st = new CurvyState(model);
        for (let i = 0; i < w; i++) {
          st.orient[i] = model.table.intern(mat3Mul(X.toFloat(r.tables.xfMat[state[i]]), mat3Transpose(model.pieces[i].home)));
        }
        const m = r.bfs.parentMove[s];
        const axis = r.tables.turnAxis[m];
        const tokens = ALL_TOKENS.filter((n) => n.edge === EDGES[axis]);
        const verdicts = tokens.map((n) => {
          const res = resolveTurn(st, n);
          if (res.ok) return `${n.edge}${n.kind === 'half' ? '' : n.dir > 0 ? '+' : '-'} -> ${((res.turn.angle * 180) / Math.PI).toFixed(2)}°`;
          const kinds = [...new Set(res.blockers.map((b) => model.pieces[b].kind))].join('+');
          const why = `${res.reason}${kinds ? ` (blockers: ${kinds})` : ''}`;
          reasons.set(why.replace(/[A-Z]{2}[+-]? /, 'X '), (reasons.get(why.replace(/[A-Z]{2}[+-]? /, 'X ')) ?? 0) + 1);
          return `${n.edge}${n.kind === 'half' ? '' : n.dir > 0 ? '+' : '-'}: ${why}`;
        });
        if (examples.length < 12) {
          examples.push({
            shape_depth: moves.length + 1,
            path: moves.map((x) => `${EDGES[r.tables.turnAxis[x]]}@${((r.tables.turnAngle(x) * 180) / Math.PI).toFixed(2)}`),
            move: `${EDGES[axis]}@${((r.tables.turnAngle(m) * 180) / Math.PI).toFixed(2)}`,
            engine_on_that_edge: verdicts,
          });
        }
      }
      row.first_differences = examples;
      row.boundary_shapes = boundary;
      row.boundary_shapes_sampled = sampled;
      row.engine_reasons_at_first_differences = Object.fromEntries([...reasons.entries()].sort((a, b) => b[1] - a[1]));
    }
    report[r.rule] = row;
    log(`${r.rule}: ${r.bfs.shapes} shapes (complete ${r.bfs.complete}), orbits ${rot.orbits} / ${all.orbits} (missing ${rot.missing}/${all.missing})`);
  }
  void TOKENS;
  writeFileSync(join(OUT, `diagnose-${variant}.json`), JSON.stringify(report, null, 1) + '\n');
});
