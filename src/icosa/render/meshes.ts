/** Three.js meshes: one geometry a shape, shared by its pieces, with each piece's colours in its own colour attribute. */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mat3 } from '../../puzzle/vec';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import type { Model } from '../model';
import { flowerGeometry } from './flower';
import { type BuiltCore, type BuiltShape, buildCore, buildShapes } from './csg';

/** Radius of every puzzle on the stage. */
export const STAGE_RADIUS = 1.62;

export interface PieceVisual {
  readonly id: number;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
}

export interface FlowerVisual {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  readonly axis: THREE.Vector3;
}

export interface SceneAssets {
  readonly root: THREE.Group;
  readonly visuals: readonly PieceVisual[];
  /** By axis; empty where faces carry none. */
  readonly flowers: readonly FlowerVisual[];
}

const m4 = new THREE.Matrix4();
export function pieceQuaternion(m: Mat3, out = new THREE.Quaternion()): THREE.Quaternion {
  m4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return out.setFromRotationMatrix(m4);
}

export interface Built {
  readonly shapes: readonly BuiltShape[];
  readonly core: BuiltCore | null;
}

export async function loadBodies(model: Model): Promise<Built> {
  return baked('icosa', model.spec.id, async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return { shapes: buildShapes(wasm, model), core: buildCore(wasm, model) };
  });
}

const plasticMaterial = (extra: THREE.MeshPhysicalMaterialParameters) =>
  new THREE.MeshPhysicalMaterial({ roughness: 0.45, metalness: 0, specularIntensity: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 0.85, ...extra });

export function buildVisuals(model: Model, { shapes, core: hollow }: Built): SceneAssets {
  const { spec } = model;
  const root = new THREE.Group();
  root.scale.setScalar(STAGE_RADIUS / spec.solid.radius);
  const shared = shapes.map((s) => ({
    position: new THREE.BufferAttribute(s.positions, 3),
    normal: new THREE.BufferAttribute(s.normals, 3),
    index: new THREE.BufferAttribute(s.indices, 1),
  }));
  const plastic = new THREE.Color(spec.look.plastic);
  const knob = new THREE.Color(spec.knob?.color ?? spec.look.plastic);
  const palette = spec.colors.map((c) => new THREE.Color(c));
  const material = plasticMaterial({ vertexColors: true });
  const painted = new Map<string, THREE.BufferAttribute>();

  const visuals = model.pieces.map((piece, id) => {
    const s = shapes[piece.shape];
    const key = `${piece.shape}:${piece.colors.join()}`;
    let color = painted.get(key);
    if (!color) {
      const data = new Float32Array(s.positions.length);
      const fill = (from: number, to: number, c: THREE.Color) => {
        for (let i = from; i < to; i++) c.toArray(data, 3 * i);
      };
      fill(0, s.bodyVerts, model.shapes[piece.shape].knob ? knob : plastic);
      s.stickers.forEach(([from, to], k) => fill(from, to, palette[piece.colors[k]]));
      painted.set(key, (color = new THREE.BufferAttribute(data, 3)));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', shared[piece.shape].position);
    g.setAttribute('normal', shared[piece.shape].normal);
    g.setAttribute('color', color);
    g.setIndex(shared[piece.shape].index);
    const mesh = new THREE.Mesh(g, material.clone());
    mesh.userData.piece = id;
    root.add(mesh);
    return { id, mesh };
  });

  root.add(hollow ? shellOf(hollow, plastic) : solidCore(spec.core, plastic));
  const flowers = !model.flowers
    ? []
    : model.axes.map((x, i) => {
        const mesh = new THREE.Mesh(flowerGeometry(model, i), material.clone());
        mesh.userData.flower = i;
        root.add(mesh);
        return { mesh, axis: new THREE.Vector3(...x.a) };
      });
  return { root, visuals, flowers };
}

function solidCore(radius: number, color: THREE.Color): THREE.Object3D {
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), plasticMaterial({ color, roughness: 0.55 }));
  core.name = 'core';
  return core;
}

function shellOf({ positions, indices, screws }: BuiltCore, color: THREE.Color): THREE.Object3D {
  const core = new THREE.Group();
  core.name = 'core';
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  const flat = toCreasedNormals(g, Math.PI / 5);
  core.add(new THREE.Mesh(flat, plasticMaterial({ color, roughness: 0.55 })));
  const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 20), new THREE.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 0.85, roughness: 0.35 }), screws.length);
  const at = new THREE.Object3D();
  screws.forEach((p, i) => {
    at.position.set(p[0], p[1], p[2]);
    at.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), at.position.clone().normalize().negate());
    at.updateMatrix();
    heads.setMatrixAt(i, at.matrix);
  });
  core.add(heads);
  return core;
}
