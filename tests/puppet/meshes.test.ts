import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MM } from '../../src/puppet/config';
import { PUPPET_PIECES } from '../../src/puppet/pieces';
import { buildPuppetGeometry } from '../../src/puppet/render/pieces';
import { V1_BB_SWAP, V2_EDGE_CW, runAlgorithm } from '../../src/puppet/scramble';
import { PuppetState } from '../../src/puppet/state';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

describe('MoYu Puppet Cube 3D meshes & manifold clearance', () => {
  it('builds single-component watertight bodies and valid stickers for V1 and V2', async () => {
    const wasm = await loadManifoldKernel();
    for (const variant of ['v1', 'v2'] as const) {
      const geom = buildPuppetGeometry(wasm, variant, true);
      const pieces = PUPPET_PIECES[variant];
      expect(geom.specs.length).toBe(pieces.length);

      for (let i = 0; i < pieces.length; i++) {
        const sp = geom.specs[i];
        expect(sp.bodyComponentCount).toBe(1);
        expect(sp.volume).toBeGreaterThan(0.05);

        const pos = sp.bodyGeo.getAttribute('position') as THREE.BufferAttribute;
        const nrm = sp.bodyGeo.getAttribute('normal') as THREE.BufferAttribute;
        expect(pos.count).toBeGreaterThan(10);
        expect(nrm.count).toBe(pos.count);
        for (let k = 0; k < nrm.count; k++) {
          const len = Math.hypot(nrm.getX(k), nrm.getY(k), nrm.getZ(k));
          expect(len).toBeCloseTo(1, 3);
        }

        expect(sp.stickerGeos.length).toBe(pieces[i].stickers.length);
        for (const sg of sp.stickerGeos) {
          const sPos = sg.getAttribute('position') as THREE.BufferAttribute;
          const sIdx = sg.getIndex()!;
          expect(sPos.count).toBeGreaterThanOrEqual(4);
          expect(sIdx.count).toBeGreaterThanOrEqual(6);
        }
      }
    }
  }, 30_000);

  it('verifies < 0.01 mm^3 pairwise intersection across solved, turned, and mid-turn sweep states', async () => {
    const wasm = await loadManifoldKernel();
    const { Manifold, Mesh } = wasm;
    const mm3PerUnit3 = 1 / (MM * MM * MM);

    const toManifold = (geo: THREE.BufferGeometry) => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const idx = geo.getIndex()!;
      const m = new Mesh({
        numProp: 3,
        vertProperties: new Float32Array(pos.array),
        triVerts: new Uint32Array(idx.array),
      });
      m.merge();
      return new Manifold(m);
    };

    const maxOverlapMm3 = (
      base: ReturnType<typeof toManifold>[],
      mats: THREE.Matrix4[],
      keep: <T extends { delete(): void }>(x: T) => T,
    ): number => {
      const world = base.map((b, i) => {
        const el = mats[i].elements;
        return keep(b.transform(el as unknown as Parameters<typeof b.transform>[0]));
      });
      let worst = 0;
      for (let i = 0; i < world.length; i++) {
        for (let j = i + 1; j < world.length; j++) {
          const inter = keep(world[i].intersect(world[j]));
          if (!inter.isEmpty()) {
            const v = inter.volume() * mm3PerUnit3;
            if (v > worst) worst = v;
          }
        }
      }
      return worst;
    };

    const matFromState = (s: PuppetState, id: number, extraRot?: THREE.Matrix4): THREE.Matrix4 => {
      const m = s.matrix(id);
      const out = new THREE.Matrix4().set(
        m[0], m[1], m[2], 0,
        m[3], m[4], m[5], 0,
        m[6], m[7], m[8], 0,
        0, 0, 0, 1,
      );
      return extraRot ? extraRot.clone().multiply(out) : out;
    };

    for (const variant of ['v1', 'v2'] as const) {
      const geom = buildPuppetGeometry(wasm, variant, false);
      scoped((keep) => {
        const base = geom.specs.map((sp) => keep(toManifold(sp.pickGeo)));

        // 1. Solved state
        const s0 = PuppetState.solved(variant);
        expect(maxOverlapMm3(base, s0.pieces.map((p) => matFromState(s0, p.id)), keep)).toBeLessThan(0.01);

        // 2. Mid-turn sweep (U turn at t = 0.25, 0.5, 0.75 -> 22.5°, 45°, 67.5°)
        const chk = s0.checkTurn('U', 1, 'auto');
        expect(chk.ok).toBe(true);
        const movSet = new Set(chk.moving);
        for (const t of [0.25, 0.5, 0.75]) {
          const rot = new THREE.Matrix4().makeRotationY((-Math.PI / 2) * t);
          const mats = s0.pieces.map((p) => matFromState(s0, p.id, movSet.has(p.id) ? rot : undefined));
          expect(maxOverlapMm3(base, mats, keep)).toBeLessThan(0.01);
        }

        // 3. After verified community algorithm
        const sAlg = PuppetState.solved(variant);
        const algRes = runAlgorithm(sAlg, variant === 'v1' ? V1_BB_SWAP : V2_EDGE_CW);
        expect(algRes.ok).toBe(true);
        expect(maxOverlapMm3(base, sAlg.pieces.map((p) => matFromState(sAlg, p.id)), keep)).toBeLessThan(0.01);
      });
    }
  }, 30000);
});
