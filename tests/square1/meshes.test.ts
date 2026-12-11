import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MIDDLE_HALF } from '../../src/square1/config';
import { CELLS, MIDDLE_RIGHT, SLICE_AXIS } from '../../src/square1/geometry';
import { parseSequence } from '../../src/square1/notation';
import { Square1Animator, movingPieces } from '../../src/square1/render/animator';
import { CORE_RADIUS, buildVisuals } from '../../src/square1/render/meshes';
import { SLASH, Square1State } from '../../src/square1/state';

const run = (alg: string) => {
  const s = Square1State.solved();
  for (const m of parseSequence(alg)) s.apply(m);
  return s;
};

/** Every corner of a piece's plastic and stickers, where the piece is now. */
function points(group: THREE.Group): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const child of group.children) {
    const position = (child as THREE.Mesh).geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      out.push(new THREE.Vector3().fromBufferAttribute(position, i).applyQuaternion(group.quaternion));
    }
  }
  return out;
}

describe('Square-1 meshes', () => {
  const { root, visuals } = buildVisuals();

  it('builds 18 pieces with a sticker on every outer face, and a core inside them', () => {
    expect(visuals).toHaveLength(18);
    for (const v of visuals) expect(v.stickerMaterials).toHaveLength(CELLS[v.piece].stickers.length);
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(
      8 * 3 + 8 * 2 + 2 * 3, // corners, edges, the middle's two halves
    );
    expect(root.getObjectByName('core')).toBeDefined();
    expect(CORE_RADIUS).toBeLessThan(1);
  });

  it('cannot be seen through along any gap', () => {
    new Square1Animator(visuals, Square1State.solved());
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const t = Math.tan((15 * Math.PI) / 180);
    const through = (from: [number, number, number], towards: [number, number, number]) => {
      ray.set(new THREE.Vector3(...from), new THREE.Vector3(...towards).normalize());
      return ray.intersectObject(root, true).length === 0;
    };
    for (let k = -8; k <= 8; k++) {
      const across = k / 10;
      // level with the gaps between the layers, from the front and from the right
      for (const y of [MIDDLE_HALF, -MIDDLE_HALF]) {
        expect(through([across, y, 5], [0, 0, -1]), `front ${across} ${y}`).toBe(false);
        expect(through([5, y, across], [-1, 0, 0]), `right ${across} ${y}`).toBe(false);
      }
      // down the slice, which runs from front-left to back-right on top
      expect(through([-across * t, 5, across], [0, -1, 0]), `slice ${across}`).toBe(false);
    }
  });

  it('keeps each piece in its own layer, and each half on its side of the slice, mid-move', () => {
    for (const position of [Square1State.solved(), run('(1,0) / (3,0) / (-3,-3) / (0,3) /'), run('/')]) {
      const animator = new Square1Animator(visuals, position.clone());
      const normal = new THREE.Vector3(...SLICE_AXIS);
      const goes = new Set(movingPieces(position, SLASH));
      animator.enqueue(SLASH, 100);
      for (let now = 0; now < 100; now += 13) {
        animator.update(now);
        for (const v of visuals) {
          const side = goes.has(v.piece) ? 1 : -1;
          // the middle's left half is never carried
          if (v.piece === MIDDLE_RIGHT) expect(side).toBe(1);
          expect(Math.min(...points(v.group).map((p) => side * p.dot(normal))), `piece ${v.piece} at ${now}`).toBeGreaterThan(0);
        }
      }
      animator.update(1000);
      expect(animator.busy).toBe(false);

      const turned = animator.visualState.clone();
      animator.enqueue({ kind: 'turn', top: 5, bottom: -2 }, 100);
      for (let now = 2000; now < 2100; now += 13) {
        animator.update(now);
        for (const v of visuals) {
          const ys = points(v.group).map((p) => p.y);
          if (turned.top.includes(v.piece)) expect(Math.min(...ys)).toBeGreaterThan(MIDDLE_HALF);
          else if (turned.bottom.includes(v.piece)) expect(Math.max(...ys)).toBeLessThan(-MIDDLE_HALF);
          else expect(Math.max(...ys.map(Math.abs))).toBeLessThan(MIDDLE_HALF);
        }
      }
    }
  });
});
