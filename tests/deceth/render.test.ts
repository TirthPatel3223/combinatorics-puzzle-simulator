import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FACE_NORMAL } from '../../src/deceth/geometry';
import { buildModel } from '../../src/deceth/pieces';
import { DecethAnimator } from '../../src/deceth/render/animator';
import { LOOK_DIMS, buildVisuals, pieceGeometry } from '../../src/deceth/render/meshes';
import { generateScramble } from '../../src/deceth/scramble';
import { DecethState } from '../../src/deceth/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { dot } from '../../src/puzzle/vec';

const model = buildModel();
const visible = model.pieces.filter((p) => p.stickers.length > 0);

const points = (g: THREE.BufferGeometry): [number, number, number][] => {
  const a = g.getAttribute('position');
  return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)]);
};

describe('meshes', () => {
  it('give all 98 pieces a body inside their cell and 126 stickers flat on their faces', () => {
    let stickers = 0;
    for (const piece of visible) {
      const geo = pieceGeometry(piece);
      const outside = (p: [number, number, number]) =>
        Math.max(...piece.poly.faces.map((f) => dot(f.plane.n, p) - f.plane.d));
      const body = points(geo.body);
      expect(body.length).toBeGreaterThan(0);
      expect(Math.max(...body.map(outside))).toBeLessThan(1e-4);
      geo.stickers.forEach((g, i) => {
        stickers++;
        const n = FACE_NORMAL[piece.stickers[i].face];
        for (const p of points(g)) {
          expect(dot(n, p)).toBeGreaterThan(1 - 1e-4);
          expect(dot(n, p)).toBeLessThan(1 + LOOK_DIMS.lift + 0.02);
        }
      });
    }
    expect(visible).toHaveLength(98);
    expect(stickers).toBe(126);
  });
});

describe('animator', () => {
  const setup = () => {
    const root = new THREE.Group();
    const visuals = buildVisuals(model);
    const animator = new DecethAnimator(root, visuals, DecethState.solved(model));
    return { root, visuals, animator };
  };
  /** Step frames of 4 ms until idle; returns how long it took. */
  const run = (animator: DecethAnimator) => {
    let now = 0;
    while (animator.busy && now < 60_000) animator.update((now += 4));
    return now;
  };

  it('plays every turn of a jumble scramble and ends where the state says', () => {
    const { root, visuals, animator } = setup();
    const s = generateScramble(model, mulberry32(11), 'jumble');
    const played: string[] = [];
    animator.onApplied = (t) => played.push(t.edge);
    for (const t of s.turns) animator.enqueue(t, 100, true);
    const ms = run(animator);
    expect(played).toEqual(s.turns.map((t) => t.edge));
    expect(animator.visualState.equals(s.state)).toBe(true);
    expect(ms).toBeLessThan(s.turns.length * 112);
    // The meshes are where the state's pieces are.
    root.updateMatrixWorld(true);
    for (const v of visuals) {
      const piece = model.pieces[v.pieceId];
      const q = v.group.quaternion;
      const moved = new THREE.Vector3(...piece.poly.vertices[0]).applyQuaternion(q);
      const want = new THREE.Vector3(...s.state.vertices(v.pieceId)[0]);
      expect(moved.distanceTo(want)).toBeLessThan(1e-6);
      expect(v.group.parent).toBe(root);
    }
  });

  it('keeps a scramble at a steady pace but hurries queued hand turns', () => {
    const turns = generateScramble(model, mulberry32(2)).turns.slice(0, 8);
    const time = (steady: boolean) => {
      const { animator } = setup();
      for (const t of turns) animator.enqueue(t, 200, steady);
      return run(animator);
    };
    expect(time(true)).toBeGreaterThanOrEqual(8 * 200);
    expect(time(false)).toBeLessThan(time(true) / 1.5);
  });

  it('drops the queue and the half-finished turn on reset', () => {
    const { root, visuals, animator } = setup();
    const s = generateScramble(model, mulberry32(5));
    for (const t of s.turns) animator.enqueue(t, 100, true);
    for (let now = 4; now < 400; now += 4) animator.update(now);
    animator.reset(DecethState.solved(model));
    expect(animator.busy).toBe(false);
    expect(visuals.every((v) => v.group.parent === root && Math.abs(v.group.quaternion.w) > 1 - 1e-9)).toBe(true);
  });
});
