/**
 * Scene objects. The puzzle has 962 pieces and 972 stickers, too many to draw one by one, but the pieces of a
 * kind are copies of one another (pieces.ts). So each kind has one body geometry and one geometry per
 * sticker, built for its first piece (csg.ts) and drawn once per piece with that piece's placement
 * (instancing): a piece stands at pose · home, and its sticker colours are the faces its home carries the
 * first piece's stickers to.
 */

import * as THREE from 'three';
import { type Mat3, mat3Vec } from '../../puzzle/vec';
import { buildVinylStickerGeometry } from '../../render/vinylSticker';
import { CORE_RADIUS, FACE_COLORS, LOOK, MM } from '../config';
import { FACES, GROUP, faceOfPoint } from '../geometry';
import { KINDS, PIECES, PIECE_COUNT, type Kind, type PieceKind } from '../pieces';
import type { BuiltShape } from './csg';

function bodyGeometry(shape: BuiltShape): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(shape.body.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(shape.body.normals, 3));
  g.setIndex(new THREE.BufferAttribute(shape.body.indices, 1));
  return g;
}

const M4 = new THREE.Matrix4();

/** The quaternion of a rotation of the group. */
export function rotationQuaternion(m: Mat3, q = new THREE.Quaternion()): THREE.Quaternion {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  return q.setFromRotationMatrix(M4);
}

/** The instanced meshes of one kind of piece: instance i of each is piece kind.pieces[i]. */
export interface KindVisual {
  readonly kind: Kind;
  readonly body: THREE.InstancedMesh;
  /** One per sticker of the kind's first piece. */
  readonly stickers: readonly THREE.InstancedMesh[];
}

const MOVING_BODY = new THREE.Color('#2f66ad');
const MOVING_TINT = new THREE.Color('#60a5fa');

const bodyMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#ffffff', // the instance colour is the plastic's
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });

/** Matte vinyl, as on the other puzzles in the app. */
const stickerMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: '#ffffff', // the instance colour is the sticker's
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

export class Kilominx8Visuals {
  readonly root = new THREE.Group();
  readonly kinds: readonly KindVisual[];
  /** Where each piece is drawn: [its kind, its instance number]. */
  private readonly slot: (readonly [number, number])[] = new Array(PIECE_COUNT);
  /** Each piece's rotation from its kind's first piece, in the solved puzzle. */
  private readonly home: THREE.Quaternion[] = new Array(PIECE_COUNT);
  private lit = new Set<number>();
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();

  constructor(shapes: Readonly<Record<PieceKind, BuiltShape>>) {
    this.root.name = 'kilominx-8x8';
    const body = bodyMaterial();
    const sticker = stickerMaterial();
    this.kinds = KINDS.map((kind, k): KindVisual => {
      const make = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string) => {
        const mesh = new THREE.InstancedMesh(geometry, material, kind.pieces.length);
        mesh.name = name;
        mesh.userData.unit = k; // instance i of every mesh of a kind is one piece (src/rungs/match.ts)
        mesh.frustumCulled = false; // its pieces move all round the puzzle
        this.root.add(mesh);
        return mesh;
      };
      const visual: KindVisual = {
        kind,
        body: make(bodyGeometry(shapes[kind.kind]), body, `body-${kind.kind}`),
        stickers: shapes[kind.kind].stickers.map((s, i) =>
          make(buildVinylStickerGeometry(s.basis, s.outline, LOOK.stickerLiftMm * MM), sticker, `sticker-${kind.kind}-${i}`),
        ),
      };
      kind.pieces.forEach((piece, i) => {
        this.slot[piece] = [k, i];
        this.home[piece] = rotationQuaternion(GROUP[kind.home[i]]);
      });
      return visual;
    });
    const solved = new THREE.Quaternion();
    for (let i = 0; i < PIECE_COUNT; i++) {
      this.paint(i, false);
      this.setPose(i, solved);
    }
    this.root.add(coreMesh());
  }

  /** The face whose colour sticker `s` of the piece's kind has on this piece. */
  stickerColorFace(piece: number, s: number): number {
    const [k, i] = this.slot[piece];
    const { kind } = this.kinds[k];
    return faceOfPoint(mat3Vec(GROUP[kind.home[i]], FACES[PIECES[kind.pieces[0]].stickers[s]].n));
  }

  /** Turn a piece to `pose`, its rotation from its solved place. */
  setPose(piece: number, pose: THREE.Quaternion): void {
    const [k, i] = this.slot[piece];
    const v = this.kinds[k];
    this.m.makeRotationFromQuaternion(this.q.multiplyQuaternions(pose, this.home[piece]));
    for (const mesh of [v.body, ...v.stickers]) {
      mesh.setMatrixAt(i, this.m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private paint(piece: number, moving: boolean): void {
    const [k, i] = this.slot[piece];
    const v = this.kinds[k];
    const colour = new THREE.Color();
    v.body.setColorAt(i, moving ? MOVING_BODY : colour.set(LOOK.bodyColor));
    v.body.instanceColor!.needsUpdate = true;
    v.stickers.forEach((mesh, sticker) => {
      colour.set(FACE_COLORS[this.stickerColorFace(piece, sticker)]);
      if (moving) colour.lerp(MOVING_TINT, 0.3);
      mesh.setColorAt(i, colour);
      mesh.instanceColor!.needsUpdate = true;
    });
  }

  /** Light up these pieces (the layer a hover or click would turn). */
  highlight(pieces: readonly number[]): void {
    const next = new Set(pieces);
    for (const p of this.lit) if (!next.has(p)) this.paint(p, false);
    for (const p of next) if (!this.lit.has(p)) this.paint(p, true);
    this.lit = next;
  }
}

/**
 * The inside: the hidden mechanism, drawn as the sphere that touches every outer cut. A turn of any layer
 * leaves a sphere where it was, so no turning piece ever passes through it.
 */
function coreMesh(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_RADIUS, 64, 48),
    new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.8 }),
  );
  mesh.name = 'core';
  mesh.userData.core = true;
  return mesh;
}
