import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FACE_COLORS, LOOK, MM } from '../../src/petaminx/config';
import { FACES } from '../../src/petaminx/geometry';
import { PIECES, PIECE_COUNT, STICKER_COUNT } from '../../src/petaminx/pieces';
import {
  DIMS,
  EDGE_ROUND,
  FLAT_BORDER,
  PetaminxVisuals,
  RIM_MARGIN,
  onRimSide,
  stickerOutline,
} from '../../src/petaminx/render/meshes';
import { type Vec3, cross, dot, length, normalize, sub } from '../../src/puzzle/vec';

const visuals = new PetaminxVisuals();

/** Every body as it stands solved: the kind's geometry turned onto the piece. */
const bodies: THREE.Mesh[] = new Array(PIECE_COUNT);
for (const kind of visuals.kinds) {
  kind.kind.pieces.forEach((piece, i) => {
    const matrix = new THREE.Matrix4();
    kind.body.getMatrixAt(i, matrix);
    const mesh = new THREE.Mesh(kind.body.geometry.clone().applyMatrix4(matrix));
    mesh.updateMatrixWorld();
    bodies[piece] = mesh;
  });
}

/**
 * Sides of a cell's face shorter than this are skipped by the border checks. The only one is the middle
 * edge's tip: a flat some 3 mm long where the face's edge cuts off the triangle between the two fourth
 * cuts (config.ts CUTS). The sticker's sides close in before they reach it, so no border runs along
 * it. Every other side is longer than 5 mm (checked below).
 */
