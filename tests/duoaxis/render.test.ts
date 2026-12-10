import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Plane, signedDistance } from '../../src/puzzle/planes';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { axisAngleMat3, mat3Mul, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
import { MECH_FACES, MECH_FACE_ORDER, WORLD_ROTATIONS } from '../../src/duoaxis/geometry';
import { formatMove, parseAlgorithm } from '../../src/duoaxis/notation';
import { DUO_PIECES } from '../../src/duoaxis/pieces';
import { DuoAnimator } from '../../src/duoaxis/render/animator';
import { buildDuoVisuals } from '../../src/duoaxis/render/meshes';
import { faceAtPoint } from '../../src/duoaxis/render/picking';
import { generateDuoScramble } from '../../src/duoaxis/scramble';
import { type Depth, DuoState } from '../../src/duoaxis/state';

interface Solid {
  readonly planes: readonly Plane[];
  readonly verts: readonly Vec3[];
}

/** Cheap proof of no overlap: one of `a`'s faces has all of `b` on its far side. */
const separated = (a: Solid, b: Solid): boolean =>
  a.planes.some((pl) => b.verts.every((v) => signedDistance(pl, v) >= -1e-6));

describe('Duo Axis mid-turn clearance', () => {
  it('never drives one piece through another part-way through any legal turn', () => {
    const states = [DuoState.solved(), generateDuoScramble(5).state];
    const halfScrambled = DuoState.solved();
    for (const m of parseAlgorithm('1U R2 2D F2 U 1D')) halfScrambled.apply(m);
    states.push(halfScrambled);

    let turns = 0;
    for (const state of states) {
      const placed = DUO_PIECES.map((p) => WORLD_ROTATIONS[state.orientationIndex(p.id)]);
      for (const face of MECH_FACE_ORDER) {
        for (const depth of [0, 1, 2] as Depth[]) {
          if (depth !== 0 && MECH_FACES[face].axis !== 0) continue;
          const check = state.checkTurn(face, depth);
          if (!check.ok) continue;
          turns++;
          const moving = new Set(check.moving);
          const dir = MECH_FACES[face].dir;
          const unit = dir.map((c) => c / Math.hypot(...dir)) as unknown as Vec3;
          for (const degrees of [20, 45, 70]) {
            const turn = axisAngleMat3(unit, (-degrees * Math.PI) / 180);
            const solids = DUO_PIECES.map((p) => {
              const m = moving.has(p.id) ? mat3Mul(turn, placed[p.id]) : placed[p.id];
              return {
                planes: p.poly.planes.map((pl) => ({ n: mat3Vec(m, pl.n), d: pl.d })),
                verts: p.poly.vertices.map((v) => mat3Vec(m, v)),
              };
            });
            for (const i of moving) {
              for (let j = 0; j < DUO_PIECES.length; j++) {
                if (moving.has(j)) continue;
                if (separated(solids[i], solids[j]) || separated(solids[j], solids[i])) continue;
                const shared = polyhedronFromPlanes([...solids[i].planes, ...solids[j].planes], 1e-6);
                expect(shared, `${depth}${face} at ${degrees}°: pieces ${i} and ${j}`).toBeNull();
              }
            }
          }
        }
      }
    }
    expect(turns).toBeGreaterThan(20);
  }, 60_000);
});

describe('Duo Axis picking', () => {
  it('turns the face layer the pointer is deepest in', () => {
    for (const f of MECH_FACE_ORDER) {
      // Where each mechanism axis leaves the cube.
      const dir = MECH_FACES[f].dir;
      const p = dir.map((c) => c / Math.max(...dir.map(Math.abs))) as unknown as [number, number, number];
      expect(faceAtPoint(p, 0), f).toBe(f);
    }
  });

  it('picks the nearer end of the 3×3×5 axis for thin layers', () => {
    expect(faceAtPoint([-1, 0.4, 0.9], 1)).toBe('U');
    expect(faceAtPoint([1, -0.4, -0.9], 2)).toBe('D');
  });
});

describe('Duo Axis meshes and animation', () => {
  const { visuals } = buildDuoVisuals(DUO_PIECES);

  it('builds finite geometry inside the cube for every piece', () => {
    expect(visuals).toHaveLength(48);
    const box = new THREE.Box3();
    for (const v of visuals) {
      v.group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const pos = mesh.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i));
      });
    }
    for (const c of [...box.max.toArray(), ...box.min.toArray()]) {
      expect(Number.isFinite(c)).toBe(true);
      expect(Math.abs(c)).toBeLessThan(1.01);
    }
  });

  it('ends an animated sequence exactly where the logic does', () => {
    const root = new THREE.Group();
    for (const v of visuals) root.add(v.group);
    const animator = new DuoAnimator(root, visuals);
    const logical = DuoState.solved();
    const moves = parseAlgorithm("1U R2 2D' 1D2 F U' L B'");
    for (const m of moves) {
      expect(logical.apply(m), formatMove(m)).not.toBeNull();
      animator.enqueue(m, 100);
    }
    for (let now = 0; animator.busy && now < 100_000; now += 37) animator.update(now);
    expect(animator.busy).toBe(false);
    for (const p of DUO_PIECES) {
      expect(animator.visualState.orientationIndex(p.id)).toBe(logical.orientationIndex(p.id));
      const want = mat3Vec(WORLD_ROTATIONS[logical.orientationIndex(p.id)], p.poly.centroid);
      const got = new THREE.Vector3(...p.poly.centroid).applyQuaternion(visuals[p.id].group.quaternion);
      expect(got.distanceTo(new THREE.Vector3(...want))).toBeLessThan(1e-6);
      expect(visuals[p.id].group.parent).toBe(root);
    }
  });
});
