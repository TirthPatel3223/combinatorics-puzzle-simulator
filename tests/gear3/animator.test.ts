import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getGear3Spec } from '../../src/gear3/catalog';
import { buildGear3Model } from '../../src/gear3/model';
import { invertMove, parseAlgorithm } from '../../src/gear3/notation';
import { Gear3Animator } from '../../src/gear3/render/animator';
import type { Gear3Visual } from '../../src/gear3/render/meshes';
import { Gear3State } from '../../src/gear3/state';
import { MoveHistory } from '../../src/puzzle/history';
import type { Gear3Move } from '../../src/gear3/moves';

function dummyVisuals(model: ReturnType<typeof buildGear3Model>): Gear3Visual[] {
  return model.pieces.map((p) => ({
    pieceId: p.id,
    kind: p.kind,
    edgeIndex: p.edgeIndex,
    baseGroup: new THREE.Group(),
    cogGroup: p.kind === 'edge' && p.geared ? new THREE.Group() : null,
    bodyMaterials: [],
    stickerMaterials: [],
  }));
}

describe('Gear3Animator + MoveHistory', () => {
  const model = buildGear3Model(getGear3Spec('gear-cube'));

  it('plays moves, undoes back to solved, and redoes back to the exact scrambled state', () => {
    const visuals = dummyVisuals(model);
    const anim = new Gear3Animator(visuals, Gear3State.solved(model));
    const history = new MoveHistory<Gear3Move>(invertMove);

    const parsed = parseAlgorithm("R2 U2 F2' L4 D2'", model);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    let t = 0;
    for (const m of parsed.moves) {
      history.push(m);
      anim.enqueue(m, 100);
    }
    while (anim.busy) {
      t += 60;
      anim.update(t);
    }
    const afterPlay = anim.visualState.key();
    expect(anim.visualState.isSolved()).toBe(false);

    while (history.canUndo) {
      anim.enqueue(history.undo()!, 50);
      while (anim.busy) {
        t += 60;
        anim.update(t);
      }
    }
    expect(anim.visualState.isExactIdentity()).toBe(true);

    while (history.canRedo) {
      anim.enqueue(history.redo()!, 50);
      while (anim.busy) {
        t += 60;
        anim.update(t);
      }
    }
    expect(anim.visualState.key()).toBe(afterPlay);
  });

  it('previewAt(R2, 1.0) matches the exact post-R2 quaternion of every base and cog', () => {
    const visuals = dummyVisuals(model);
    const anim = new Gear3Animator(visuals, Gear3State.solved(model));
    anim.previewAt({ face: 'R', amount: 2 }, 1.0);
    const previewQuats = visuals.map((v) => ({
      base: v.baseGroup.quaternion.clone(),
      cog: v.cogGroup?.quaternion.clone() ?? null,
    }));

    const expected = Gear3State.solved(model);
    expected.apply({ face: 'R', amount: 2 });
    anim.reset(expected);

    for (let i = 0; i < visuals.length; i++) {
      const bDot = Math.abs(previewQuats[i].base.dot(visuals[i].baseGroup.quaternion));
      expect(bDot, `piece ${i} base quat`).toBeGreaterThan(1 - 1e-6);
      if (visuals[i].cogGroup && previewQuats[i].cog) {
        const cDot = Math.abs(previewQuats[i].cog!.dot(visuals[i].cogGroup!.quaternion));
        expect(cDot, `piece ${i} cog quat`).toBeGreaterThan(1 - 1e-6);
      }
    }
  });
});
