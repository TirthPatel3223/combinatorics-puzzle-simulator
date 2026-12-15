/**
 * Headless exact 3D rasteriser for the MFJS MeiLong Polaris Cube meshes:
 *   1. Renders orthographic face-on view [-1, 1]^2 -> [0, 600]^2 (`ortho-face.ppm` & `ortho-mask.pgm`)
 *      plus piece-kind label mask (`ortho-kinds.pgm`: 0=bg, 85=center, 170=edge, 255=corner)
 *   2. Renders perspective views matching `dp_0.jpg`, `scs_1.jpg`, `kewbz_0.jpg`, and a 60°-turned corner!
 *
 * Run: npx vitest run -c tools/polaris/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { buildModel } from '../../src/polaris/pieces';
import { parseTurns, resolveAlgorithm } from '../../src/polaris/notation';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from '../../src/polaris/render/csg';
import { buildCore, buildPolarisVisuals, setPieceTransform } from '../../src/polaris/render/meshes';
import { PolarisState } from '../../src/polaris/state';

const OUT = 'fit-out/polaris';
const LIGHT = new THREE.Vector3(0.32, 0.78, 0.54).normalize();

function writePpm(path: string, W: number, H: number, rgb: Uint8Array): void {
  const header = Buffer.from(`P6\n${W} ${H}\n255\n`);
  writeFileSync(path, Buffer.concat([header, rgb]));
}

function writePgm(path: string, W: number, H: number, gray: Uint8Array): void {
  const header = Buffer.from(`P5\n${W} ${H}\n255\n`);
  writeFileSync(path, Buffer.concat([header, gray]));
}

/** Orthographic render of the +z face [-1, 1]^2 -> [0, S]^2. */
function renderOrthoFace(root: THREE.Group, model: ReturnType<typeof buildModel>, S = 600): void {
  const rgb = new Uint8Array(S * S * 3).fill(255);
  const kinds = new Uint8Array(S * S).fill(0); // 0=bg/gap, 85=center, 170=edge, 255=corner
  const depth = new Float64Array(S * S).fill(-Infinity);
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.updateMatrixWorld(true);

  const kindVal = (pieceId?: number): number => {
    if (pieceId === undefined) return 0;
    const k = model.pieces[pieceId].kind;
    return k === 'center' ? 85 : k === 'edge' ? 170 : 255;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh.layers.mask & 1) === 0) return;
    const mat = mesh.material as THREE.MeshPhysicalMaterial;
    const baseCol = mat.color.clone().convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const colAttr = mesh.geometry.getAttribute('color');
    const index = mesh.geometry.index;
    const count = index ? index.count : pos.count;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    const kv = kindVal(mesh.userData.pieceId as number | undefined);

    const screen: Array<[number, number, number]> = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      screen[i] = [((p.x + 1) * S) / 2, ((1 - p.y) * S) / 2, p.z];
    }

    for (let k = 0; k < count; k += 3) {
      const a = index ? index.getX(k) : k;
      const b = index ? index.getX(k + 1) : k + 1;
      const c = index ? index.getX(k + 2) : k + 2;
      const A = screen[a];
      const B = screen[b];
      const C = screen[c];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (area <= 1e-9) continue; // backface cull in screen space (y flipped -> CCW on +z has positive area? Wait: check!)
      // Wait: y is flipped ((1-y)*S/2), so CCW in 3D on +z becomes CW in pixel coords -> negative area!
      // Let's handle both signs carefully via normal z!
    }

    // Re-loop with explicit 3D normal check instead of area sign ambiguity
    for (let k = 0; k < count; k += 3) {
      const a = index ? index.getX(k) : k;
      const b = index ? index.getX(k + 1) : k + 1;
      const c = index ? index.getX(k + 2) : k + 2;
      const A = screen[a];
      const B = screen[b];
      const C = screen[c];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      // Backface cull: 3D normal z component must be > 0 for ortho +z view (or check z > 0.5)
      const n = p.fromBufferAttribute(nor, a).applyMatrix3(normalMatrix).normalize();
      if (n.z < -0.1) continue;

      const vShade = colAttr ? colAttr.getX(a) : 1.0;
      const phong = (0.72 + 0.38 * Math.max(0, n.dot(LIGHT)) + 0.14 * Math.max(0, n.dot(LIGHT)) ** 6) * vShade;
      const cr = Math.min(255, Math.round(baseCol.r * 255 * phong));
      const cg = Math.min(255, Math.round(baseCol.g * 255 * phong));
      const cb = Math.min(255, Math.round(baseCol.b * 255 * phong));

      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
      const x1 = Math.min(S - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
      const y1 = Math.min(S - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / area;
          const v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const z = u * A[2] + v * B[2] + w * C[2];
          const at = y * S + x;
          if (z <= depth[at]) continue;
          depth[at] = z;
          rgb[3 * at] = cr;
          rgb[3 * at + 1] = cg;
          rgb[3 * at + 2] = cb;
          // Only mark front-face visible surface (z >= 0.96) in piece mask so recessed sidewalls stay 0 (gap)!
          kinds[at] = z >= 0.975 ? kv : 0;
        }
      }
    }
  });

  writePpm(`${OUT}/ortho-face.ppm`, S, S, rgb);
  writePgm(`${OUT}/ortho-kinds.pgm`, S, S, kinds);
}

