import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LOOK, MM } from '../../src/dayan7skewb/config';
import { PIECES, STICKER_COUNT } from '../../src/dayan7skewb/pieces';
import { DIMS, EDGE_ROUND, FLAT_BORDER, buildVisuals, stickerOutline } from '../../src/dayan7skewb/render/meshes';
import { FACE_NORMALS } from '../../src/puzzle/pieces';
import { type Vec3, cross, dot, length, normalize, sub } from '../../src/puzzle/vec';

const { visuals } = buildVisuals();

/** Distance from p to the segment a-b. */
function toSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return length(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
}

const onCubeEdge = (a: Vec3, b: Vec3) =>
  [0, 1, 2].filter((k) => Math.abs(Math.abs(a[k]) - 1) < 1e-6 && Math.abs(a[k] - b[k]) < 1e-6).length === 2;

describe('stickers', () => {
  it('puts every sticker on its piece', () => {
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
  });

  it('keeps the same black border on every cut side, and a wider one along the cube edges', () => {
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const { points } = stickerOutline(s)!;
        const n = FACE_NORMALS[s.face];
        const flat = points.map((p) => sub(p, [n[0] * DIMS.lift, n[1] * DIMS.lift, n[2] * DIMS.lift]) as Vec3);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % s.polygon.length];
          const margin = (onCubeEdge(a, b) ? LOOK.stickerEdgeMarginMm : LOOK.stickerMarginMm) * MM;
          const closest = Math.min(...flat.map((p) => toSegment(p, a, b)));
          expect(closest / MM).toBeGreaterThan(margin / MM - 0.01);
          // the outline reaches that border: no sticker is shrunk or off to one side
          expect(closest / MM).toBeLessThan(margin / MM + 0.05);
        });
      }
    }
  });

  it('centres every sticker in its cell: mirror-image sides are equally far away', () => {
    const middle = (pts: readonly Vec3[], axis: number) =>
      (Math.max(...pts.map((p) => p[axis])) + Math.min(...pts.map((p) => p[axis]))) / 2;
    for (const piece of PIECES.filter((p) => p.kind === 'centre' || p.kind === 'bar')) {
      const s = piece.stickers[0];
      const { points } = stickerOutline(s)!;
      for (const axis of [0, 1, 2]) {
        expect((middle(points, axis) - middle(s.polygon, axis) - FACE_NORMALS[s.face][axis] * DIMS.lift) / MM).toBeCloseTo(0, 6);
      }
    }
  });

  it('shows the same flat black border on all sides of all 150 stickers, the triangles included', () => {
    const ray = new THREE.Raycaster();
    const borders: number[] = [];
    for (const [i, piece] of PIECES.entries()) {
      const body = visuals[i].group.children[0] as THREE.Mesh;
      for (const s of piece.stickers) {
        const n = FACE_NORMALS[s.face];
        const flat = stickerOutline(s)!.points.map(
          (p) => sub(p, [n[0] * DIMS.lift, n[1] * DIMS.lift, n[2] * DIMS.lift]) as Vec3,
        );
        /** Is the body still flat (level with the cube face) under p? */
        const level = (p: Vec3) => {
          ray.set(new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(...n), 0.2), new THREE.Vector3(...n).negate());
          const hit = ray.intersectObject(body)[0];
          return !!hit && Math.abs(hit.distance - 0.2) < 0.002 * MM;
        };
        s.polygon.forEach((a, k) => {
          const b = s.polygon[(k + 1) % s.polygon.length];
          const along = normalize(sub(b, a));
          const out = cross(along, n); // away from the cell: its polygon runs counter-clockwise
          // the straight stretch of the sticker's outline that runs along this side
          const reach = Math.max(...flat.map((p) => dot(sub(p, a), out)));
          const edge = flat.filter((p) => dot(sub(p, a), out) > reach - 1e-6);
          const from = edge.reduce<Vec3>((m, p) => [m[0] + p[0] / edge.length, m[1] + p[1] / edge.length, m[2] + p[2] / edge.length], [0, 0, 0]);
          let lo = 0;
          let hi = 3 * MM;
          for (let step = 0; step < 20; step++) {
            const mid = (lo + hi) / 2;
            if (level([from[0] + out[0] * mid, from[1] + out[1] * mid, from[2] + out[2] * mid])) lo = mid;
            else hi = mid;
          }
          borders.push(lo / MM);
        });
      }
    }
    expect(borders.length).toBeGreaterThan(500);
    expect(Math.min(...borders)).toBeGreaterThan(FLAT_BORDER / MM - 0.06);
    expect(Math.max(...borders)).toBeLessThan(FLAT_BORDER / MM + 0.06);
  });

  it('rounds the cube edges far enough to leave that border beside them', () => {
    expect(EDGE_ROUND / MM).toBeCloseTo(LOOK.stickerEdgeMarginMm - FLAT_BORDER / MM, 6);
    expect(FLAT_BORDER / MM).toBeGreaterThan(0.2);
  });

  it('lies on the plastic: every sticker point is over its body', () => {
    const ray = new THREE.Raycaster();
    for (const [i, piece] of PIECES.entries()) {
      const body = visuals[i].group.children[0] as THREE.Mesh;
      for (const s of piece.stickers) {
        const n = new THREE.Vector3(...FACE_NORMALS[s.face]);
        for (const p of stickerOutline(s)!.points) {
          ray.set(new THREE.Vector3(...p).addScaledVector(n, 0.2), n.clone().negate());
          const hit = ray.intersectObject(body)[0];
          expect(hit, `${piece.kind} ${i}`).toBeDefined();
          // within a hair of the face: not hanging over a bevel
          expect((hit.distance - 0.2 - DIMS.lift) / MM).toBeLessThan(0.05);
        }
      }
    }
  });
});

describe('bodies', () => {
  it('stay inside their cells, so turning layers cannot collide', () => {
    PIECES.forEach((piece, i) => {
      const pos = (visuals[i].group.children[0] as THREE.Mesh).geometry.getAttribute('position');
      let worst = -Infinity;
      for (let k = 0; k < pos.count; k++) {
        const v: Vec3 = [pos.getX(k), pos.getY(k), pos.getZ(k)];
        for (const f of piece.poly.faces) worst = Math.max(worst, dot(f.plane.n, v) - f.plane.d);
      }
      expect(worst).toBeLessThan(1e-6);
    });
  });

  it('are solid: every body has the volume of its cell less the gaps and bevels', () => {
    PIECES.forEach((piece, i) => {
      const pos = (visuals[i].group.children[0] as THREE.Mesh).geometry.getAttribute('position');
      const at = (k: number): Vec3 => [pos.getX(k), pos.getY(k), pos.getZ(k)];
      let volume = 0;
      for (let k = 0; k < pos.count; k += 3) {
        const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
        volume += dot(a, cross(b, c)) / 6;
        expect(length(normalize(cross(sub(b, a), sub(c, a))))).toBeGreaterThan(0);
      }
      // the tips are tiny pyramids, so the same gaps take a bigger share of them
      expect(Math.abs(volume) / piece.poly.volume).toBeGreaterThan(piece.kind === 'tip' ? 0.7 : 0.8);
    });
  });
});
