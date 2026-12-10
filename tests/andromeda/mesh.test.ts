import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { PIECES, SHAPES } from '../../src/andromeda/pieces';
import { type ShapeGeometry, buildShapeGeometry, defaultCsgOptions, shapeSolid } from '../../src/andromeda/render/csg';
import { CORE_R, LOOK, MM } from '../../src/andromeda/config';
import { AXES, CUBE_ROTATIONS } from '../../src/andromeda/geometry';
import { AndromedaAnimator } from '../../src/andromeda/render/animator';
import { buildVisuals, pieceQuaternion } from '../../src/andromeda/render/meshes';
import { generateScramble } from '../../src/andromeda/scramble';
import { AndromedaModel, AndromedaState, invertTurn } from '../../src/andromeda/state';
import { mulberry32 } from '../../src/puzzle/moves';
import type { Mat3 } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: ManifoldToplevel;
let geos: ShapeGeometry[];
const count = (shape: number) => PIECES.filter((p) => p.shape === shape).length;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  geos = SHAPES.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
}, 120_000);

describe('piece solids', () => {
  it('are each one connected piece without holes', () => {
    SHAPES.forEach((s) => {
      scoped((keep) => {
        const { solid } = shapeSolid(wasm, s, 0, 96, keep);
        const parts = solid.decompose().map(keep);
        expect(parts.length, s.kind).toBe(1);
        const mesh = parts[0].getMesh();
        const verts = mesh.vertProperties.length / mesh.numProp;
        const tris = mesh.triVerts.length / 3;
        expect(verts - tris / 2, `${s.kind}: Euler characteristic`).toBe(2);
      });
    });
  });

  it('fill the cube without overlapping: the 116 pieces and the part outside every ball', () => {
    // Pieces do not overlap each other (checked on neighbouring pairs), and what is left of the
    // cube once all of them are taken away is the fixed frame, which never enters a ball.
    scoped((keep) => {
      const M = (r: (typeof CUBE_ROTATIONS)[number]) =>
        [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, 0, 0, 0, 1] as const;
      const shapes = SHAPES.map((s) => shapeSolid(wasm, s, 0, 64, keep).solid);
      const solids = PIECES.map((p) => keep(shapes[p.shape].transform([...M(CUBE_ROTATIONS[p.home])] as never)));
      const total = solids.reduce((v, s) => v + s.volume(), 0);
      const union = keep(wasm.Manifold.union(solids));
      expect(union.volume()).toBeCloseTo(total, 2);
      expect(total).toBeGreaterThan(5.9);
      expect(total).toBeLessThan(8 - (4 / 3) * Math.PI * CORE_R ** 3);
    });
  }, 60_000);

  it('give every shape one unbroken sticker per face', () => {
    geos.forEach((g, i) => {
      expect(g.stickers.map((s) => s.face), SHAPES[i].kind).toEqual([...SHAPES[i].faces]);
      for (const s of g.stickers) {
        expect(s.contours, `${SHAPES[i].kind} ${s.face}`).toBe(1);
        expect(s.area, `${SHAPES[i].kind} ${s.face}`).toBeGreaterThan(0.004);
      }
    });
    expect(geos.reduce((n, g, i) => n + g.stickers.length * count(i), 0)).toBe(192);
  });

  it('keeps the rounded bodies clear of the core and inside the cube', () => {
    for (const g of geos) {
      const p = g.body.positions;
      for (let i = 0; i < p.length; i += 3) {
        expect(Math.hypot(p[i], p[i + 1], p[i + 2])).toBeGreaterThan(CORE_R);
        expect(Math.max(Math.abs(p[i]), Math.abs(p[i + 1]), Math.abs(p[i + 2]))).toBeLessThan(1 + 1e-5);
      }
    }
  });
});

