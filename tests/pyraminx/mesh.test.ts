import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOK, MM } from '../../src/pyraminx/config';
import { CORNERS, FACES, VERTICES, moveAngle } from '../../src/pyraminx/geometry';
import { PIECES, STICKER_COUNT } from '../../src/pyraminx/pieces';
import { DIMS, EDGE_FLAT, buildVisuals, onRimSide, stickerOutline } from '../../src/pyraminx/render/meshes';
import { PyraminxState } from '../../src/pyraminx/state';
import { type Vec3, dot, length, sub } from '../../src/puzzle/vec';

const { visuals } = buildVisuals();

/** Distance from p to the segment a-b. */
function toSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return length(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
}

const lifted = (points: readonly Vec3[], n: Vec3): Vec3[] =>
  points.map((p) => sub(p, [n[0] * DIMS.lift, n[1] * DIMS.lift, n[2] * DIMS.lift]) as Vec3);

describe('stickers', () => {
  it('puts every sticker on its piece', () => {
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
  });

  it('keeps one margin on every cut side and one along the outer edges', () => {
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
    for (const v of visuals) {
      const body = v.group.children[0] as THREE.Mesh;
      const ray = new THREE.Raycaster();
      for (const obj of v.group.children.slice(1) as THREE.Mesh[]) {
        const pos = obj.geometry.getAttribute('position');
        const face = FACES.find((f) => `sticker-${f.name}` === obj.name)!;
        const n = new THREE.Vector3(...face.n);
        for (let i = 0; i < pos.count; i++) {
          // straight down from just above each outline point, the body is right there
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
  it('rounds the vertices without cutting into the stickers', () => {
    const points = visuals.flatMap((v) => {
      const pos = (v.group.children[0] as THREE.Mesh).geometry.getAttribute('position');
      return Array.from({ length: pos.count }, (_, i) => [pos.getX(i), pos.getY(i), pos.getZ(i)] as Vec3);
    });
    CORNERS.forEach((c, i) => {
      const top = Math.max(...points.map((p) => dot(VERTICES[i].dir, p)));
      // the sharp vertex is at height 3; a ball of the vertex radius in that corner reaches 3 - 2r
      expect(top).toBeLessThan(length(c) - DIMS.vertexRadius);
      expect(top).toBeGreaterThan(length(c) - 2.6 * DIMS.vertexRadius);
    });
  });

  it('never reaches outside the tetrahedron', () => {
    for (const v of visuals) {
      const pos = (v.group.children[0] as THREE.Mesh).geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        for (const f of FACES) expect(f.n[0] * pos.getX(i) + f.n[1] * pos.getY(i) + f.n[2] * pos.getZ(i)).toBeLessThan(1 + 1e-6);
      }
    }
  });

  it('never collides part way through a turn: the carried pieces stay beyond the cut, the rest below', () => {
    for (const v of [0, 1, 2, 3]) {
      for (const tip of [false, true]) {
        const axis = new THREE.Vector3(...VERTICES[v].dir);
        const moving = new Set(PyraminxState.solved().members({ v, tip }));
        const heights = (id: number, angle: number) => {
          const pos = (visuals[id].group.children[0] as THREE.Mesh).geometry.getAttribute('position');
          const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
          return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyQuaternion(q).dot(axis));
        };
        const top = Math.max(...PIECES.flatMap((_, id) => (moving.has(id) ? [] : heights(id, 0))));
        for (const t of [0.17, 0.5, 0.83]) {
          const low = Math.min(...[...moving].flatMap((id) => heights(id, t * moveAngle({ v, tip, k: 1 }))));
          expect(low).toBeGreaterThan(top);
        }
      }
    }
  });
});
