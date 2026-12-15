/**
 * Headless exact 3D rasteriser for the MFJS MeiLong Skewb Mixup I meshes:
 *   1. Renders orthographic face-on view [-1, 1]^2 -> [0, 600]^2 (`ortho-face.ppm` & `ortho-kinds.pgm`)
 *      plus a deliberately perturbed model (`ortho-perturbed-kinds.pgm`) for sensitivity verification.
 *   2. Renders perspective views: solved, 60° Skewb turn, 90° mid-circle flip, and scrambled!
 *
 * Run: npx vitest run -c tools/skewbmixup1/vitest.config.ts render
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import * as THREE from 'three';
import { axisAngleMat3, mat3Mul } from '../../src/puzzle/vec';
import { parseTurns, resolveAlgorithm, turnFor } from '../../src/skewbmixup1/notation';
import { buildModel } from '../../src/skewbmixup1/pieces';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from '../../src/skewbmixup1/render/csg';
import { buildCore, buildMixup1Visuals, setPieceTransform } from '../../src/skewbmixup1/render/meshes';
import { Mixup1State } from '../../src/skewbmixup1/state';

const OUT = 'fit-out/skewbmixup1';
const LIGHT = new THREE.Vector3(0.32, 0.78, 0.54).normalize();

function writePpm(path: string, W: number, H: number, rgb: Uint8Array): void {
  const header = Buffer.from(`P6\n${W} ${H}\n255\n`);
  writeFileSync(path, Buffer.concat([header, rgb]));
}

function writePgm(path: string, W: number, H: number, gray: Uint8Array): void {
  const header = Buffer.from(`P5\n${W} ${H}\n255\n`);
  writeFileSync(path, Buffer.concat([header, gray]));
}

function renderOrthoFace(
  root: THREE.Group,
  model: ReturnType<typeof buildModel>,
  ppmOut: string | null,
  pgmOut: string,
  S = 600,
): void {
  const rgb = new Uint8Array(S * S * 3).fill(255);
  const kinds = new Uint8Array(S * S).fill(0);
  const depth = new Float64Array(S * S).fill(-Infinity);
  const p = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  root.updateMatrixWorld(true);

  const kindVal = (pieceId?: number): number => {
    if (pieceId === undefined) return 0;
    const k = model.pieces[pieceId].kind;
    return k === 'center' ? 85 : k === 'halfcircle' ? 170 : 255;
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
      if (Math.abs(area) < 1e-9) continue;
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
          kinds[at] = z >= 0.985 ? kv : 0;
        }
      }
    }
  });

  if (ppmOut) writePpm(ppmOut, S, S, rgb);
  writePgm(pgmOut, S, S, kinds);
}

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

it('renders ortho face-on, perturbed control, and multi-angle perspective views', async () => {
  mkdirSync(OUT, { recursive: true });
  const wasm = await loadManifold();
  const opts = defaultCsgOptions();
  const geos = buildAllShapeGeometries(wasm, opts);
  const model = buildModel();
  const visuals = buildMixup1Visuals(model, geos);

  const root = new THREE.Group();
  root.add(buildCore());
  for (const v of visuals) root.add(v.group);

  // 1. Solved ortho face-on (+z = Green F)
  const solved = Mixup1State.solved(model);
  for (const v of visuals) setPieceTransform(v, solved.matrix(v.pieceId));
  renderOrthoFace(root, model, `${OUT}/ortho-face.ppm`, `${OUT}/ortho-kinds.pgm`, 600);

  // 2. Deliberately perturbed model (-10% smaller circle radius, center=0.50) for discrimination check
  const pertOpts = { ...opts, sphereCenterFactor: 1.0, sphereRadius: opts.sphereRadius * 0.88 };
  const pertGeos = buildAllShapeGeometries(wasm, pertOpts);
  const pertVisuals = buildMixup1Visuals(model, pertGeos);
  const pertRoot = new THREE.Group();
  for (const v of pertVisuals) {
    setPieceTransform(v, solved.matrix(v.pieceId));
    pertRoot.add(v.group);
  }
  renderOrthoFace(pertRoot, model, null, `${OUT}/ortho-perturbed-kinds.pgm`, 600);

  // 3. Solved 3-face perspective
  renderPerspective(root, `${OUT}/persp-solved.ppm`, new THREE.Vector3(3.4, 2.3, 4.4), new THREE.Vector3(0, 1, 0), 600, 600);

  // 4. Skewed 60° + 90° mid-turn circle flip (matching Z3Cubing z3_142s.jpg!)
  const st60 = Mixup1State.solved(model);
  st60.apply(turnFor('UFR', 1, 60));
  const fl = st60.alignedCircles().find((c) => c.name === 'FL')!;
  const rot90 = axisAngleMat3(fl.axis, Math.PI / 2);
  for (const v of visuals) {
    let m = st60.matrix(v.pieceId);
    if (fl.pieces.includes(v.pieceId)) m = mat3Mul(rot90, m);
    setPieceTransform(v, m);
  }
  renderPerspective(root, `${OUT}/persp-midturn.ppm`, new THREE.Vector3(-3.3, 2.1, 4.3), new THREE.Vector3(0, 1, 0), 600, 600);

  // 5. After 2-swap mixup (UFR+60 UB FL DR UFR-60)
  const stMix = Mixup1State.solved(model);
  const pMix = parseTurns('UFR+60 UB FL DR UFR-60');
  if (pMix.ok) {
    const rMix = resolveAlgorithm(stMix, pMix.turns);
    if (rMix.ok) for (const t of rMix.turns) stMix.apply(t);
  }
  for (const v of visuals) setPieceTransform(v, stMix.matrix(v.pieceId));
  renderPerspective(root, `${OUT}/persp-mixup.ppm`, new THREE.Vector3(3.4, 2.3, 4.4), new THREE.Vector3(0, 1, 0), 600, 600);

  // 6. V2 (quarter-circles, 90° stops) & V3 (60°-sectors, 60° stops): ortho, perturbed, solved & wing perspective!
  for (const variant of [2, 3] as const) {
    const vGeos = buildAllShapeGeometries(wasm, opts, variant);
    const vModel = buildModel(variant);
    const vVisuals = buildMixup1Visuals(vModel, vGeos);
    const vRoot = new THREE.Group();
    vRoot.add(buildCore());
    for (const v of vVisuals) vRoot.add(v.group);

    const vSolved = Mixup1State.solved(vModel);
    for (const v of vVisuals) setPieceTransform(v, vSolved.matrix(v.pieceId));
    renderOrthoFace(vRoot, vModel, `${OUT}/ortho-v${variant}-face.ppm`, `${OUT}/ortho-v${variant}-kinds.pgm`, 600);
    renderPerspective(
      vRoot,
      `${OUT}/persp-v${variant}-solved.ppm`,
      new THREE.Vector3(3.4, 2.3, 4.4),
      new THREE.Vector3(0, 1, 0),
      600,
      600,
    );

    const vPertGeos = buildAllShapeGeometries(wasm, pertOpts, variant);
    const vPertVisuals = buildMixup1Visuals(vModel, vPertGeos);
    const vPertRoot = new THREE.Group();
    for (const v of vPertVisuals) {
      setPieceTransform(v, vSolved.matrix(v.pieceId));
      vPertRoot.add(v.group);
    }
    renderOrthoFace(vPertRoot, vModel, null, `${OUT}/ortho-v${variant}-perturbed-kinds.pgm`, 600);

    // Shape-shifted wing state: UFR+60 -> UB+stepDeg -> UFR-60, plus DR & FL rotated on UFR+60!
    const vWing = Mixup1State.solved(vModel);
    const stepDeg = variant === 2 ? 90 : 60;
    const wingAlg = parseTurns(
      variant === 2 ? "UFR+60 UB FL' UFR-60 UFL" : "UFR+60 UB FL' DR2 UFR-60 UFL",
      variant,
    );
    if (wingAlg.ok) {
      const rWing = resolveAlgorithm(vWing, wingAlg.turns);
      if (rWing.ok) for (const t of rWing.turns) vWing.apply(t);
    } else {
      vWing.apply(turnFor('UFR', 1, 60, variant));
      vWing.apply(turnFor('UB', 1, stepDeg, variant));
      vWing.apply(turnFor('UFR', -1, 60, variant));
    }
    for (const v of vVisuals) setPieceTransform(v, vWing.matrix(v.pieceId));
    renderPerspective(
      vRoot,
      `${OUT}/persp-v${variant}-wing.ppm`,
      new THREE.Vector3(3.4, 2.3, 4.4),
      new THREE.Vector3(0, 1, 0),
      600,
      600,
    );
  }
});
