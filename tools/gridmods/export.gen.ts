/**
 * npx vite-node tools/gridmods/export.gen.ts <id,id…|all> [name] ['{"shift": 0.06}']
 * npx vite-node tools/gridmods/export.gen.ts <id> --many <file with {"name": {…}, …}>
 * Writes the final meshes (as in the app, solved) to fit-out/gridmods/mesh/<id>.<name>.bin for render.py and layover.py: every
 * triangle with its piece, colour (1 plastic, 2 + index coloured) and side, and <id>.<name>.json with the views and
 * colours. The changes try other sizes: "shift" moves every cut by so much against the body (a deliberately wrong model),
 * "body" moves the body by [x, y, z], "u" scales the cuts, "size" scales the body, "m", "ball" and "h" scale a domed
 * body's numbers, "faces.<body>.<face>" sets a flat side's distance or a ball's radius, "look.border" and the like
 * replace a look's. "ghost" and "pillowed" build those from other arguments. "moves" plays an algorithm first, for photos of patterns.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GRID_MODS, type GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { pieceBuilder } from '../../src/gridmods/render/csg';
import type { Draft } from '../../src/gridmods/kit';
import type { Spec, Triple } from '../../src/gridmods/spec';
import { finish, ghost, pillowed, specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { type Surf, gap, normalAt } from '../../src/gridmods/surface';
import { dipyramid, fourCorner, house, leaning, prism as hexPrism } from '../../src/gridmods/houses';
import { ark, glassy, opera } from '../../src/gridmods/calvin';
import { blade, shield, wall } from '../../src/gridmods/walls';
import { heart, leeGhost, limcube, mirrorTwo, windmillTwo } from '../../src/gridmods/twos';
import { axisThree, barrelThree, cylinderThree, fisherThree, flatMorphix, mirrorThree, star, windmillThree } from '../../src/gridmods/threes';
import { bowls, octahedron, penrose, pillow, prism, rhombicFour, rhombicThree, saucer, stones } from '../../src/gridmods/solids';
import { superFisher, superFisherLite, superStar } from '../../src/gridmods/supers';
import { SIDES } from '../../src/gridmods/kit';
import { CUBE_GROUP as CUBE_TURNS } from '../../src/assorted/kit';
import { type Vec3, dot, mat3Vec, scale } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

type Change = Record<string, any>;
const [, , which, name = 'right', change] = process.argv;
const jobs: Record<string, Change> = name === '--many' ? JSON.parse(readFileSync(change, 'utf8')) : { [name]: change ? JSON.parse(change) : {} };

function changed(spec: Spec, c: Change): Spec {
  const by = [0, 0, 0].map((_, k) => (typeof c.shift === 'number' ? c.shift : c.shift?.[k] ?? 0));
  const u = c.u ?? 1;
  // "cuts" gives the planes of each axis anew; what else lies on them moves along.
  const cut = (v: number, k: number) => {
    if (!Number.isFinite(v)) return v;
    const i = c.cuts?.[k] ? spec.cuts[k].findIndex((x) => Math.abs(x - v) < 1e-9) : -1;
    return (i < 0 ? v : c.cuts[k][i]) * u + by[k];
  };
  const three = (t: Triple): Triple => t.map(cut) as unknown as Triple;
  const body = (c.body ?? [0, 0, 0]) as Vec3;
  const size = c.size ?? 1;
  const seen = new Map<Surf, Surf>();
  const surf = (s: Surf, b: number, f: number): Surf => {
    let hit = seen.get(s);
    if (hit) return hit;
    const set = c[`faces.${b}.${f}`];
    if (s.kind === 'plane') hit = { ...s, d: set ?? s.d * size + dot(s.n, body) };
    else if (s.kind === 'ball') hit = { ...s, r: set ?? s.r * size };
    else if (s.kind === 'cylinder') hit = { ...s, r: set ?? s.r * size };
    else if (s.kind === 'bend') hit = { ...s, d: s.d * size };
    else if (s.kind === 'outline') hit = { ...s, knots: s.knots.map(([a, r]) => [a, r * size] as const) };
    else if (s.kind === 'roof') hit = { ...s, tip: s.tip * size, notch: s.notch * size, inner: s.inner * size };
    else if (s.kind === 'wavy') hit = { ...s, f: c.wavy ?? s.f };
    else if (s.kind === 'ridged') hit = { ...s, c: scale(s.c, c.balls?.[0] ?? 1), r: s.r * (c.balls?.[1] ?? 1) };
    else if (s.kind === 'scoop') hit = s;
    else hit = { ...s, n: s.n.map((n) => scale(n, 1 / (size * (c.h ?? 1)))), m: s.m * (c.m ?? 1), ball: s.ball * size * (c.ball ?? 1) };
    seen.set(s, hit);
    return hit;
  };
  return {
    ...spec,
    cuts: spec.cuts.map((l, k) => l.map((v) => cut(v, k))) as unknown as Spec['cuts'],
    blocks: spec.blocks.map((b) => ({ ...b, lo: three(b.lo), hi: three(b.hi) })),
    grips: spec.grips.map((g) => ({ ...g, lo: cut(g.lo, g.k), hi: cut(g.hi, g.k) })),
    bodies: spec.bodies.map((b, i) => ({ ...b, faces: b.faces.map((f, j) => ({ ...f, s: surf(f.s, i, j) })) })),
    middle: [0, 1, 2].map((k) => spec.middle[k] + body[k]) as unknown as Vec3,
    look: { ...spec.look, ...Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith('look.')).map(([k, v]) => [k.slice(5), v])) },
  };
}

/** "two": [name, ...arguments] builds a 2x2, a 3x3, one of solids.ts, houses.ts or walls.ts from other numbers. */
const TWO = { superFisher, superFisherLite, superStar, ark, glassy, opera, dipyramid, fourCorner, house, leaning, hexPrism, blade, shield, wall, bowls, octahedron, penrose, pillow, prism, rhombicFour, rhombicThree, saucer, stones, heart, leeGhost, limcube, mirrorTwo, windmillTwo, axisThree, barrelThree, cylinderThree, fisherThree, flatMorphix, mirrorThree, star, windmillThree } as Record<string, (...args: any[]) => Draft>;
const base = (id: GridModId, c: Change): Spec => {
  if (c.two) return finish(id, TWO[c.two[0]](...c.two.slice(1)));
  if (c.ghost) return finish(id, ghost(...(c.ghost as Parameters<typeof ghost>)));
  return c.pillowed ? finish(id, pillowed(...(c.pillowed as Parameters<typeof pillowed>))) : specOf(id);
};

