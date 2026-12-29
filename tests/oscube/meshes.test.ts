import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FACE_COLORS, SHAPE, TIMING } from '../../src/oscube/config';
import { parseSequence } from '../../src/oscube/notation';
import { OsCubeAnimator } from '../../src/oscube/render/animator';
import { buildVisuals, placeAll } from '../../src/oscube/render/meshes';
import { cornerGeometry, stickerGeometry, tileGeometry, tileOutline } from '../../src/oscube/render/shapes';
import { OsCubeState } from '../../src/oscube/state';

/** Signed volume, and how many edges are not shared by exactly two triangles that run along it in opposite ways. */
function check(g: THREE.BufferGeometry): { volume: number; open: number } {
  const p = g.getAttribute('position');
  const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i);
  const key = (q: THREE.Vector3) => q.toArray().map((x) => Math.round(x * 1e5)).join();
  const edges = new Map<string, number>();
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const t = [v(i), v(i + 1), v(i + 2)];
    volume += t[0].dot(t[1].clone().cross(t[2])) / 6;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [key(t[k]), key(t[(k + 1) % 3])];
      if (a === b) continue;
      const [id, way] = a < b ? [`${a}|${b}`, 1] : [`${b}|${a}`, -1];
      edges.set(id, (edges.get(id) ?? 0) + way);
    }
  }
  return { volume, open: [...edges.values()].filter((n) => n !== 0).length };
}

describe('solids of the OS Cube', () => {
  it('are closed and have the right way out', () => {
    const tile = check(tileGeometry());
    expect(tile.open).toBe(0);
    const side = 1 - SHAPE.outer - SHAPE.inner;
    expect(tile.volume).toBeGreaterThan(side * side * SHAPE.tileThickness * 0.97);
    expect(tile.volume).toBeLessThan(side * side * SHAPE.tileThickness);
    const corner = check(cornerGeometry());
    expect(corner.open).toBe(0);
    // An eighth of the cube, less its rounding and three pockets.
    expect(corner.volume).toBeGreaterThan(0.9 - 3 * (tile.volume * 1.1));
    expect(corner.volume).toBeLessThan(1 - 3 * tile.volume);
  });

  it('have normals that point the way the surface does', () => {
    for (const g of [cornerGeometry(), tileGeometry(), stickerGeometry()]) {
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      const v = (a: typeof p, i: number) => new THREE.Vector3().fromBufferAttribute(a, i);
      let worst = 1;
      for (let i = 0; i < p.count; i += 3) {
        const face = v(p, i + 1).sub(v(p, i)).cross(v(p, i + 2).sub(v(p, i)));
        if (face.length() < 1e-7) continue;
        face.normalize();
        for (let k = 0; k < 3; k++) {
          expect(v(n, i + k).length()).toBeCloseTo(1, 4);
          worst = Math.min(worst, face.dot(v(n, i + k)));
        }
      }
      expect(worst).toBeGreaterThan(0.9);
    }
  });

  it('leave a tile room in its pocket, in and out, and keep the pockets of two faces apart', () => {
    expect(SHAPE.popOut).toBeLessThan(SHAPE.tileThickness);
    // The deepest point of a pocket stays outside the pocket of the face beside it.
    expect(1 - SHAPE.tileThickness - 0.003).toBeGreaterThan(1 - SHAPE.outer + SHAPE.clearance);
  });

  it('lets no light through the openings in the middle of the faces', () => {
    // Two corners curve away from their cut towards the middle. Where the ball ends, the slit between them is next to nothing.
    const { innerRadius: r, gap, core } = SHAPE;
    const slit = 2 * (gap + r - Math.sqrt(r * r - Math.max(0, gap + r - core) ** 2));
    expect(slit).toBeLessThan(0.002);
    // And the ball stays far from the pockets.
    expect(core).toBeLessThan(1 - SHAPE.tileThickness - 0.1);
  });

  it('leave the same rim round a sticker on every side of its tile', () => {
    const tile = tileOutline(0);
    const rim = tileOutline(SHAPE.stickerMargin).map(([x, y]) =>
      Math.min(...tile.map((a, i) => {
        const b = tile[(i + 1) % tile.length];
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      })));
    expect(Math.min(...rim)).toBeGreaterThan(SHAPE.stickerMargin * 0.97);
    expect(Math.max(...rim)).toBeLessThan(SHAPE.stickerMargin * 1.03);
  });
});

