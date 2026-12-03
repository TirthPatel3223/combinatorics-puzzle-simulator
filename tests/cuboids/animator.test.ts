import { describe, expect, it } from 'vitest';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { boxCenter } from '../../src/cuboids/geometry';
import { buildCuboidModel } from '../../src/cuboids/model';
import { CuboidAnimator } from '../../src/cuboids/render/animator';
import { buildCuboidSceneAssets } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { CuboidState } from '../../src/cuboids/state';

describe('CuboidAnimator', () => {
  it('interpolates smoothly, snaps onto exact box centers, and rebinds cleanly across cuboid switches', () => {
    const m1 = buildCuboidModel(getCuboidSpec('3x5x7-extended'));
    const a1 = buildCuboidSceneAssets(m1, buildCuboidGeometry(m1, false));
    const anim = new CuboidAnimator(a1.visuals, CuboidState.solved(m1));

    let applied = 0;
    anim.onApplied = () => applied++;

    anim.enqueue({ token: 'R', amount: 1 }, 200);
    anim.enqueue({ token: 'U', amount: -1 }, 200);
    expect(anim.busy).toBe(true);

    // Mid-turn of R (t = 0.5)
    anim.update(0);
    anim.update(100);
    expect(applied).toBe(0);
    expect(anim.busy).toBe(true);

    // Finish R
    anim.update(220);
    expect(applied).toBe(1);
    expect(anim.visualState.isCuboidShape()).toBe(false);

    // Start & finish U'
    anim.update(230);
    anim.update(450);
    expect(applied).toBe(2);
    expect(anim.busy).toBe(false);

    // Verify every visual sits at its exact snapped box center.
    for (const v of a1.visuals) {
      const [cx, cy, cz] = boxCenter(anim.visualState.boxes[v.pieceId]);
      expect(v.group.position.x).toBeCloseTo(cx * m1.halfUnitScale, 5);
      expect(v.group.position.y).toBeCloseTo(cy * m1.halfUnitScale, 5);
      expect(v.group.position.z).toBeCloseTo(cz * m1.halfUnitScale, 5);
    }

    // Preview mid-turn and clear cleanly.
    anim.previewAt({ token: '3F', amount: 1 }, 0.5);
    anim.previewAt(null);

    // Switch seamlessly to 1×3×3 Super Floppy and verify rebind + disposal.
    a1.dispose();
    const m2 = buildCuboidModel(getCuboidSpec('1x3x3-super'));
    const a2 = buildCuboidSceneAssets(m2, buildCuboidGeometry(m2, false));
    anim.rebind(a2.visuals, CuboidState.solved(m2));
    expect(anim.busy).toBe(false);
    expect(anim.visualState.model.spec.id).toBe('1x3x3-super');
    anim.enqueue({ token: 'R', amount: 1 }, 100);
    anim.update(500);
    anim.update(650);
    expect(anim.visualState.isCuboidShape()).toBe(false);
    a2.dispose();
  });
});
