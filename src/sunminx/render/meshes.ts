/**
 * Scene objects. Every piece is a group at the puzzle's centre holding its shape's body and stickers;
 * the group's rotation is the piece's orientation. Geometry is built once per shape and materials once
 * per colour.
 */

import type { ManifoldToplevel } from 'manifold-3d';
import * as THREE from 'three';
import type { Mat3 } from '../../puzzle/vec';
import { type P2, signedArea, to3D } from '../../render/polygon2d';
import { CUT_DISTANCE, FACE_COLORS, LOOK, MM } from '../config';
import { BALL_RADIUS, FACES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type ShapeMesh, buildShape, faceBasis } from './csg';

export interface PieceVisual {
  readonly piece: number;
  readonly group: THREE.Group;
}

export type Highlight = 'none' | 'moving' | 'blocking';

/** Outward unit normal of the outline at each of its points. */
function outwards(outline: readonly P2[]): P2[] {
  const m = outline.length;
  return outline.map((cur, i) => {
    const prev = outline[(i + m - 1) % m];
    const next = outline[(i + 1) % m];
    const a = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) || 1;
    const b = Math.hypot(next[0] - cur[0], next[1] - cur[1]) || 1;
    const x = (cur[1] - prev[1]) / a + (next[1] - cur[1]) / b;
    const y = -(cur[0] - prev[0]) / a - (next[0] - cur[0]) / b;
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
}

/**
 * The vinyl profile of src/render/vinylSticker.ts (flat cap, short skirt) for an outline that need
 * not be convex: the curved cuts hollow out one side of some stickers.
 */
export function stickerGeometry(face: number, outline: readonly P2[]): THREE.BufferGeometry {
  const basis = faceBasis(face);
  const n = basis.normal;
  const lift = LOOK.stickerLiftMm * MM;
  const pts = signedArea(outline) > 0 ? outline : [...outline].reverse();
  const m = pts.length;
  const out = outwards(pts);
  const top: P2[] = pts.map((p, i) => [p[0] - 0.35 * lift * out[i][0], p[1] - 0.35 * lift * out[i][1]]);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const p of top) {
    positions.push(...to3D(basis, p, lift));
    normals.push(...n);
  }
  const tris = THREE.ShapeUtils.triangulateShape(top.map((p) => new THREE.Vector2(p[0], p[1])), []);
  // every triangle counter-clockwise, seen from outside the face
  for (const [a, b, c] of tris) {
    if (signedArea([top[a], top[b], top[c]]) >= 0) indices.push(a, b, c);
    else indices.push(a, c, b);
  }

  const tilted = out.map(([x, y]) => {
    const v: [number, number, number] = [0, 1, 2].map((c) => x * basis.u[c] + y * basis.w[c] + 0.55 * n[c]) as [number, number, number];
    const l = 1 / Math.hypot(...v);
    return [v[0] * l, v[1] * l, v[2] * l];
  });
  for (let i = 0; i < m; i++) {
    positions.push(...to3D(basis, top[i], lift));
    normals.push(...tilted[i]);
  }
  for (let i = 0; i < m; i++) {
    positions.push(...to3D(basis, pts[i], 0));
    normals.push(...tilted[i]);
  }
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    indices.push(m + i, 2 * m + i, 2 * m + j, m + i, 2 * m + j, m + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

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

export function buildVisuals(meshes: readonly ShapeMesh[]): Visuals {
  const root = new THREE.Group();
  root.name = 'sunminx';
  // Matte vinyl and black ABS, as on the other puzzles in the app.
  const body = paint(LOOK.bodyColor, 0.42, 0.35, false);
  const colours = FACE_COLORS.map((c) => paint(c, 0.45, 0.5, true));

  const bodies = meshes.map(bodyGeometry);
  const stickers = meshes.map((m) => m.stickers.map((k) => stickerGeometry(k.face, k.outline)));

  const pieces = PIECES.map((piece, id): PieceVisual => {
    const group = new THREE.Group();
    group.name = `piece-${id}-${SHAPES[piece.shape].name}`;
    group.userData.piece = id;
    group.add(new THREE.Mesh(bodies[piece.shape], body.none));
    stickers[piece.shape].forEach((geometry, i) => {
      const mesh = new THREE.Mesh(geometry, colours[piece.colors[i]].none);
      mesh.name = `sticker-${FACES[piece.colors[i]].name}`;
      group.add(mesh);
    });
    root.add(group);
    return { piece: id, group };
  });

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(CUT_DISTANCE - BALL_RADIUS - 0.3 * MM, 48, 32),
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

/** Put a piece's group into an orientation. */
export function orient(group: THREE.Group, m: Mat3): void {
  M4.set(m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
  group.quaternion.setFromRotationMatrix(M4);
}
