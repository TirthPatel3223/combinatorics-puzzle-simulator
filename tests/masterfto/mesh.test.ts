import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOK, MM } from '../../src/masterfto/config';
import { CORNERS, FACES, FACE_COUNT, type Part, moveAngle } from '../../src/masterfto/geometry';
import { invertSequence, parseSequence } from '../../src/masterfto/notation';
import { PIECES, STICKER_COUNT } from '../../src/masterfto/pieces';
import { MasterFtoAnimator } from '../../src/masterfto/render/animator';
import { DIMS, EDGE_FLAT, buildVisuals, onRimSide, stickerOutline } from '../../src/masterfto/render/meshes';
import { scrambleMoves, seeded } from '../../src/masterfto/scramble';
import { MasterFtoState } from '../../src/masterfto/state';
import { type Vec3, dot, length, sub } from '../../src/puzzle/vec';

const { visuals } = buildVisuals();
const bodyPoints = (id: number): THREE.Vector3[] => {
  const pos = (visuals[id].group.children[0] as THREE.Mesh).geometry.getAttribute('position');
  return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
};

function toSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return length(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
}

const lifted = (points: readonly Vec3[], n: Vec3): Vec3[] =>
  points.map((p) => sub(p, [n[0] * DIMS.lift, n[1] * DIMS.lift, n[2] * DIMS.lift]) as Vec3);

describe('stickers', () => {
  it('puts all 128 stickers on their pieces', () => {
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
  });

  it('keeps fitted margins on cut sides and outer edges', () => {
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const flat = lifted(stickerOutline(s)!.points, FACES[s.face].n);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % s.polygon.length];
          const margin = onRimSide(a, b, s.face) ? DIMS.rim : DIMS.margin;
          const closest = Math.min(...flat.map((p) => toSegment(p, a, b)));
          expect(closest / MM).toBeGreaterThan(margin / MM - 0.01);
          expect(closest / MM).toBeLessThan(margin / MM + 0.05);
        });
      }
    }
  });

  it('stays on the flat of the face, short of the rounded edges', () => {
    expect(DIMS.rim).toBeGreaterThan(EDGE_FLAT);
    const ray = new THREE.Raycaster();
    for (const v of visuals) {
      const body = v.group.children[0] as THREE.Mesh;
      for (const obj of v.group.children.slice(1) as THREE.Mesh[]) {
        const pos = obj.geometry.getAttribute('position');
        const n = new THREE.Vector3(...FACES.find((f) => `sticker-${f.name}` === obj.name)!.n);
        for (let i = 0; i < pos.count; i++) {
          const from = new THREE.Vector3().fromBufferAttribute(pos, i).addScaledVector(n, 1);
          ray.set(from, n.clone().negate());
          const hit = ray.intersectObject(body)[0];
          expect(hit, `${v.group.name} ${obj.name}`).toBeDefined();
          expect((hit.distance - 1) / MM).toBeCloseTo(LOOK.stickerLiftMm, 1);
        }
      }
    }
  });
});

describe('bodies', () => {
  it('rounds the vertices without reaching outside the octahedron', () => {
    const points = visuals.flatMap((_, id) => bodyPoints(id));
    CORNERS.forEach((c) => {
      const dir = new THREE.Vector3(...c).normalize();
      const top = Math.max(...points.map((p) => p.dot(dir)));
      expect(top).toBeLessThan(length(c) - DIMS.vertexRadius * 0.5);
      expect(top).toBeGreaterThan(length(c) - 2.5 * DIMS.vertexRadius);
    });
    for (const p of points) {
      for (const f of FACES) expect(p.dot(new THREE.Vector3(...f.n))).toBeLessThan(1 + 1e-6);
    }
  });

  it('keeps moving pieces apart from still pieces mid-turn for all move types', () => {
    const kinds: [number, number][] = [[1, 1], [1, 2], [2, 2]];
    const parts: Part[] = Array.from({ length: FACE_COUNT }, (_, face) =>
      kinds.map(([from, to]) => ({ face, from, to })),
    ).flat();
    for (const part of parts) {
      const axis = new THREE.Vector3(...FACES[part.face].n);
      const moving = new Set(MasterFtoState.solved().members(part));
      const span = (id: number, angle: number): [number, number] => {
        const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        const h = bodyPoints(id).map((p) => p.applyQuaternion(q).dot(axis));
        return [Math.min(...h), Math.max(...h)];
      };
      for (const t of [0.17, 0.5, 0.83]) {
        const spans = [...moving].map((id) => span(id, t * moveAngle({ ...part, k: 1 })));
        if (part.from === 2 && part.to === 2) {
          const low = Math.min(...spans.map((s) => s[0]));
          const high = Math.max(...spans.map((s) => s[1]));
          PIECES.forEach((_, id) => {
            if (moving.has(id)) return;
            const [a, b] = span(id, 0);
            expect(b < low || a > high, `${part.face} slice ${id}`).toBe(true);
          });
        } else {
          const low = Math.min(...spans.map((s) => s[0]));
          PIECES.forEach((_, id) => {
            if (moving.has(id)) return;
            const [, b] = span(id, 0);
            expect(b < low, `${part.face} ${part.from}-${part.to} ${id}`).toBe(true);
          });
        }
      }
    }
  });
});

describe('the animator', () => {
  it('plays a scramble and its inverse back to exact identity', () => {
    const state = MasterFtoState.solved();
    const animator = new MasterFtoAnimator(visuals, state);
    const moves = [...scrambleMoves(seeded(3)), ...parseSequence('Uw 2R')];
    for (const m of moves) animator.enqueue(m, 100, true);
    animator.update(0);
    animator.update(1e7);
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved()).toBe(false);
    for (const m of invertSequence(moves)) animator.enqueue(m, 100, true);
    animator.update(2e7);
    animator.update(3e7);
    expect(animator.busy).toBe(false);
    expect(animator.visualState.isSolved()).toBe(true);
    for (const v of visuals) expect(Math.abs(v.group.quaternion.w)).toBeCloseTo(1, 9);
  });
});
