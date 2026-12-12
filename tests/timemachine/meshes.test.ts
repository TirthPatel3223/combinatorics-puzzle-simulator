import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildVisuals, placeAll } from '../../src/timemachine/render/meshes';
import { TimeMachineState } from '../../src/timemachine/state';

describe('Time Machine meshes', () => {
  const { root, visuals } = buildVisuals();

  it('builds 8 corners and 72 ring sectors, every one with finite geometry', () => {
    expect(visuals.filter((v) => v.kind === 'corner')).toHaveLength(8);
    expect(visuals.filter((v) => v.kind === 'ring')).toHaveLength(72);
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const p = o.geometry.getAttribute('position');
      expect(p.count).toBeGreaterThan(2);
      for (const v of p.array) expect(Number.isFinite(v)).toBe(true);
    });
  });

  it('is stickered: coloured stickers on a black body, a sticker colour per face', () => {
    const colours = new Set<string>();
    for (const v of visuals) for (const m of v.stickerMaterials) colours.add(m.color.getHexString());
    expect(colours.size).toBe(6);
    expect(visuals[0].bodyMaterial.color.getHexString()).toBe('131315');
    // each corner has 3 hub quarters + 3 corner triangles, each sector a top and a rim sticker on one material
    expect(visuals[0].group.children.filter((c) => c.name.startsWith('sticker'))).toHaveLength(6);
    expect(visuals[8].group.children[0].children.filter((c) => c.name.startsWith('sticker'))).toHaveLength(2);
  });

  it('puts the solved wheels on the outside of the cube, no deeper than the cut and no higher than the wheel', () => {
    placeAll(visuals, TimeMachineState.solved());
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    expect(box.max.x).toBeGreaterThan(1.3);
    expect(box.max.x).toBeLessThan(1.4);
    expect(box.min.x).toBeCloseTo(-box.max.x, 2);
    expect(box.max.y).toBeCloseTo(box.max.x, 2);
  });
});
