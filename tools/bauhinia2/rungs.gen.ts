/**
 * Writes public/rungs/aj-bauhinia-dodecahedron-ii.json, the steps of a solver, from the app's own engine:
 *
 *   npx vitest run --disable-console-intercept -c tools/bauhinia2/vitest.config.ts rungs
 *   python tools/bauhinia2/rungs_check.py      (counts the positions; run it first after a change of SEQUENCES)
 *
 * Every rung may use one or two short sequences of 120° turns, from all 60 sides of the puzzle and backwards.
 * Each of them leaves the pieces of the earlier rungs alone (checked here). The sequences come from search.gen.ts.
 * The first rung also settles the total twist of the corners: a single turn changes it by a third, the later
 * sequences, all commutators, never do.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LOOK, MM } from '../../src/bauhinia2/config';
import { AXES, AXIS_COUNT, DODECA_ROTATIONS, FACE_NORMAL } from '../../src/bauhinia2/geometry';
import { parseSequence, resolveMove } from '../../src/bauhinia2/notation';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { faceFrame } from '../../src/bauhinia2/render/body';
import { stickerOutlines } from '../../src/bauhinia2/render/outline';
import { seededRng } from '../../src/bauhinia2/scramble';
import { BauhiniaModel, BauhiniaState, type Turn, invertTurn, thirdTurn } from '../../src/bauhinia2/state';
import { type Vec3, add, dot, length, mat3Vec, scale, sub } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const ID = 'aj-bauhinia-dodecahedron-ii';
const OUT = 'fit-out/bauhinia2/';
/** What each rung solves, its sequence, and a guess at the average number of turns it takes. */
const SEQUENCES = [
  { kind: 'edge', texts: ['A'], moves: 30 },
  { kind: 'petal', texts: ["A C A' C'", "A B' A' L A B A' L'"], moves: 130 },
  { kind: 'centre', texts: ["A B A' K A B' A' K'"], moves: 40 },
  { kind: 'triangle', texts: ["A B A' E' F E A B' A' E' F' E"], moves: 320 },
  { kind: 'corner', texts: ["A D A' L A D' A' L'"], moves: 80 },
] as const;

const round = (x: number, k: number) => Math.round(x * k) / k + 0;

