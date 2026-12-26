import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import type { BodyData, MeshData } from '../../render/fillet';
import { LOOK } from '../config';
import type { Gear3Model, PieceKind } from '../model';
import type { Gear3Geometry, PiecePartGeometry, StickerMesh } from './pieces';

export const PICK_LAYER = 1;
const PICK_MATERIAL = new THREE.MeshBasicMaterial();

export interface Gear3Visual {
  readonly pieceId: number;
  readonly kind: PieceKind;
  readonly edgeIndex: number;
  /** Group for the piece's base body (corner, centre, plain edge, or non-rotating geared edge base). */
  readonly baseGroup: THREE.Group;
  /** Separate coaxial group for the 6-tooth rotating gear cog (`null` for non-geared pieces). */
  readonly cogGroup: THREE.Group | null;
  readonly bodyMaterials: readonly THREE.MeshPhysicalMaterial[];
  readonly stickerMaterials: readonly THREE.MeshPhysicalMaterial[];
}

export interface Gear3SceneAssets {
  readonly visuals: readonly Gear3Visual[];
  readonly coreMesh: THREE.Mesh;
  dispose(): void;
}

function bodyBufferGeo(b: BodyData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3));
  g.setIndex(new THREE.BufferAttribute(b.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function pickBufferGeo(p: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.positions, 3));
  g.setIndex(new THREE.BufferAttribute(p.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function stickerBufferGeo(s: StickerMesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3));
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  return g;
}

function makePlasticMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: LOOK.bodyRoughness,
    metalness: 0,
    specularIntensity: 0.35,
    clearcoat: LOOK.bodyClearcoat,
    clearcoatRoughness: LOOK.bodyClearcoatRoughness,
    envMapIntensity: 0.72,
  });
}

/** Moulded inner plastic: hardly any reflections. */
function makeDullPlasticMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: LOOK.bodyColor,
    roughness: 0.78,
    metalness: 0,
    specularIntensity: 0.16,
    envMapIntensity: 0.3,
  });
}

/** `flush`: a thin plate lying on a face, nudged forward so it never flickers against the plastic below. */
function makeStickerMaterial(color: string, flush: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: LOOK.stickerRoughness,
    metalness: 0,
    specularIntensity: 0.45,
    clearcoat: LOOK.stickerClearcoat,
    clearcoatRoughness: LOOK.stickerClearcoatRoughness,
    polygonOffset: flush,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

export function buildGear3SceneAssets(model: Gear3Model, geo: Gear3Geometry): Gear3SceneAssets {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const mountPart = (
    part: PiecePartGeometry,
    pieceId: number,
    name: string,
    bodyMats: THREE.MeshPhysicalMaterial[],
    stickerMats: THREE.MeshPhysicalMaterial[],
  ): THREE.Group => {
    const group = new THREE.Group();
    group.name = name;

    const addBody = (indices: Uint32Array, material: THREE.MeshPhysicalMaterial): void => {
      if (indices.length === 0) {
        material.dispose();
        return;
      }
      const bg = bodyBufferGeo({ ...part.body, indices });
      disposableGeos.push(bg);
      disposableMats.push(material);
      bodyMats.push(material);
      const bodyMesh = new THREE.Mesh(bg, material);
      bodyMesh.userData.pieceId = pieceId;
      group.add(bodyMesh);
    };
    const dull = part.dullIndices ?? 0;
    addBody(part.body.indices.subarray(dull), makePlasticMaterial());
    addBody(part.body.indices.subarray(0, dull), makeDullPlasticMaterial());

    const pg = pickBufferGeo(part.pick);
    disposableGeos.push(pg);
    const pickMesh = new THREE.Mesh(pg, PICK_MATERIAL);
    pickMesh.layers.set(PICK_LAYER);
    pickMesh.userData.pieceId = pieceId;
    group.add(pickMesh);

    for (const s of part.stickers) {
      const sg = stickerBufferGeo(s);
      const sm = makeStickerMaterial(s.color, !part.dullIndices);
      disposableGeos.push(sg);
      disposableMats.push(sm);
      stickerMats.push(sm);
      const smesh = new THREE.Mesh(sg, sm);
      smesh.userData.pieceId = pieceId;
      group.add(smesh);
    }

    return group;
  };

  const visuals: Gear3Visual[] = model.pieces.map((p) => {
    const bodyMaterials: THREE.MeshPhysicalMaterial[] = [];
    const stickerMaterials: THREE.MeshPhysicalMaterial[] = [];
    const baseGroup = mountPart(
      geo.parts[p.id],
      p.id,
      `piece-${p.id}-${p.kind}-${p.name}`,
      bodyMaterials,
      stickerMaterials,
    );

    let cogGroup: THREE.Group | null = null;
    if (p.kind === 'edge' && p.geared) {
      const cogPart = geo.cogs[p.edgeIndex];
      if (cogPart) {
        cogGroup = mountPart(
          cogPart,
          p.id,
          `cog-${p.edgeIndex}-${p.name}`,
          bodyMaterials,
          stickerMaterials,
        );
      }
    }

    return {
      pieceId: p.id,
      kind: p.kind,
      edgeIndex: p.edgeIndex,
      baseGroup,
      cogGroup,
      bodyMaterials,
      stickerMaterials,
    };
  });

  const coreGeo = bodyBufferGeo(geo.core);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: LOOK.coreColor,
    roughness: 0.92,
    metalness: 0,
    specularIntensity: 0.18,
  });
  disposableGeos.push(coreGeo);
  disposableMats.push(coreMat);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.name = 'core';

  return {
    visuals,
    coreMesh,
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}

const M4 = new THREE.Matrix4();

export function setGroupMatrix(group: THREE.Group, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  group.quaternion.setFromRotationMatrix(M4);
}

export type Gear3Highlight = 'none' | 'layer' | 'slice' | 'blocker';

const LAYER_COL = new THREE.Color(LOOK.highlightLayer);
const SLICE_COL = new THREE.Color(LOOK.highlightSlice);
const BLOCK_COL = new THREE.Color(LOOK.highlightBlocker);
const BLACK = new THREE.Color(0x000000);

export function setHighlight(v: Gear3Visual, h: Gear3Highlight): void {
  const col = h === 'layer' ? LAYER_COL : h === 'slice' ? SLICE_COL : h === 'blocker' ? BLOCK_COL : BLACK;
  const bi = h === 'none' ? 0 : h === 'layer' ? 0.5 : h === 'blocker' ? 0.65 : 0.32;
  const si = h === 'none' ? 0 : h === 'layer' ? 0.16 : h === 'blocker' ? 0.25 : 0.1;
  for (const m of v.bodyMaterials) {
    m.emissive.copy(col);
    m.emissiveIntensity = bi;
  }
  for (const m of v.stickerMaterials) {
    m.emissive.copy(h === 'none' ? BLACK : h === 'blocker' ? BLOCK_COL : m.color);
    m.emissiveIntensity = si;
  }
}