const wasm = await loadManifoldKernel();
mkdirSync('fit-out/gridmods/mesh', { recursive: true });
for (const [name, c] of Object.entries(jobs)) {
  for (const id of (which === 'all' ? GRID_MODS.map((p) => p.id) : which.split(',')) as GridModId[]) {
    try {
      const t0 = performance.now();
      const spec = changed(base(id, c), c);
      const model = new Model(spec);
      const state = State.solved(model);
      if (c.moves) for (const t of parseTurns(model, c.moves)) if (!state.apply(t)) throw new Error('blocked');
      const built = [...pieceBuilder(wasm, model, model.pieces)];
      // "scheme": the colour of each of SIDES when solved by colour; puts every piece where its stickers match. "turned" turns centres on.
      const byColour = c.scheme && model.pieces.map((_, k) => {
        const seen = new Map<number, Vec3>();
        const { faces } = spec.bodies[model.pieces[k].block.body];
        const b = built[k];
        for (let i = 0; i < b.indices.length; i += 3) {
          const paint = b.paint[b.indices[i]];
          if (paint < 0 || seen.has(paint)) continue;
          const p = [0, 1, 2].map((a) => b.positions[3 * b.indices[i] + a]) as unknown as Vec3;
          const g = faces.map((f) => (f.color === paint ? gap(f.s, p) : -9));
          seen.set(paint, normalAt(faces[g.indexOf(Math.max(...g))].s, p));
        }
        const pairs = [...seen].map(([paint, from]) => [from, SIDES[(c.scheme as string).indexOf('WYROGB'[paint])]] as const);
        const fits = CUBE_TURNS.filter((m) => pairs.every(([from, to]) => dot(mat3Vec(m, from), to) > 0.9));
        if (!fits.length || (pairs.length > 1 && fits.length > 1)) throw new Error(`piece ${k} fits ${fits.length} ways`);
        return fits[pairs.length > 1 ? 0 : c.turned?.[(c.scheme as string).indexOf('WYROGB'[pairs[0][0] && [...seen][0][0]])] ?? 0];
      });
      const n = built.reduce((s, b) => s + b.indices.length / 3, 0);
      const at = new Float32Array(9 * n);
      const tag = new Uint16Array(3 * n);
      // A side is a colour seen from one direction: a foil shines differently on each.
      const sides = new Map<string, number>();
      let t = 0;
      built.forEach((b, k) => {
        const { faces } = spec.bodies[model.pieces[k].block.body];
        const m = byColour ? byColour[k] : state.matrix(k);
        for (let i = 0; i < b.indices.length; i += 3, t++) {
          const paint = b.paint[b.indices[i]];
          const p = [0, 1, 2].map((a) => [0, 1, 2].reduce((s, j) => s + b.positions[3 * b.indices[i + j] + a], 0) / 3) as unknown as Vec3;
          for (let j = 0; j < 3; j++) {
            const q = 3 * b.indices[i + j];
            at.set(mat3Vec(m, [b.positions[q], b.positions[q + 1], b.positions[q + 2]]), 9 * t + 3 * j);
          }
          let side = 0;
          if (paint >= 0) {
            const g = faces.map((f) => (f.color === paint ? gap(f.s, p) : -9));
            const f = faces[g.indexOf(Math.max(...g))];
            const to = f.s.kind === 'plane' ? mat3Vec(m, normalAt(f.s, p)).map((x) => Math.round(10 * x) + 0).join() : 'round';
            const key = `${to} ${paint}`;
            if (!sides.has(key)) sides.set(key, sides.size + 1);
            side = sides.get(key)!;
          }
          tag.set([k, paint + 2, side], 3 * t);
        }
      });
      writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.bin`, Buffer.concat([Buffer.from(Uint32Array.of(n).buffer), Buffer.from(at.buffer), Buffer.from(tag.buffer)]));
      const faults = built.filter((b) => b.faults).length;
      writeFileSync(`fit-out/gridmods/mesh/${id}.${name}.json`, JSON.stringify({ colors: spec.colors, plastic: spec.look.plastic, middle: spec.middle, radius: model.radius, views: spec.views, core: model.core > 0.05 ? { r: model.core - 0.01, color: spec.look.plastic } : null, paint: spec.look.skin === 'paint' && !spec.look.border }));
      console.log(id, name, built.length, 'pieces', n, 'triangles', sides.size, 'sides', Math.round(performance.now() - t0), 'ms', faults ? `${faults} pieces with missing or split stickers` : '');
    } catch (e) {
      console.log(id, 'FAILED', (e as Error).stack?.split('\n').slice(0, 5).join(' | '));
    }
  }
}
