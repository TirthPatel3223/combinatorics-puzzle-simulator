/** Scene objects of the OS Cube: one group per corner, built where it is solved, with its three tiles as groups that slide. */

import * as THREE from 'three';
import type { Vec3 } from '../../puzzle/vec';
import { NORMALS, faceOfNormal } from '../../timemachine/geometry';
import { FACE_COLORS, LOOK, SHAPE } from '../config';
import { CORNERS, type Face, type OsCubeState, cornerSigns } from '../state';
import { cornerGeometry, stickerGeometry, tileGeometry } from './shapes';

export interface TileVisual {
  readonly group: THREE.Group;
  /** The way it slides out, before the corner is turned. */
  readonly out: THREE.Vector3;
}

export interface CornerVisual {
  readonly group: THREE.Group;
  /** Tiles on the x, y and z face. */
  readonly tiles: readonly TileVisual[];
  readonly bodyMaterial: THREE.MeshPhysicalMaterial;
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface Visuals {
  readonly root: THREE.Group;
  readonly corners: readonly CornerVisual[];
  /** Shows or hides the marks on the tiles with a north pole. */
  showPoles(on: boolean): void;
}

function plastic(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.42,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: 0.3,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.7,
  });
}

/** Matte vinyl, as on the other puzzles in the app. */
function vinyl(color: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    specularIntensity: 0.5,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

/** The rotation that takes the corner at (+, +, +) to the one at these signs. */
function toCorner(s: Vec3): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  // An even number of minus signs is a half turn. With an odd number two axes swap as well, which the corner looks the same after.
  if (s[0] * s[1] * s[2] > 0) return m.makeScale(s[0], s[1], s[2]);
  return m.set(0, s[0], 0, 0, s[1], 0, 0, 0, 0, 0, s[2], 0, 0, 0, 0, 1);
}

export function buildVisuals(poles: OsCubeState['poles']): Visuals {
  const root = new THREE.Group();
  root.name = 'os-cube';
  const body = cornerGeometry();
  const tile = tileGeometry();
  const sticker = stickerGeometry();
  const middle = (SHAPE.inner + 1 - SHAPE.outer) / 2;
  const mark = new THREE.CircleGeometry(LOOK.poleRadius, 40).translate(middle, middle, SHAPE.stickerLift * 2);
  const markMaterial = new THREE.MeshBasicMaterial({ color: LOOK.poleColor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const marks: THREE.Mesh[] = [];

  const corners: CornerVisual[] = [];
  for (let i = 0; i < CORNERS; i++) {
    const signs = cornerSigns(i);
    const group = new THREE.Group();
    group.name = `corner-${i}`;
    group.userData.corner = i;
    const bodyMaterial = plastic();
    group.add(new THREE.Mesh(body.clone().applyMatrix4(toCorner(signs)), bodyMaterial));

    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    const tiles: TileVisual[] = [];
    for (let a = 0; a < 3; a++) {
      const unit = (axis: number) => new THREE.Vector3().setComponent(axis, signs[axis]);
      const out = unit(a);
      const [e, f] = [(a + 1) % 3, (a + 2) % 3];
      // A tile looks the same with x and y swapped, so a frame that would mirror it takes them the other way round.
      const [x, y] = signs[0] * signs[1] * signs[2] > 0 ? [unit(e), unit(f)] : [unit(f), unit(e)];
      const mount = new THREE.Matrix4().makeBasis(x, y, out).setPosition(out);
      const color = vinyl(FACE_COLORS[faceOfNormal(out.toArray() as unknown as Vec3) as Face]);
      const slide = new THREE.Group();
      slide.name = `tile-${i}-${a}`;
      slide.add(new THREE.Mesh(tile.clone().applyMatrix4(mount), bodyMaterial));
      const top = new THREE.Mesh(sticker.clone().applyMatrix4(mount), color);
      top.name = 'sticker';
      slide.add(top);
      if (poles[i][a] > 0) {
        const dot = new THREE.Mesh(mark.clone().applyMatrix4(mount), markMaterial);
        dot.name = 'pole';
        dot.visible = false;
        marks.push(dot);
        slide.add(dot);
      }
      group.add(slide);
      stickerMaterials.push(color);
      tiles.push({ group: slide, out });
    }
    corners.push({ group, tiles, bodyMaterial, stickerMaterials });
    root.add(group);
  }

  const core = new THREE.Mesh(new THREE.SphereGeometry(SHAPE.core, 32, 20), plastic());
  core.name = 'core';
  root.add(core);

  return {
    root,
    corners,
    showPoles: (on) => {
      for (const m of marks) m.visible = on;
    },
  };
}

const M4 = new THREE.Matrix4();

/** Slides a tile out: 0 is flat, 1 is all the way. */
export function setTile(t: TileVisual, share: number): void {
  t.group.position.copy(t.out).multiplyScalar(share * SHAPE.popOut);
}

/** Puts every corner and every tile where the position has it. */
export function placeAll({ corners }: Pick<Visuals, 'corners'>, state: OsCubeState): void {
  const raised = state.raised();
  corners.forEach((c, i) => {
    const m = state.corners[i];
    c.group.quaternion.setFromRotationMatrix(M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1));
    c.tiles.forEach((t, a) => setTile(t, raised[3 * i + a] ? 1 : 0));
  });
}

const MOVING = new THREE.Color('#60a5fa');
const BLACK = new THREE.Color(0x000000);

export function setHighlight(c: CornerVisual, on: boolean): void {
  c.bodyMaterial.emissive.copy(on ? MOVING : BLACK);
  c.bodyMaterial.emissiveIntensity = on ? 0.5 : 0;
  for (const m of c.stickerMaterials) {
    m.emissive.copy(on ? m.color : BLACK);
    m.emissiveIntensity = on ? 0.2 : 0;
  }
}

/** The outward direction of a face. */
export const normalOf = (face: Face): THREE.Vector3 => new THREE.Vector3(...NORMALS[face]);
