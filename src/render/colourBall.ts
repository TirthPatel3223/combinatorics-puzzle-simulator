import * as THREE from 'three';
import { type OwnFace, colourThrough } from './through';

/** The fixed ball in the middle of a stickerless puzzle, in the colours of the faces above it. */
export function colourBall(radius: number, faces: readonly (Pick<OwnFace, 'depth'> & { readonly color: THREE.ColorRepresentation })[], curved = false, look: THREE.MeshPhysicalMaterialParameters = {}): THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> {
  const ball = new THREE.SphereGeometry(radius, 48, 32);
  const [positions, normals] = [ball.getAttribute('position').array, ball.getAttribute('normal').array];
  const m = colourThrough({ positions, normals, indices: ball.getIndex()!.array, paint: new Int8Array(positions.length / 3).fill(-1) }, faces.map((f, i) => ({ depth: f.depth, color: i })), curved);
  const palette = faces.map((f) => new THREE.Color(f.color));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.positions), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.normals), 3));
  const rgb = new Float32Array(m.positions.length);
  m.paint.forEach((c, i) => c >= 0 && palette[c].toArray(rgb, 3 * i));
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.setIndex(m.indices);
  return new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ roughness: 0.45, metalness: 0, specularIntensity: 0.4, envMapIntensity: 0.8, ...look, color: 0xffffff, vertexColors: true }));
}