const SHORT = 3.5 * MM;
const sideLength = (a: Vec3, b: Vec3) => length(sub(b, a));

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
    expect(visuals.kinds.reduce((n, k) => n + k.stickers.reduce((m, s) => m + s.count, 0), 0)).toBe(STICKER_COUNT);
    expect(STICKER_COUNT).toBe(1212);
    // and the dark core that fills the middle
    expect(visuals.root.getObjectByName('core')).toBeDefined();
    // all of it in a few dozen draws: 18 bodies, their stickers, and the core
    expect(visuals.root.children.length).toBeLessThan(50);
  });

  it('colours every sticker as the face it lies on', () => {
    for (const { kind, stickers } of visuals.kinds) {
      kind.pieces.forEach((piece, i) => {
        const faces = stickers.map((mesh, s) => {
          const face = visuals.stickerColorFace(piece, s);
          const matrix = new THREE.Matrix4();
          mesh.getMatrixAt(i, matrix);
          // where the drawn sticker stands is on that face
          const v = new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), 0).applyMatrix4(matrix);
          expect(dot(FACES[face].n, [v.x, v.y, v.z])).toBeCloseTo(1 + DIMS.lift, 5);
          const colour = new THREE.Color();
          mesh.getColorAt(i, colour);
          expect(`#${colour.getHexString()}`).toBe(FACE_COLORS[face]);
          return face;
        });
        expect(faces.sort((a, b) => a - b)).toEqual(PIECES[piece].stickers.map((s) => s.face));
      });
    }
  });

  it('has one short side per middle-edge sticker, and none shorter than 5 mm elsewhere', () => {
    let short = 0;
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        s.polygon.forEach((a, i) => {
          const len = sideLength(a, s.polygon[(i + 1) % s.polygon.length]);
          if (len < SHORT) {
            short++;
            expect(piece.kind).toBe('edge');
            expect(onRimSide(a, s.polygon[(i + 1) % s.polygon.length], s.face)).toBe(true);
          } else expect(len / MM, piece.kind).toBeGreaterThan(5);
        });
      }
    }
    expect(short).toBe(60);
  });

  it('keeps the margin on every cut side, and the rounded-edge margin along the solid edges', () => {
    let rim = 0;
    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const outline = stickerOutline(s, piece.kind)!;
        const flat = lifted(outline.points, FACES[s.face].n);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % s.polygon.length];
          if (sideLength(a, b) < SHORT) return;
          const onRim = onRimSide(a, b, s.face);
          if (onRim) rim++;
          const margin = onRim ? RIM_MARGIN : DIMS.margin;
          const closest = Math.min(...flat.map((p) => toSegment(p, a, b)));
          expect(closest / MM).toBeGreaterThan(margin / MM - 0.01);
          // the outline reaches that border: no sticker is shrunk or off to one side
          expect(closest / MM).toBeLessThan(margin / MM + 0.05);
        });
      }
    }
    // along each face's 5 edges: 2 corner sides and 6 wing sides (the middle edge's short tip is skipped)
    expect(rim).toBe(12 * 5 * 8);
  });

  it('centres the centre stickers: their outline is a pentagon about the same middle as the cell face', () => {
    for (const piece of PIECES.filter((p) => p.kind === 'centre')) {
      const s = piece.stickers[0];
      const n = FACES[s.face].n;
      const flat = lifted(stickerOutline(s, piece.kind)!.points, n);
      const mean = (pts: readonly Vec3[]) =>
        pts.reduce<Vec3>((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length], [0, 0, 0]);
      const [a, b] = [mean(flat), mean(s.polygon)];
      expect(length(sub(a, b)) / MM).toBeLessThan(0.02);
    }
  });

  it('shows the same flat black border on all sides of all 1212 stickers', () => {
    const ray = new THREE.Raycaster();
    const borders: number[] = [];
    for (const [i, piece] of PIECES.entries()) {
      const body = bodies[i];
      for (const s of piece.stickers) {
        const n = FACES[s.face].n;
        const flat = lifted(stickerOutline(s, piece.kind)!.points, n);
        /** Is the body still flat (level with the face) under p? */
        const level = (p: Vec3) => {
          ray.set(new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(...n), 0.2), new THREE.Vector3(...n).negate());
          const hit = ray.intersectObject(body)[0];
          return !!hit && Math.abs(hit.distance - 0.2) < 0.002 * MM;
        };
        s.polygon.forEach((a, k) => {
          const b = s.polygon[(k + 1) % s.polygon.length];
          if (sideLength(a, b) < SHORT) return;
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
    expect(borders.length).toBeGreaterThan(4600);
    expect(Math.min(...borders)).toBeGreaterThan(FLAT_BORDER / MM - 0.06);
    expect(Math.max(...borders)).toBeLessThan(FLAT_BORDER / MM + 0.06);
  });

  it('rounds the solid edges far enough to leave that border beside them', () => {
    expect(EDGE_ROUND / MM).toBeCloseTo(LOOK.edgeRoundMm, 6);
    expect(RIM_MARGIN / MM).toBeCloseTo(LOOK.edgeRoundMm + FLAT_BORDER / MM, 6);
    expect(FLAT_BORDER / MM).toBeGreaterThan(0.18);
  });

  it('lies on the plastic: every sticker point is over its body', () => {
    const ray = new THREE.Raycaster();
    for (const [i, piece] of PIECES.entries()) {
      const body = bodies[i];
      for (const s of piece.stickers) {
        const n = new THREE.Vector3(...FACES[s.face].n);
        for (const p of stickerOutline(s, piece.kind)!.points) {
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
      const pos = bodies[i].geometry.getAttribute('position');
      let worst = -Infinity;
      for (let k = 0; k < pos.count; k++) {
        const v: Vec3 = [pos.getX(k), pos.getY(k), pos.getZ(k)];
        for (const f of piece.poly.faces) worst = Math.max(worst, dot(f.plane.n, v) - f.plane.d);
      }
      expect(worst).toBeLessThan(1e-6);
    });
  });

  it('are solid: every body keeps most of the volume of its cell', () => {
    PIECES.forEach((piece, i) => {
      const pos = bodies[i].geometry.getAttribute('position');
      const at = (k: number): Vec3 => [pos.getX(k), pos.getY(k), pos.getZ(k)];
      let volume = 0;
      for (let k = 0; k < pos.count; k += 3) {
        const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
        volume += dot(a, cross(b, c)) / 6;
      }
      expect(Math.abs(volume) / piece.poly.volume, `${piece.kind} ${i}`).toBeGreaterThan(0.75);
    });
  });
});
