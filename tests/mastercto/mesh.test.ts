import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { LOOK, MM } from '../../src/mastercto/config';
import { CORNERS, FACES, VERTICES, moveAngle } from '../../src/mastercto/geometry';
import { invertSequence, parseSequence } from '../../src/mastercto/notation';
import { PIECES, STICKER_COUNT } from '../../src/mastercto/pieces';
import { MasterCtoAnimator } from '../../src/mastercto/render/animator';
import { DIMS, EDGE_FLAT, buildVisuals, onRimSide, stickerOutline } from '../../src/mastercto/render/meshes';
import { scrambleMoves, seeded } from '../../src/mastercto/scramble';
import { MasterCtoState } from '../../src/mastercto/state';
import { type Mat3, type Vec3, dot, length, sub } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: ManifoldToplevel;
const { visuals } = buildVisuals();

beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 60_000);

const bodyPoints = (id: number): THREE.Vector3[] => {
  const pos = (visuals[id].group.children[0] as THREE.Mesh).geometry.getAttribute('position');
  return Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
};

function bufferGeoToManifold(geo: THREE.BufferGeometry): Manifold {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const vertMap = new Map<string, number>();
  const vertProps: number[] = [];
  const triVerts: number[] = [];
  const getVert = (vi: number): number => {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    const cur = vertMap.get(key);
    if (cur !== undefined) return cur;
    const id = vertProps.length / 3;
    vertProps.push(x, y, z);
    vertMap.set(key, id);
    return id;
  };
  for (let t = 0; t < triCount; t++) {
    const a = getVert(idx ? idx.getX(t * 3) : t * 3);
    const b = getVert(idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    const c = getVert(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    if (a !== b && b !== c && c !== a) triVerts.push(a, b, c);
  }
  const mesh = new wasm.Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vertProps),
    triVerts: new Uint32Array(triVerts),
  });
  mesh.merge();
  return new wasm.Manifold(mesh);
}

const toMat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

function toSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / dot(ab, ab)));
  return length(sub(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
}

const lifted = (points: readonly Vec3[], n: Vec3): Vec3[] =>
  points.map((p) => sub(p, [n[0] * DIMS.lift, n[1] * DIMS.lift, n[2] * DIMS.lift]) as Vec3);

describe('Master CTO tiles and rim clearance', () => {
  it('places all 128 tiles within fitted margins and rim clearance', () => {
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
    expect(DIMS.rim).toBeGreaterThan(EDGE_FLAT);

    for (const piece of PIECES) {
      for (const s of piece.stickers) {
        const flat = lifted(stickerOutline(s)!.points, FACES[s.face].n);
        s.polygon.forEach((a, i) => {
          const b = s.polygon[(i + 1) % s.polygon.length];
          const margin = onRimSide(a, b, s.face) ? DIMS.rim : DIMS.margin;
          const closest = Math.min(...flat.map((p) => toSegment(p, a, b)));
          expect(closest / MM).toBeGreaterThan(margin / MM - 0.01);
          expect(closest / MM).toBeLessThan(margin / MM + 0.06);
        });
      }
    }
  });

  it('keeps every tile vertex strictly on its piece flat face (zero overhang)', () => {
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

describe('Master CTO manifold bodies and overlap checks', () => {
  it('builds closed single-component solids bounded by the rounded octahedron', () => {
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

    scoped((keep) => {
      for (let i = 0; i < visuals.length; i++) {
        const m = keep(bufferGeoToManifold((visuals[i].group.children[0] as THREE.Mesh).geometry));
        const parts = m.decompose().map(keep);
        expect(parts.length, `piece ${i} (${PIECES[i].kind})`).toBe(1);
        const mesh = parts[0].getMesh();
        const verts = mesh.vertProperties.length / mesh.numProp;
        const tris = mesh.triVerts.length / 3;
        expect(verts - tris / 2, `piece ${i} Euler`).toBe(2);
        expect(m.volume()).toBeGreaterThan(0);
        expect(m.volume()).toBeLessThan(PIECES[i].poly.volume);
      }
    });
  });

  it('has < 0.01 mm^3 solid overlap at rest and mid-turn for u, U, Uw, 2U, 3U and 4U', () => {
    const ALLOWED_UNITS3 = 0.01 * MM ** 3;
    scoped((keep) => {
      const protos = visuals.map((v) => keep(bufferGeoToManifold((v.group.children[0] as THREE.Mesh).geometry)));
      const overlapOf = (solids: Manifold[]) =>
        solids.reduce((sum, s) => sum + s.volume(), 0) - keep(wasm.Manifold.union(solids)).volume();

      expect(overlapOf(protos)).toBeLessThan(ALLOWED_UNITS3);

      const st = MasterCtoState.solved();
      for (const layer of [[1, 1], [1, 2], [1, 3], [2, 2], [3, 3], [4, 4]] as const) {
        const part = { v: 0, from: layer[0], to: layer[1] };
        const moving = new Set(st.members(part));
        const axis = new THREE.Vector3(...VERTICES[part.v].dir);
        for (const t of [0.17, 0.5, 0.83]) {
          const rot = new THREE.Matrix4().makeRotationAxis(axis, t * moveAngle({ ...part, k: 1 }));
          const solids = protos.map((proto, id) => {
            const base = toMat4(st.pose(id));
            if (!moving.has(id)) return keep(proto.transform(base));
            const m = new THREE.Matrix4().fromArray(base as unknown as number[]).premultiply(rot);
            return keep(proto.transform(m.elements as unknown as Mat4));
          });
          expect(overlapOf(solids), `layer ${layer[0]}-${layer[1]} t=${t}`).toBeLessThan(ALLOWED_UNITS3);
        }
      }
    });
  }, 90_000);
});

describe('Master CTO animator', () => {
  it('plays a scramble + sequence and its inverse back to exact identity', () => {
    const state = MasterCtoState.solved();
    const animator = new MasterCtoAnimator(visuals, state);
    const moves = [...scrambleMoves(seeded(7)), ...parseSequence('3U R Uw')];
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
