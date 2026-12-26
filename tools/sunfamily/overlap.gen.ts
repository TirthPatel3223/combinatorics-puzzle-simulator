/**
 * How far the rigid Sunminx pieces run into each other on this core, at rest and part way through turns
 * (the animator's own path): volume of every overlap and its thickness (volume over area), by kind of pair.
 *
 *   MODEL=heavens-eyes npx vitest run -c tools/sunfamily/vitest.config.ts overlap --disableConsoleIntercept
 */
import type { Manifold } from 'manifold-3d';
import * as THREE from 'three';
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { MM } from '../../src/sunfamily/config';
import { createNotation } from '../../src/sunfamily/notation';
import { SHAPES, shapeSamples } from '../../src/sunfamily/pieces';
import { SunAnimator } from '../../src/sunfamily/render/animator';
import type { ModelId } from '../../src/sunfamily/spec';
import { loadSpec } from '../../src/sunfamily/specs';
import { SunState, createModel } from '../../src/sunfamily/state';
import { shapeSolid } from '../../src/sunminx/render/csg';

it('measures overlaps', async () => {
  const wasm = await loadManifoldKernel();
  const model = createModel(await loadSpec((process.env.MODEL ?? 'heavens-eyes') as ModelId));
  const names = model.spec.faces.map((f) => f.name);
  const { parseSequence } = createNotation(names);
  const solids = SHAPES.map((_, s) => shapeSolid(wasm, s));
  const [a, b] = [names[1], names[model.geometry.faces[1].neighbours[0].face]];
  const cases: [string, string, number][] = [['', '', 0], [`${a}+`, '', 0], [`${a} ${b}`, '', 0], [`${a}+ ${b}`, '', 0]];
  for (const t of [`${a}+`, `${a}2`]) for (const f of [0.25, 0.5, 0.75]) cases.push(['', t, f], [`${b}+`, t, f]);
  for (const [setup, turn, at] of cases) {
    const state = SunState.solved(model);
    let ok = true;
    for (const m of parseSequence(setup)) ok &&= state.apply(m) !== null;
    const visuals = model.pieces.map((_, piece) => ({ piece, group: new THREE.Group() }));
    const animator = new SunAnimator(visuals, state.clone());
    let moving = new Set<number>();
    if (turn) {
      const m = parseSequence(turn)[0];
      const check = state.checkTurn(m.face);
      ok &&= check.ok;
      moving = new Set(check.moving);
      animator.enqueue(m, check.moving, 1000, true);
      animator.update(0);
      // undo the easing, so that `at` is the share of the angle
      const t = at < 0.5 ? Math.cbrt(at / 4) : 1 - Math.cbrt(2 * (1 - at)) / 2;
      animator.update(1000 * t);
    }
    if (!ok) { console.log(`${setup} | ${turn}: blocked`); continue; }
    const world = visuals.map((v, id) => {
      v.group.updateMatrix();
      const s = shapeSamples()[model.pieces[id].shape];
      return { m: v.group.matrix, c: new THREE.Vector3(...s.centre).applyMatrix4(v.group.matrix), r: s.radius, solid: null as Manifold | null };
    });
    const place = (id: number) => (world[id].solid ??= solids[model.pieces[id].shape].transform([...world[id].m.elements] as never));
    const kinds = new Map<string, { n: number; volume: number; thick: number }>();
    for (let i = 0; i < world.length; i++) {
      for (let j = i + 1; j < world.length; j++) {
        if (turn && moving.has(i) === moving.has(j)) continue;
        if (world[i].c.distanceTo(world[j].c) > world[i].r + world[j].r) continue;
        const both = place(i).intersect(place(j));
        const volume = both.volume() / MM ** 3;
        if (volume > 0.01) {
          const key = [SHAPES[model.pieces[i].shape].name, SHAPES[model.pieces[j].shape].name].sort().join('/');
          const k = kinds.get(key) ?? { n: 0, volume: 0, thick: 0 };
          kinds.set(key, { n: k.n + 1, volume: k.volume + volume, thick: Math.max(k.thick, (2 * both.volume()) / both.surfaceArea() / MM) });
        }
        both.delete();
      }
    }
    for (const w of world) w.solid?.delete();
    const list = [...kinds].sort((p, q) => q[1].volume - p[1].volume);
    console.log(`"${setup}" ${turn ? `then ${turn} at ${at}` : 'at rest'}: ${list.reduce((s, [, k]) => s + k.volume, 0).toFixed(1)} mm3 | ` + list.slice(0, 7).map(([key, k]) => `${key} x${k.n} ${k.volume.toFixed(1)} mm3 ${k.thick.toFixed(2)} mm`).join(', '));
  }
});
