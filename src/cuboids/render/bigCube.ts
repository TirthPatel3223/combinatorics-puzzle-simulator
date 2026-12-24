/**
 * Scene objects of the cubes from 10×10×10 on. A 21×21×21 has 2,402 pieces and 2,646 stickers, too many to draw one by one, but
 * the pieces of a kind are copies of one another, turned about the middle of the cube. So each kind, at most 24 pieces, has one
 * body and one geometry per sticker, built where its first piece stands and drawn once per piece (instancing, as on the Petaminx).
 *
 * The geometry is that of the flat cube (pieces.ts), carried onto the cube's real outline (proportions.ts).
 */

import * as THREE from 'three';
import { LOOK, STICKER_PALETTES } from '../config';
import { type Box6, CUBE_GROUP, FACE_NORMAL, type FaceId, boxCenter, rotateBox, rotateFace } from '../geometry';
import { type CuboidModel, boxKey, drawnBox } from '../model';
import { type Outline, cubeOutline } from '../proportions';
import type { CuboidSceneAssets, CuboidVisual, HighlightMode } from './meshes';
import { type BodyMeshData, buildRoundedBox, buildRoundedStickerSheet } from './pieces';

interface Kind {
  /** Piece ids; the first is the one the geometry is built for. */
  readonly pieces: readonly number[];
  /** The rotation (in CUBE_GROUP) that carries the first piece onto each of them. */
  readonly home: readonly number[];
}

/** The pieces in sets that rotations of the whole cube carry onto each other. */
export function pieceKinds(model: CuboidModel): Kind[] {
  const at = new Map(model.pieces.map((p) => [boxKey(p.homeBox), p.id]));
  const taken = new Set<number>();
  const kinds: Kind[] = [];
  for (const p of model.pieces) {
    if (taken.has(p.id)) continue;
    const pieces: number[] = [];
    const home: number[] = [];
    for (let g = 0; g < CUBE_GROUP.mats.length; g++) {
      const q = at.get(boxKey(rotateBox(g, p.homeBox)))!;
      if (taken.has(q)) continue;
      taken.add(q);
      pieces.push(q);
      home.push(g);
    }
    kinds.push({ pieces, home });
  }
  return kinds;
}

/** The outline of a cube in world units, for its meshes and for picking. */
export function outlineOf(model: CuboidModel): Outline & { readonly half: number } {
  const { outer, pillow, round } = model.spec.shape!;
  const unit = 2 * model.halfUnitScale;
  const cut = (model.bounds[1] / 2 - 1) * unit;
  const half = cut + outer * unit;
  return { ...cubeOutline(half, cut, pillow, round * unit), half };
}

