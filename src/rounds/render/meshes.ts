import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import type { Model, Pose } from '../state';
import { buildParts } from './csg';
import type { BuiltPart } from './mesh';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
}
export interface SceneAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  /** Everything a pointer can hit. */
  readonly solids: readonly THREE.Mesh[];
}

const m4 = new THREE.Matrix4();
/** Puts a mesh where a pose says. */
export function settle(mesh: THREE.Object3D, { m, t }: Pose): void {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  mesh.quaternion.setFromRotationMatrix(m4);
  mesh.position.set(t[0], t[1], t[2]);
}

export const loadParts = (model: Model): Promise<BuiltPart[]> => baked('rounds', model.spec.id, () => buildParts(model.spec.id, () => loadManifoldKernel(wasmUrl)));

export function buildVisuals(model: Model, built: readonly BuiltPart[]): SceneAssets {
  const { colors, plastic, parts, radius, clear } = model.spec;
  const root = new THREE.Group();
  root.scale.setScalar(STAGE_RADIUS / radius);
  const inks = colors.map((c) => new THREE.Color(c));
  const bare = new THREE.Color(plastic);
  const meshes = built.map((b, k) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((c, i) => (c < 0 ? bare : inks[c]).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    const mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85 }));
    // How much of the light it keeps back: see-through sheets are drawn over everything else and hide nothing.
    const keeps = !clear ? 1 : k < parts.length ? clear.pieces : clear.fixed[k - parts.length];
    if (keeps < 1) Object.assign(mesh.material, { transparent: true, opacity: keeps, depthWrite: k < parts.length, roughness: 0.2, clearcoat: 0.6 });
    if (k >= parts.length && keeps < 1) mesh.renderOrder = 1;
    root.add(mesh);
    return mesh;
  });
  const visuals = parts.map((_, id) => {
    meshes[id].userData.piece = id;
    return { id, mesh: meshes[id] };
  });
  // Clear sheets lie over the pieces, but a click goes through them.
  return { root, visuals, solids: clear ? meshes.slice(0, parts.length) : meshes };
}
