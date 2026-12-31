import type { Manifold } from 'manifold-3d';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { MM } from '../../src/sunfamily/config';
import { createNotation } from '../../src/sunfamily/notation';
import { shapeSamples } from '../../src/sunfamily/pieces';
import { SunAnimator } from '../../src/sunfamily/render/animator';
import { buildShapes, buildVisuals } from '../../src/sunfamily/render/meshes';
import type { ModelId } from '../../src/sunfamily/spec';
import { loadSpec } from '../../src/sunfamily/specs';
import { SunState, createModel } from '../../src/sunfamily/state';
import { shapeSolid } from '../../src/sunminx/render/csg';
import { Overlaps } from '../../tools/test/overlap';

it.each<ModelId>(['heavens-eyes', 'big-dipper', 'cullinan'])(
  '%s: a mesh for every piece, which hardly touch at rest although the core is not quite the Sunminx one',
  async (id) => {
    const wasm = await loadManifoldKernel();
    const model = createModel(await loadSpec(id));
    const visuals = buildVisuals(buildShapes(wasm), model);
    expect(visuals.pieces).toHaveLength(model.pieces.length);

    const [a, b] = [model.spec.faces[1].name, model.spec.faces[model.geometry.faces[1].neighbours[0].face].name];
    const { parseSequence } = createNotation(model.spec.faces.map((f) => f.name));
    const solids = new Map<number, Manifold>();
    const overlaps = new Overlaps();
    for (const setup of ['', `${a}+ ${b}`]) {
      const state = SunState.solved(model);
      for (const m of parseSequence(setup)) expect(state.apply(m)).not.toBeNull();
      const groups = model.pieces.map((_, piece) => ({ piece, group: new THREE.Group() }));
      new SunAnimator(groups, state.clone());
      const world = groups.map(({ group }, i) => {
        group.updateMatrix();
        const shape = model.pieces[i].shape;
        const s = shapeSamples()[shape];
        let solid = solids.get(shape);
        if (!solid) solids.set(shape, (solid = shapeSolid(wasm, shape)));
        return { at: new THREE.Vector3(...s.centre).applyMatrix4(group.matrix), r: s.radius, shape: solid, to: [...group.matrix.elements] };
      });
      let volume = 0;
      let thickest = 0;
      for (let i = 0; i < world.length; i++) {
        for (let j = i + 1; j < world.length; j++) {
          if (world[i].at.distanceTo(world[j].at) > world[i].r + world[j].r) continue;
          const both = overlaps.shared({ shape: world[i].shape, at: world[i].to }, { shape: world[j].shape, at: world[j].to });
          const v = both.volume / MM ** 3;
          if (v > 0.01) {
            volume += v;
            thickest = Math.max(thickest, (2 * both.volume) / both.area / MM);
          }
        }
      }
      console.log(`${id} "${setup}": ${volume.toFixed(1)} mm³ of overlap, at most ${thickest.toFixed(2)} mm thick`);
      expect(thickest, setup).toBeLessThan(0.3);
    }
  },
  180_000,
);