describe('the OS Cube in the scene', () => {
  const state = OsCubeState.solved();
  const visuals = buildVisuals(state.poles);
  const box = () => {
    visuals.root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(visuals.root);
  };

  it('has 8 corners with three stickers each, every colour on its own face', () => {
    expect(visuals.corners).toHaveLength(8);
    placeAll(visuals, state);
    visuals.root.updateMatrixWorld(true);
    const count = new Map<string, number>();
    const where = [['y', 1], ['y', -1], ['z', 1], ['z', -1], ['x', 1], ['x', -1]] as const;
    visuals.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.name !== 'sticker') return;
      const at = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      const face = where.findIndex(([axis, sign]) => at[axis] * sign > 0.99);
      const hex = `#${(o.material as THREE.MeshPhysicalMaterial).color.getHexString()}`;
      expect(hex).toBe(FACE_COLORS[face]);
      count.set(hex, (count.get(hex) ?? 0) + 1);
    });
    expect([...count.values()]).toEqual([4, 4, 4, 4, 4, 4]);
  });

  it('is a cube when solved, and stands out all round when solved the other way', () => {
    placeAll(visuals, state);
    expect(box().max.x).toBeCloseTo(1, 2);
    const s = OsCubeState.solved();
    for (const m of parseSequence('R U2 F2')) s.apply(m);
    placeAll(visuals, s);
    const b = box();
    for (const v of [...b.max.toArray(), ...b.min.toArray()]) expect(Math.abs(v)).toBeCloseTo(1 + SHAPE.popOut, 2);
  });

  it('plays a turn: tiles wait for the magnets to meet, then move, and end where the position has them', () => {
    const animator = new OsCubeAnimator(visuals, OsCubeState.solved());
    const [m] = parseSequence('R');
    const goal = OsCubeState.solved();
    goal.apply(m);
    const raised = goal.raised();
    expect(raised.some(Boolean)).toBe(true);
    const slid = () => visuals.corners.flatMap((c) => c.tiles.map((t) => t.group.position.length() / SHAPE.popOut));
    animator.enqueue(m, 100);
    animator.update(0);
    animator.update(100 * TIMING.popFrom - 1);
    expect(Math.max(...slid())).toBe(0);
    animator.update(85);
    slid().forEach((v, k) => (raised[k] ? expect(v).toBeGreaterThan(0.2) : expect(v).toBe(0)));
    expect(Math.max(...slid())).toBeLessThan(1);
    animator.update(100);
    slid().forEach((v, k) => expect(v).toBeCloseTo(raised[k] ? 1 : 0, 6));
    expect(animator.busy).toBe(false);
    expect(animator.visualState.key()).toBe(goal.key());
  });

  it('plays a whole sequence in one late frame', () => {
    const animator = new OsCubeAnimator(visuals, OsCubeState.solved());
    let applied = 0;
    animator.onApplied = () => applied++;
    for (const m of parseSequence("R' F' U2 L")) animator.enqueue(m, 50);
    animator.update(0);
    animator.update(10_000);
    expect(applied).toBe(4);
    expect(animator.remaining).toBe(0);
  });

  it('marks the twelve north poles when asked', () => {
    const marks = () => {
      const all: THREE.Object3D[] = [];
      visuals.root.traverse((o) => o.name === 'pole' && o.visible && all.push(o));
      return all.length;
    };
    expect(marks()).toBe(0);
    visuals.showPoles(true);
    expect(marks()).toBe(12);
    visuals.showPoles(false);
    expect(marks()).toBe(0);
  });
});
