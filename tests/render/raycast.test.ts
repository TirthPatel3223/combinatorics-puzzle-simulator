import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { quickRaycasts } from '../../src/render/raycast';

/** Hits of many rays through a few awkward meshes. */
function hits(): unknown[] {
  const loose = new THREE.TorusKnotGeometry(0.7, 0.25, 60, 9).toNonIndexed();
  const grouped = new THREE.BoxGeometry(1, 1.4, 0.6, 3, 2, 2);
  const cut = new THREE.SphereGeometry(0.8, 14, 9);
  cut.setDrawRange(30, 150);
  const plain = () => new THREE.MeshBasicMaterial();
  const meshes: THREE.Mesh[] = [
    new THREE.Mesh(loose, plain()),
    new THREE.Mesh(grouped, [plain(), new THREE.MeshBasicMaterial({ side: THREE.BackSide }), plain(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), plain(), plain()]),
    new THREE.Mesh(cut, plain()),
    new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.4, 1), plain(), 3),
  ];
  meshes.forEach((m, i) => {
    m.position.set(i * 0.4 - 0.6, 0.2 * i, -0.3 * i);
    m.rotation.set(i, 0.4, 0.2 * i);
    m.scale.setScalar(1 + 0.2 * i);
    m.updateMatrixWorld();
  });
  const many = meshes[3] as THREE.InstancedMesh;
  for (let i = 0; i < 3; i++) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 0.5 - 0.5, 0, 0));
  const ray = new THREE.Raycaster();
  const out: unknown[] = [];
  for (let i = 0; i < 400; i++) {
    const [a, b] = [i * 2.399963, Math.acos(1 - (2 * (i + 0.5)) / 400)];
    const from = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)).multiplyScalar(6);
    ray.set(from, new THREE.Vector3(0.3 * Math.sin(3 * i), 0.3 * Math.cos(5 * i), 0).sub(from).normalize());
    out.push(ray.intersectObjects(meshes, false).map((h) => [meshes.indexOf(h.object as THREE.Mesh), h.faceIndex, h.instanceId, h.distance, h.point.toArray(), h.face?.materialIndex, h.uv?.toArray()]));
  }
  return out;
}

describe('quick raycasts', () => {
  it('report exactly what three.js reports', () => {
    const before = hits();
    expect(before.flat().length).toBeGreaterThan(500);
    quickRaycasts();
    expect(hits()).toEqual(before);
  });
});