/** Perspective 3D render from camera position looking at origin. */
function renderPerspective(
  root: THREE.Group,
  outPath: string,
  camPos: THREE.Vector3,
  upVec: THREE.Vector3,
  W = 600,
  H = 600,
  fovDeg = 34,
): void {
  const cam = new THREE.PerspectiveCamera(fovDeg, W / H, 0.1, 100);
  cam.position.copy(camPos);
  cam.up.copy(upVec);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();

  const rgb = new Uint8Array(W * H * 3).fill(245);
  const depth = new Float64Array(W * H).fill(Infinity);
  const p = new THREE.Vector3();
  const nVec = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const mvp = new THREE.Matrix4();
  root.updateMatrixWorld(true);

  const viewDir = camPos.clone().normalize();
  const lightDir = viewDir.clone().add(new THREE.Vector3(0.35, 0.75, 0.45)).normalize();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh.layers.mask & 1) === 0) return;
    const mat = mesh.material as THREE.MeshPhysicalMaterial;
    const baseCol = mat.color.clone().convertLinearToSRGB();
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    const colAttr = mesh.geometry.getAttribute('color');
    const index = mesh.geometry.index;
    const count = index ? index.count : pos.count;

    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    mvp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(mesh.matrixWorld);

    const screen: Array<[number, number, number]> = new Array(pos.count);
    const norms: THREE.Vector3[] = new Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mvp);
      screen[i] = [((p.x + 1) * W) / 2, ((1 - p.y) * H) / 2, p.z];
      norms[i] = new THREE.Vector3().fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
    }

    for (let k = 0; k < count; k += 3) {
      const a = index ? index.getX(k) : k;
      const b = index ? index.getX(k + 1) : k + 1;
      const c = index ? index.getX(k + 2) : k + 2;
      const A = screen[a];
      const B = screen[b];
      const C = screen[c];
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;

      const nA = norms[a];
      const nB = norms[b];
      const nC = norms[c];
      const vShade = colAttr ? colAttr.getX(a) : 1.0;

      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const u = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) / area;
          const v = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) / area;
          const w = 1 - u - v;
          if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
          const z = u * A[2] + v * B[2] + w * C[2];
          const at = y * W + x;
          if (z >= depth[at]) continue;
          depth[at] = z;
          nVec.set(
            u * nA.x + v * nB.x + w * nC.x,
            u * nA.y + v * nB.y + w * nC.y,
            u * nA.z + v * nB.z + w * nC.z,
          ).normalize();
          const phong = (0.68 + 0.42 * Math.max(0, nVec.dot(lightDir)) + 0.14 * Math.max(0, nVec.dot(lightDir)) ** 6) * vShade;
          rgb[3 * at] = Math.min(255, Math.round(baseCol.r * 255 * phong));
          rgb[3 * at + 1] = Math.min(255, Math.round(baseCol.g * 255 * phong));
          rgb[3 * at + 2] = Math.min(255, Math.round(baseCol.b * 255 * phong));
        }
      }
    }
  });

  writePpm(outPath, W, H, rgb);
}

it('renders ortho face-on and multi-angle perspective views of Polaris Cube', async () => {
  mkdirSync(OUT, { recursive: true });
  const wasm = await loadManifold();
  const opts = defaultCsgOptions();
  const geos = buildAllShapeGeometries(wasm, opts);
  const model = buildModel();
  const visuals = buildPolarisVisuals(model, geos);

  const root = new THREE.Group();
  root.add(buildCore());
  for (const v of visuals) root.add(v.group);

  // 1. Solved ortho face-on (+z = Green F)
  const solved = PolarisState.solved(model);
  for (const v of visuals) setPieceTransform(v, solved.matrix(v.pieceId));
  renderOrthoFace(root, model, 600);

  // 2. Solved 3-face perspective (U=White, F=Green, R=Red, matching scs_1.jpg!)
  renderPerspective(root, `${OUT}/persp-solved.ppm`, new THREE.Vector3(3.4, 2.3, 4.4), new THREE.Vector3(0, 1, 0), 600, 600);

  // 3. After 1 corner 60° twist (ufr -> UFR twisted 60°)
  const st60 = PolarisState.solved(model);
  const p1 = parseTurns('ufr');
  if (p1.ok) {
    const r1 = resolveAlgorithm(st60, p1.turns);
    if (r1.ok) for (const t of r1.turns) st60.apply(t);
  }
  for (const v of visuals) setPieceTransform(v, st60.matrix(v.pieceId));
  renderPerspective(root, `${OUT}/persp-60deg.ppm`, new THREE.Vector3(3.6, 2.4, 4.2), new THREE.Vector3(0, 1, 0), 600, 600);

  // 4. All 8 corners skewed + one 120° Skewb turn (UFR)
  const stSkewb = PolarisState.solved(model);
  const p2 = parseTurns('ufr ufl ubr ubl dfr dfl dbr dbl UFR');
  if (p2.ok) {
    const r2 = resolveAlgorithm(stSkewb, p2.turns);
    if (r2.ok) for (const t of r2.turns) stSkewb.apply(t);
  }
  for (const v of visuals) setPieceTransform(v, stSkewb.matrix(v.pieceId));
  renderPerspective(root, `${OUT}/persp-skewb.ppm`, new THREE.Vector3(3.6, 2.4, 4.2), new THREE.Vector3(0, 1, 0), 600, 600);
});
