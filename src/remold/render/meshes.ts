/** Three.js meshes of the pieces: plastic and stickers in one geometry, each with its own material. */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import { type Mat3, type Vec3, dot, length } from '../../puzzle/vec';
import { colourBall } from '../../render/colourBall';
import { loadManifoldKernel } from '../../render/manifold';
import { SILVER_STICKER } from '../../render/silver';
import type { RemoldId } from '../ids';
import type { Model } from '../model';
import { gap } from '../surface';
import { starMap, starUv } from './art';
import { type BuiltPiece, pieceBuilder } from './csg';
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
      worker.postMessage({ id: model.spec.id as RemoldId, pieces } satisfies BuildRequest);
    })));
    return out;
  } catch (e) {
    console.warn('Building the pieces without workers:', e);
    return buildHere(model, onProgress);
  } finally {
    for (const w of workers) w.terminate();
  }
}

/** An octahedron round the middle, each side in the colour of the piece straight above it. */
function octahedron(model: Model, r: number, palette: readonly THREE.Color[]): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(r);
  const at = g.getAttribute('position');
  const color = new Float32Array(3 * at.count);
  for (let i = 0; i < at.count; i += 3) {
    const out = [0, 1, 2].map((k) => at.getComponent(i, k) + at.getComponent(i + 1, k) + at.getComponent(i + 2, k)) as unknown as Vec3;
    const above = (c: Vec3) => dot(out, c) / length(c);
    const piece = model.pieces.reduce((a, b) => (above(b.center) > above(a.center) ? b : a));
    for (let k = 0; k < 3; k++) palette[piece.sites[0].color].toArray(color, 3 * (i + k));
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

export function buildVisuals(model: Model, built: readonly BuiltPiece[]): SceneAssets {
  const { look, colors, middle, core, body } = model.spec;
  const root = new THREE.Group();
  const size = STAGE_RADIUS / model.radius;
  root.scale.setScalar(size);
  if (middle) root.position.set(...middle).multiplyScalar(-size);
  const plastic = new THREE.Color(look.plastic);
  const palette = colors.map((c) => new THREE.Color(c));
  const bodyLook: THREE.MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85 };
  const stickerLook: THREE.MeshPhysicalMaterialParameters = look.silver ? SILVER_STICKER : look.metal ? { vertexColors: true, roughness: 0.34, metalness: 0.82, envMapIntensity: 1.25 } : { ...bodyLook };
  if (look.art) stickerLook.map = starMap();

  const visuals = built.map((b, id): PieceVisual => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
    const color = new Float32Array(b.positions.length);
    b.paint.forEach((c, i) => (c < 0 ? plastic : palette[c]).toArray(color, 3 * i));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    if (look.art) g.setAttribute('uv', new THREE.BufferAttribute(starUv(b.positions, model.pieces[id].center), 2));
    g.setIndex(new THREE.BufferAttribute(b.indices, 1));
    g.addGroup(0, b.stickersFrom, 0);
    if (b.stickersFrom < b.indices.length) g.addGroup(b.stickersFrom, b.indices.length - b.stickersFrom, 1);
    const mesh = new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial(bodyLook), new THREE.MeshPhysicalMaterial(stickerLook)]);
    mesh.userData.piece = id;
    root.add(mesh);
    return { id, mesh };
  });
  if (core && 'shape' in core) root.add(new THREE.Mesh(octahedron(model, core.r, palette), new THREE.MeshPhysicalMaterial(bodyLook)));
  else if (core && look.paint) root.add(colourBall(core.r, body.filter((f) => f.color >= 0).map((f) => ({ color: colors[f.color], depth: (p) => gap(f.s, p) - Math.max(0, ...(f.only ?? []).map(([s]) => gap(s, p))) })), body.some((f) => f.s.kind !== 'plane' || f.only), bodyLook));
  else if (core) root.add(new THREE.Mesh(new THREE.SphereGeometry(core.r, 64, 40), new THREE.MeshPhysicalMaterial({ ...bodyLook, vertexColors: false, color: core.color })));
  return { root, visuals };
}