describe('turning', () => {
  const model = new AndromedaModel();
  /** 0.01 mm^3, the largest overlap allowed, in units^3. */
  const ALLOWED = 0.01 / (1 / MM) ** 3;

  const pose = (m: Mat3) => new THREE.Matrix4().set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);

  it('never makes pieces overlap, at rest or part way through a turn', () => {
    scoped((keep) => {
      // The bodies as displayed (with the gap), before rounding, which only takes material away.
      const shapes = SHAPES.map((s) => shapeSolid(wasm, s, (LOOK.gapMm * MM) / 2, 64, keep).solid);
      const place = (i: number, m: THREE.Matrix4): Manifold => keep(shapes[PIECES[i].shape].transform(m.elements as never));
      const overlap = (solids: Manifold[]) =>
        solids.reduce((v, s) => v + s.volume(), 0) - keep(wasm.Manifold.union(solids)).volume();

      // The jumbling part of a scramble, where the pieces sit at odd angles.
      const { turns, mixed } = generateScramble(model, mulberry32(5));
      const state = AndromedaState.solved(model);
      for (const t of turns.slice(0, mixed)) state.apply(t, false);
      turns.slice(mixed).forEach((turn, step) => {
        if (step % 12 === 11) {
          expect(overlap(PIECES.map((_, i) => place(i, pose(state.matrix(i))))), `at rest, step ${step}`).toBeLessThan(ALLOWED);
          const members = new Set(state.members(turn.axis));
          const axis = new THREE.Vector3(...AXES[turn.axis]);
          const still = keep(
            wasm.Manifold.union(PIECES.map((_, i) => i).filter((i) => !members.has(i)).map((i) => place(i, pose(state.matrix(i))))),
          );
          for (const f of [0.17, 0.5, 0.83]) {
            const spin = new THREE.Matrix4().makeRotationAxis(axis, turn.angle * f);
            const moving = keep(wasm.Manifold.union([...members].map((i) => place(i, spin.clone().multiply(pose(state.matrix(i)))))));
            expect(keep(still.intersect(moving)).volume(), `step ${step} at ${f}`).toBeLessThan(ALLOWED);
          }
        }
        state.apply(turn);
      });

      // Control: forcing a blocked axis round must show up, or the checks above prove nothing.
      const blocked = AXES.findIndex((_, a) => !state.canTurn(a) && state.members(a).length > 0);
      expect(blocked).toBeGreaterThanOrEqual(0);
      const members = new Set(state.members(blocked));
      const spin = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...AXES[blocked]), 0.6);
      const moving = keep(wasm.Manifold.union([...members].map((i) => place(i, spin.clone().multiply(pose(state.matrix(i)))))));
      const still = keep(
        wasm.Manifold.union(PIECES.map((_, i) => i).filter((i) => !members.has(i)).map((i) => place(i, pose(state.matrix(i))))),
      );
      expect(keep(still.intersect(moving)).volume()).toBeGreaterThan(ALLOWED);
    });
  }, 120_000);

  it('animates scramble and undo to exactly where the state says', () => {
    const visuals = buildVisuals(geos);
    const animator = new AndromedaAnimator(visuals, AndromedaState.solved(model));
    const expected = AndromedaState.solved(model);
    const target = new THREE.Quaternion();
    let now = 0;
    const play = () => {
      for (let guard = 0; animator.busy && guard < 10_000; guard++) animator.update((now += 40));
      expect(animator.busy).toBe(false);
    };
    const matches = () => {
      visuals.forEach((v, i) => expect(v.group.quaternion.angleTo(pieceQuaternion(expected.matrix(i), target))).toBeLessThan(1e-6));
      expect(animator.visualState.pose).toEqual(expected.pose);
    };

    // As in the app: jump over the mixing part, then animate the jumbling and take it back.
    const scramble = generateScramble(model, mulberry32(9));
    for (const t of scramble.turns.slice(0, scramble.mixed)) expected.apply(t);
    animator.reset(expected.clone());
    const turns = scramble.turns.slice(scramble.mixed);
    for (const t of turns) {
      expected.apply(t);
      animator.enqueue(t, 100);
    }
    play();
    matches();
    for (const t of [...turns].reverse()) {
      expected.apply(invertTurn(t));
      animator.enqueue(invertTurn(t), 100);
    }
    play();
    matches();
    expect(expected.isCubeShape()).toBe(true);
  });
});
