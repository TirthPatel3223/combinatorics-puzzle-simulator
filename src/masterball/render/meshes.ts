import * as THREE from 'three';
import { colourBall } from '../../render/colourBall';
import type { Mat3 } from '../../puzzle/vec';
import { COLORS, GEOMETRY } from '../config';
import { type PieceShape, pieceShape } from '../geometry';
import { LAYERS, PIECES, SEGMENTS, layerOf, pose, segmentOf, slotOf } from '../state';

/** Radius of the ball on the stage. */
export const STAGE_RADIUS = 1.62;

export type PieceMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
export interface SceneAssets {
  readonly root: THREE.Group;
  /** By piece. */
  readonly pieces: readonly PieceMesh[];
}

const LOOK: THREE.MeshPhysicalMaterialParameters = { roughness: 0.5, metalness: 0, specularIntensity: 0.4, clearcoat: 0.18, clearcoatRoughness: 0.4, envMapIntensity: 0.85 };

const m4 = new THREE.Matrix4();
export function settle(mesh: THREE.Object3D, m: Mat3): void {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  mesh.quaternion.setFromRotationMatrix(m4);
}

/** Pieces are made in segment 0 of the northern half; this turns one about the pole to segment `s`, or over to the south. */
function placed(shape: PieceShape, piece: number): THREE.BufferGeometry {
  const layer = layerOf(piece);
  const base = slotOf(layer < LAYERS / 2 ? layer : LAYERS - 1 - layer, 0);
  const color = new THREE.Color(COLORS[segmentOf(piece)].hex);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(shape.positions.slice(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(shape.normals.slice(), 3));
  const rgb = new Float32Array(shape.positions.length);
  shape.shade.forEach((light, i) => rgb.set([color.r * light, color.g * light, color.b * light], 3 * i));
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.setIndex(new THREE.BufferAttribute(shape.indices, 1));
  const m = pose(base, piece);
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return g.applyMatrix4(m4);
}

export function buildVisuals(capLatitude: number = GEOMETRY.capLatitude): SceneAssets {
  const root = new THREE.Group();
  root.scale.setScalar(STAGE_RADIUS);
  const shapes = [pieceShape(true, capLatitude), pieceShape(false, capLatitude)];
  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const mesh: PieceMesh = new THREE.Mesh(placed(shapes[layerOf(i) % (LAYERS - 1) ? 1 : 0], i), new THREE.MeshPhysicalMaterial({ ...LOOK, vertexColors: true }));
    mesh.userData.piece = i;
    root.add(mesh);
    return mesh;
  });
  // The inner ball shows as a hairline at the bottom of a groove, if at all. It has the colours of the segments above it, darkened like the grooves.
  const step = (2 * Math.PI) / SEGMENTS;
  const core = colourBall(
    GEOMETRY.core,
    COLORS.map(({ hex }, s) => ({ color: new THREE.Color(hex).multiplyScalar(0.25), depth: (p) => p[0] * Math.sin((s + 0.5) * step) + p[2] * Math.cos((s + 0.5) * step) })),
  );
  root.add(core);
  return { root, pieces };
}
