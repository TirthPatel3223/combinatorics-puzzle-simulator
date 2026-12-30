/** Three.js meshes of the pieces: plastic and stickers in one geometry, each with its own material. */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { colourBall } from '../../render/colourBall';
import { loadManifoldKernel } from '../../render/manifold';
import { SILVER_STICKER } from '../../render/silver';
import type { GridModId } from '../ids';
import type { Model } from '../model';
import { gap } from '../surface';
import { pieceBuilder } from './csg';
import type { BuiltPiece } from './rounded';
import type { BuildReply, BuildRequest } from './worker';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial[]>;
}

export interface SceneAssets {
  /** The mechanism's frame: its centre lies off the middle of the stage on the shifted puzzles. */
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  /** Draws see-through pieces from the farthest to the nearest. */
  readonly sort?: (camera: THREE.Camera) => void;
}

const m4 = new THREE.Matrix4();
export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

/** Builds the pieces here, and lets the page draw a frame now and then. */
async function buildHere(model: Model, onProgress: (share: number) => void): Promise<BuiltPiece[]> {
  const wasm = await loadManifoldKernel(wasmUrl);
  const out: BuiltPiece[] = [];
  let since = performance.now();
  for (const piece of pieceBuilder(wasm, model, model.pieces)) {
    out.push(piece);
    if (performance.now() - since < 60) continue;
    onProgress(out.length / model.pieces.length);
    await new Promise((done) => setTimeout(done));
    since = performance.now();
  }
  return out;
}

/** Builds the pieces in a few workers, each every n-th piece: the largest puzzles take half a minute for one alone. */
export async function loadPieces(model: Model, onProgress: (share: number) => void = () => {}): Promise<BuiltPiece[]> {
  const total = model.pieces.length;
  const count = Math.min(total, Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)));
  const workers: Worker[] = [];
  try {
    const out: BuiltPiece[] = Array(total);
    let done = 0;
    await Promise.all(Array.from({ length: count }, (_, k) => new Promise<void>((resolve, reject) => {
      const pieces = Array.from({ length: Math.ceil((total - k) / count) }, (_, i) => k + i * count);
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      workers.push(worker);
      let left = pieces.length;
      worker.onerror = (e) => reject(new Error(e.message));
      worker.onmessage = ({ data }: MessageEvent<BuildReply>) => {
        out[data.piece] = data.built;
        onProgress(++done / total);
        if (!--left) resolve();
      };
      worker.postMessage({ id: model.spec.id as GridModId, pieces } satisfies BuildRequest);
    })));
    return out;
  } catch (e) {
    console.warn('Building the pieces without workers:', e);
    return buildHere(model, onProgress);
  } finally {
    for (const w of workers) w.terminate();
  }
}

export function buildVisuals(model: Model, built: readonly BuiltPiece[]): SceneAssets {
  const { look, colors, middle, bodies } = model.spec;
  const root = new THREE.Group();
  const size = STAGE_RADIUS / model.radius;
  root.scale.setScalar(size);
  root.position.set(...middle).multiplyScalar(-size);
  const plastic = new THREE.Color(look.plastic);
  const palette = colors.map((c) => new THREE.Color(c));
  const bodyLook: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85 };
  const stickerLook: THREE.MeshPhysicalMaterialParameters = look.silver ? SILVER_STICKER : look.metal ? { vertexColors: true, roughness: 0.34, metalness: 0.82, envMapIntensity: 1.25 } : { ...bodyLook };
  const clear: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, transparent: true, opacity: 0.24, depthWrite: false, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5 };

  const visuals = built.map((b, id): PieceVisual => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const own = bodies[model.pieces[id].block.body];
    const base = own.plastic ? new THREE.Color(own.plastic) : plastic;
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((c, i) => (c < 0 ? base : palette[c]).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    g.addGroup(0, b.stickersFrom, 0);
    if (b.stickersFrom < b.indices.length) g.addGroup(b.stickersFrom, b.indices.length - b.stickersFrom, 1);
    const seen: THREE.MeshPhysicalMaterialParameters = typeof own.clear === 'number' ? { ...clear, opacity: own.clear, side: THREE.DoubleSide } : own.clear ? clear : bodyLook;
    const mesh = new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial(seen), new THREE.MeshPhysicalMaterial(stickerLook)]);
    mesh.userData.piece = id;
    root.add(mesh);
    return { id, mesh };
  });
  // Fills the inside, a hair smaller than the innermost cuts leave room for.
  if (look.core) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(model.core - 0.01, 64, 40), new THREE.MeshPhysicalMaterial({ ...clear, vertexColors: false, color: look.core, opacity: 0.5 }));
    ball.renderOrder = -1;
    root.add(ball);
  } else if (model.core > 0.05) {
    const bare = bodies.find((x) => (x.skin ?? look.skin) === 'paint');
    root.add(bare && (bare.skin || look.border === 0)
      ? colourBall(model.core - 0.01, bare.faces.map((f) => ({ color: colors[f.color], depth: (p) => gap(f.s, p) })), bare.faces.some((f) => f.s.kind !== 'plane'), bodyLook)
      : new THREE.Mesh(new THREE.SphereGeometry(model.core - 0.01, 64, 40), new THREE.MeshPhysicalMaterial({ ...bodyLook, vertexColors: false, color: bodies.every((x) => x.clear) ? bodies[0].plastic : bodies.some((x) => x.clear) ? '#1c1f24' : look.plastic })));
  }
  const glass = visuals.filter(({ id }) => typeof bodies[model.pieces[id].block.body].clear === 'number');
  if (!glass.length) return { root, visuals };
  const [eye, at] = [new THREE.Vector3(), new THREE.Vector3()];
  const sort = (camera: THREE.Camera) => {
    root.worldToLocal(camera.getWorldPosition(eye));
    const far = glass.map((v) => ({ v, d: at.set(...model.pieces[v.id].center).applyQuaternion(v.mesh.quaternion).distanceToSquared(eye) }));
    far.sort((a, b) => b.d - a.d).forEach(({ v }, i) => (v.mesh.renderOrder = i));
  };
  return { root, visuals, sort };
}