it('writes the ladder', async () => {
  const model = new BauhiniaModel();
  const kindIndex = (name: string) => SHAPES.findIndex((s) => s.name === name);
  const run = (turns: readonly Turn[], from = BauhiniaState.solved(model)) => {
    const s = from.clone();
    for (const t of turns) expect(s.apply(t)).toBe(true);
    return s;
  };
  /** The sequence carried round by a rotation of the dodecahedron. */
  const carried = (turns: readonly Turn[], r: (typeof DODECA_ROTATIONS)[number]) =>
    turns.map((t) => {
      const to = mat3Vec(r, AXES[t.axis]);
      return thirdTurn(model, AXES.findIndex((a) => dot(a, to) > 1 - 1e-6), t.angle > 0 ? 1 : -1);
    });
  // Colours only: two pieces that look alike may change places.
  const rot = DODECA_ROTATIONS;
  const which = (s: BauhiniaState, i: number) => {
    const m = s.deltaMatrix(i);
    const k = rot.findIndex((r) => r.every((v, j) => Math.abs(v - m[j]) < 1e-6));
    expect(k).toBeGreaterThanOrEqual(0);
    return k;
  };
  expect(rot[0].every((v, j) => Math.abs(v - (j % 4 ? 0 : 1)) < 1e-9)).toBe(true);
  const looksMoved = (s: BauhiniaState, i: number) => PIECES[i].colors.some((f) => dot(mat3Vec(s.deltaMatrix(i), FACE_NORMAL[f]), FACE_NORMAL[f]) < 0.99);

  const gens = SEQUENCES.map(({ texts }) => {
    const all = new Map<string, Turn[]>();
    for (const text of texts) {
      const s = BauhiniaState.solved(model);
      const base = parseSequence(text).map((m) => {
        const t = resolveMove(s, m)!;
        s.apply(t);
        return t;
      });
      for (const r of rot) {
        const t = carried(base, r);
        for (const x of [t, [...t].reverse().map((y) => invertTurn(model, y))]) all.set(x.map((y) => `${y.axis}${y.angle > 0 ? '+' : '-'}`).join(), x);
      }
    }
    return [...all.values()];
  });
  const solvedKinds = SEQUENCES.map((q) => kindIndex(q.kind));
  const touched = gens.map((g, k) => {
    const hit = new Set<number>();
    for (const t of g) {
      const s = run(t);
      PIECES.forEach((_, i) => which(s, i) && hit.add(i));
    }
    for (const i of hit) expect(solvedKinds.slice(0, k)).not.toContain(PIECES[i].shape);
    return [...hit].filter((i) => PIECES[i].shape !== solvedKinds[k]).sort((a, b) => a - b);
  });

  // For rungs_check.py: every generator as a permutation of the 252 stickers.
  const spots = PIECES.flatMap((p, i) => p.colors.map((f) => ({ i, f, at: add(scale(FACE_NORMAL[f], 2), p.center) })));
  const perm = (t: readonly Turn[]) => {
    const s = run(t);
    return spots.map((q) => spots.findIndex((o) => length(sub(o.at, mat3Vec(s.deltaMatrix(q.i), q.at))) < 1e-4));
  };
  const turnsOnly = Array.from({ length: AXIS_COUNT }, (_, a) => [thirdTurn(model, a, 1)]);
  writeFileSync(`${OUT}rungs-perms.json`, JSON.stringify({ kinds: SHAPES.map((s) => s.name), spotKind: spots.map((q) => PIECES[q.i].shape), rungs: SEQUENCES.map((q) => q.kind), gens: gens.map((g) => g.map(perm)), turns: turnsOnly.map(perm) }));
  if (!existsSync(`${OUT}rungs-counts.json`)) return console.log('now run python tools/bauhinia2/rungs_check.py, then this again');
  const counts = JSON.parse(readFileSync(`${OUT}rungs-counts.json`, 'utf-8')) as { log10: number[]; certified: boolean };

  const wasm = await loadManifoldKernel();
  const middles = SHAPES.map((s) =>
    s.faces.map((face) => {
      const [loop] = stickerOutlines(wasm, s, face, LOOK.stickerMarginMm * MM, LOOK.stickerCornerMm * MM);
      let [area, x, y] = [0, 0, 0];
      loop.forEach(([ax, ay], i) => {
        const [bx, by] = loop[(i + 1) % loop.length];
        const w = ax * by - bx * ay;
        area += w;
        x += (w * (ax + bx)) / 3;
        y += (w * (ay + by)) / 3;
      });
      const { u, w, n } = faceFrame(face);
      return add(n, add(scale(u, x / area), scale(w, y / area)));
    }),
  );
  const stickers = PIECES.map((p) =>
    p.colors.map((f, k) => {
      const at: Vec3 = mat3Vec(p.orientation, middles[p.shape][k]);
      expect(dot(at, FACE_NORMAL[f])).toBeCloseTo(1, 6);
      return [...[...at, ...FACE_NORMAL[f]].map((v) => round(v, 1e4)), f];
    }),
  );
  const motions = rot.map((m) => {
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    return [...[q.x, q.y, q.z, q.w].map((v) => round(v, 1e5)), 0, 0, 0];
  });

  // One solve backwards: the last rung's moves first. Undoing them from the end solves rung after rung.
  const rng = seededRng(2026);
  const befores: number[][] = [];
  let state = BauhiniaState.solved(model);
  for (let k = SEQUENCES.length - 1; k >= 0; k--) {
    for (let n = 0; n < 90; n++) state = run(gens[k][Math.floor(rng() * gens[k].length)], state);
    befores[k] = PIECES.map((_, i) => which(state, i));
  }
  const rungs = SEQUENCES.map(({ kind, moves }, k) => {
    const c = kindIndex(kind);
    const pieces = PIECES.flatMap((p, i) => (p.shape === c ? [i] : []));
    const ex = run(gens[k][0]);
    return {
      parts: [[c, pieces.length]],
      pieces,
      touched: touched[k],
      method: 'learned',
      log10: counts.log10[k],
      moves,
      actions: gens[k].length,
      before: befores[k],
      example: { turns: gens[k][0].length, moved: PIECES.filter((_, i) => looksMoved(ex, i)).length, at: PIECES.map((_, i) => which(ex, i)) },
    };
  });
  const ladder = {
    format: 'rungs/1',
    puzzle: ID,
    title: 'AJ Bauhinia Dodecahedron II',
    order: 'dear',
    moves: SEQUENCES.reduce((n, q) => n + q.moves, 0),
    changesShape: true,
    complete: true,
    certified: counts.certified,
    log10: round(counts.log10.reduce((a, b) => a + b, 0), 1e3),
    kinds: SHAPES.map((s, i) => ({ name: s.name, n: PIECES.filter((p) => p.shape === i).length, turns: s.name === 'corner' ? 3 : s.name === 'edge' ? 2 : 1 })),
    stickers,
    fixed: [],
    kindOf: PIECES.map((p) => p.shape),
    motions,
    rungs,
  };
  writeFileSync(`public/rungs/${ID}.json`, JSON.stringify(ladder));
  console.log('rungs', rungs.map((r) => `${r.pieces.length} pieces, ${r.actions} moves, disturbs ${r.touched.length}, 10^${r.log10}`).join('; '));
}, 60_000);
