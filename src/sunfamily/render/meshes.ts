/**
 * Scene objects. Every piece is a group holding its shape's body and stickers, the Sunminx's own
 * (src/sunminx/render/csg.ts); the group's rotation and position are the piece's pose. Geometry is
 * built once per shape and materials once per colour.
 */

import type { ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { CUT_DISTANCE } from '../../sunminx/config';
import { BALL_RADIUS } from '../../sunminx/geometry';
import { type ShapeMesh, buildShape } from '../../sunminx/render/csg';
import { stickerGeometry } from '../../sunminx/render/meshes';
import { LOOK, MM } from '../config';
import { SHAPES } from '../pieces';
import type { Model, Pose } from '../state';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
}

export type Highlight = 'none' | 'moving' | 'blocking';

function bodyGeometry(mesh: ShapeMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.body.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mesh.body.normals, 3));
  g.setIndex(new THREE.BufferAttribute(mesh.body.indices, 1));
  g.computeBoundingSphere();
  return g;
}

const MOVING = new THREE.Color('#60a5fa');
const BLOCKING = new THREE.Color('#f87171');

/** One material per colour and per highlight. */
function paint(color: string, roughness: number, specular: number, sticker: boolean): Record<Highlight, THREE.MeshPhysicalMaterial> {
  const make = (glow: THREE.Color | null) => {
    const m = new THREE.MeshPhysicalMaterial({
      color,
      roughness,
      metalness: 0,
      specularIntensity: specular,
      clearcoat: sticker ? 0.25 : 0.3,
      clearcoatRoughness: sticker ? 0.3 : 0.25,
      envMapIntensity: sticker ? 1 : 0.7,
      ...(sticker ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 } : {}),
    });
    if (glow) {
      m.emissive.copy(sticker ? m.color : glow);
      if (sticker) m.emissive.lerp(glow, 0.45);
      m.emissiveIntensity = sticker ? 0.3 : 0.55;
    }
    return m;
  };
  return { none: make(null), moving: make(MOVING), blocking: make(BLOCKING) };
}

export interface Visuals {
  readonly root: THREE.Group;
  readonly pieces: readonly PieceVisual[];
  setHighlight(piece: number, h: Highlight): void;
}

export const buildShapes = (wasm: ManifoldToplevel): ShapeMesh[] => SHAPES.map((_, s) => buildShape(wasm, s));

export function buildVisuals(meshes: readonly ShapeMesh[], model: Model): Visuals {
  const root = new THREE.Group();
  root.name = model.spec.id;
  const PIECES = model.pieces;
  const { faces } = model.spec;
  // Matte vinyl and black ABS, as on the other puzzles in the app.
  const body = paint(LOOK.bodyColor, 0.42, 0.35, false);
  const colours = faces.map((f) => paint(f.color, 0.45, 0.5, true));

  const bodies = meshes.map(bodyGeometry);
  const stickers = meshes.map((m) => m.stickers.map((k) => stickerGeometry(k.face, k.outline)));

  const pieces = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${SHAPES[piece.shape].name}`;
    group.userData.piece = id;
    group.add(new THREE.Mesh(bodies[piece.shape], body.none));
    stickers[piece.shape].forEach((geometry, i) => {
      const mesh = new THREE.Mesh(geometry, colours[piece.colors[i]].none);
      mesh.name = `sticker-${faces[piece.colors[i]].name}`;
      group.add(mesh);
    });
    root.add(group);
    return { piece: id, group };
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(Math.min(...model.geometry.faces.map((f) => f.distance)) - 1 + CUT_DISTANCE - BALL_RADIUS - 0.3 * MM, 48, 32),
    body.none,
  );
  core.name = 'core';
  root.add(core);

  return {
    root,
    pieces,
    setHighlight(id, h) {
      const { colors } = PIECES[id];
      pieces[id].group.children.forEach((child, i) => {
        (child as THREE.Mesh).material = i === 0 ? body[h] : colours[colors[i - 1]][h];
      });
    },
  };
}

const M4 = new THREE.Matrix4();

export const quaternionOf = (m: Mat3): THREE.Quaternion => {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return new THREE.Quaternion().setFromRotationMatrix(M4);
};

/** Put a piece's group into a pose. */
export function orient(group: THREE.Group, pose: Pose): void {
  group.quaternion.copy(quaternionOf(pose.m));
  group.position.set(pose.t[0], pose.t[1], pose.t[2]);
}