/** Moves flat geometry, built around the origin, to `centre` and onto the outline. */
function bend(data: BodyMeshData, centre: readonly number[], outline: Outline, bent: boolean): THREE.BufferGeometry {
  const positions = new Float32Array(data.positions.length);
  const normals = new Float32Array(data.normals);
  for (let i = 0; i < positions.length; i += 3) {
    const p = [data.positions[i] + centre[0], data.positions[i + 1] + centre[1], data.positions[i + 2] + centre[2]] as const;
    positions.set(bent ? outline.at(p) : p, i);
    if (bent) normals.set(outline.normal(p, [data.normals[i], data.normals[i + 1], data.normals[i + 2]]), i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return g;
}

const MOVING = new THREE.Color(LOOK.highlightMoving);
const BLOCKER = new THREE.Color(LOOK.highlightBlocker);

export function buildBigCubeAssets(model: CuboidModel, rounded = true): CuboidSceneAssets {
  const palette = STICKER_PALETTES[model.spec.palette ?? 'western'];
  const { pillow, round } = model.spec.shape!;
  const bent = pillow < 1 || round > 0;
  const outline = outlineOf(model);
  const unit = 2 * model.halfUnitScale;
  const root = new THREE.Group();
  root.name = 'cube';

  // White, because the colour of every copy is its own.
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: LOOK.bodyRoughness,
    metalness: 0.04,
    clearcoat: LOOK.bodyClearcoat,
    clearcoatRoughness: LOOK.bodyClearcoatRoughness,
  });
  const stickerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: LOOK.stickerRoughness,
    metalness: 0,
    clearcoat: LOOK.stickerClearcoat,
    clearcoatRoughness: LOOK.stickerClearcoatRoughness,
  });
  const meshes: THREE.InstancedMesh[] = [];
  const visuals: CuboidVisual[] = new Array(model.pieces.length);

  pieceKinds(model).forEach((kind, k) => {
    const first = model.pieces[kind.pieces[0]];
    const [x0, x1, y0, y1, z0, z1] = drawnBox(model, first.homeBox).map((c) => c * model.halfUnitScale) as unknown as Box6;
    const centre = boxCenter([x0, x1, y0, y1, z0, z1]);
    const pitch = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2] as const;
    const gap = (LOOK.cubieGap * unit) / 2;
    const [hx, hy, hz] = pitch.map((p) => p - gap);
    // Centre pieces are many and small, and their one face is nearly flat; edges and corners are bent along their length.
    const centrePiece = first.stickers.length === 1;
    // A rounded edge bends sharply: with fewer lines the body shows through the stickers there.
    const lines = !bent || centrePiece ? 0 : round > 0 ? 7 : 3;
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string) => {
      const mesh = new THREE.InstancedMesh(geometry, material, kind.pieces.length);
      mesh.name = name;
      mesh.userData.unit = k; // copy i of every mesh of a kind is one piece (src/rungs/match.ts)
      mesh.frustumCulled = false; // its pieces are all round the cube
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(mesh);
      meshes.push(mesh);
      return mesh;
    };
    const corner = (rounded ? LOOK.cornerRadius : 0.015) * unit;
    const body = add(bend(buildRoundedBox(hx, hy, hz, corner, rounded && !centrePiece ? 2 : 1, lines), centre, outline, bent), bodyMat, 'body');
    const stickers = first.stickers.map(({ face }) =>
      add(
        bend(
          buildRoundedStickerSheet(face, [hx, hy, hz], pitch, {
            margin: LOOK.stickerMargin * unit,
            radius: LOOK.stickerRadius * unit,
            lift: LOOK.stickerLift * unit,
            cornerSegs: centrePiece ? 3 : 5,
            lines,
          }),
          centre,
          outline,
          bent,
        ),
        stickerMat,
        'sticker',
      ),
    );

    kind.pieces.forEach((pieceId, i) => {
      const group = new THREE.Group(); // only holds the piece's place; it is not on the stage
      const home = new THREE.Quaternion(...CUBE_GROUP.quats[kind.home[i]]);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const colours = first.stickers.map((s) => new THREE.Color(palette[rotateFace(kind.home[i], s.face)]));
      const colour = new THREE.Color();
      let mode: HighlightMode | null = null;
      const place = () => {
        // The geometry stands where the first piece does, so a rotation about the middle is all a copy needs.
        m.makeRotationFromQuaternion(q.multiplyQuaternions(group.quaternion, home));
        for (const mesh of [body, ...stickers]) {
          mesh.setMatrixAt(i, m);
          mesh.instanceMatrix.needsUpdate = true;
        }
      };
      const light = (next: HighlightMode) => {
        if (next === mode) return;
        mode = next;
        const tint = next === 'moving' ? MOVING : BLOCKER;
        const paint = (mesh: THREE.InstancedMesh, c: THREE.Color, by: number) => {
          mesh.setColorAt(i, next === 'none' ? c : colour.copy(c).lerp(tint, by));
          mesh.instanceColor!.needsUpdate = true;
        };
        paint(body, new THREE.Color(LOOK.bodyColor), next === 'blocker' ? 0.5 : 0.3);
        stickers.forEach((mesh, s) => paint(mesh, colours[s], next === 'blocker' ? 0.55 : 0.3));
      };
      visuals[pieceId] = { pieceId, group, bodyMat, stickerMats: [], place, light };
      light('none');
      place();
    });
  });

  // The inside, as a ball: a turn of any layer leaves it where it was, so no turning piece ever passes through it.
  const coreGeo = new THREE.SphereGeometry(((model.bounds[1] - 2) * model.halfUnitScale) * 0.985, 48, 32);
  const coreMat = new THREE.MeshStandardMaterial({ color: LOOK.coreColor, roughness: 0.88, metalness: 0 });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.name = 'core';

  return {
    visuals,
    coreMesh,
    root,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const x of [bodyMat, stickerMat, coreGeo, coreMat]) x.dispose();
    },
  };
}

/** The face of the cube that a ray meets first, in the frame of the puzzle, or null. Every face is flat or a piece of a sphere. */
export function faceOnRay(model: CuboidModel, origin: THREE.Vector3, direction: THREE.Vector3): FaceId | null {
  const outline = outlineOf(model);
  const { pillow } = model.spec.shape!;
  const { half } = outline;
  const corner = pillow * half;
  const d = pillow < 1 ? (3 * corner * corner - half * half) / (2 * (half - corner)) : 0;
  let enter = -Infinity;
  let leave = Infinity;
  let face: FaceId | null = null;
  for (const f of Object.keys(FACE_NORMAL) as FaceId[]) {
    const n = new THREE.Vector3(...FACE_NORMAL[f]);
    let [near, far] = [-Infinity, Infinity];
    if (pillow < 1) {
      const from = origin.clone().addScaledVector(n, d);
      const b = from.dot(direction);
      const disc = b * b - from.lengthSq() + (half + d) ** 2;
      if (disc <= 0) return null;
      [near, far] = [-b - Math.sqrt(disc), -b + Math.sqrt(disc)];
    } else {
      const slope = n.dot(direction);
      const t = (half - n.dot(origin)) / slope;
      if (Math.abs(slope) < 1e-12) {
        if (n.dot(origin) > half) return null;
      } else if (slope < 0) near = t;
      else far = t;
    }
    if (near > enter) [enter, face] = [near, f];
    leave = Math.min(leave, far);
  }
  return enter < leave && leave > 0 ? face : null;
}
