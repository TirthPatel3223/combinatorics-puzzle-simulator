import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { STICKER_PALETTES } from '../../src/cuboids/config';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { type Box6, FACES, FACE_NORMAL, type FaceId, rotateFace } from '../../src/cuboids/geometry';
import { buildCuboidModel, drawnBox } from '../../src/cuboids/model';
import { CuboidAnimator } from '../../src/cuboids/render/animator';
import { buildBigCubeAssets, faceOnRay, outlineOf, pieceKinds } from '../../src/cuboids/render/bigCube';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const cube = (n: number) => buildCuboidModel(getCuboidSpec(`${n}x${n}x${n}`));
const axisOf = (f: FaceId) => FACE_NORMAL[f].findIndex((x) => x !== 0);

/** First vertex of a sticker's side wall: its triangles come last, and each uses one vertex after the other. */
function wallFrom(index: THREE.BufferAttribute): number {
  let t = index.count - 6;
  while (t >= 0 && index.getX(t + 1) === index.getX(t) + 1 && index.getX(t + 3) === index.getX(t)) t -= 6;
  return index.getX(t + 6);
}

describe('the meshes of the big cubes', () => {
  /** Corners of a mesh's copy `i`, in the frame of the cube. */
  const corners = (mesh: THREE.InstancedMesh, i: number) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    const pos = mesh.geometry.getAttribute('position');
    return Array.from({ length: pos.count }, (_, k) => new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(m));
  };

  it.each([10, 13, 16, 17, 18, 21])('%i: every piece keeps to its own cell, so no turn can make two of them touch', (n) => {
    const model = cube(n);
    const kinds = pieceKinds(model);
    expect(kinds.flatMap((k) => k.pieces).sort((a, b) => a - b)).toEqual(model.pieces.map((p) => p.id));
    expect(Math.max(...kinds.map((k) => k.pieces.length))).toBe(24);
    const { root, dispose } = buildBigCubeAssets(model);
    const s = model.halfUnitScale;
    const edge = model.bounds[1];
    for (const mesh of root!.children as THREE.InstancedMesh[]) {
      const { pieces } = kinds[mesh.userData.unit];
      for (const i of [0, pieces.length - 1]) {
        const home = model.pieces[pieces[i]].homeBox;
        const box = drawnBox(model, home).map((x) => x * s) as unknown as Box6;
        for (const p of corners(mesh, i)) {
          [p.x, p.y, p.z].forEach((x, a) => {
            // Its own cuts; the outside may be reached by a sticker, which lies on top.
            const out = mesh.name === 'sticker' ? 0.03 * s * 2 : 0;
            expect(x).toBeGreaterThan(box[2 * a] - (home[2 * a] === -edge ? out : 0) - 1e-7);
            expect(x).toBeLessThan(box[2 * a + 1] + (home[2 * a + 1] === edge ? out : 0) + 1e-7);
          });
        }
      }
      const normal = mesh.geometry.getAttribute('normal');
      for (let k = 0; k < normal.count; k++) expect(Math.hypot(normal.getX(k), normal.getY(k), normal.getZ(k))).toBeCloseTo(1, 4);
    }
    dispose();
  });

  it.each([13, 16, 21])('%i: the body does not show through a sticker, on the rounded edges either', (n) => {
    const { root } = buildBigCubeAssets(buildCuboidModel(getCuboidSpec(`${n}x${n}x${n}`)));
    const meshes = root!.children as THREE.InstancedMesh[];
    const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const ray = new THREE.Raycaster();
    const [p, q, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let rays = 0;
    let through = 0;
    for (const sticker of meshes.filter((m) => m.name === 'sticker')) {
      const body = new THREE.Mesh(meshes.find((m) => m.name === 'body' && m.userData.unit === sticker.userData.unit)!.geometry, both);
      const [pos, normal, index] = [sticker.geometry.getAttribute('position'), sticker.geometry.getAttribute('normal'), sticker.geometry.getIndex()!];
      const wall = wallFrom(index); // the side wall stands on the body, so it is left out
      for (let t = 0; t < index.count && index.getX(t) < wall; t += 9) {
        p.set(0, 0, 0);
        q.set(0, 0, 0);
        for (let k = 0; k < 3; k++) {
          p.addScaledVector(v.fromBufferAttribute(pos, index.getX(t + k)), 1 / 3);
          q.addScaledVector(v.fromBufferAttribute(normal, index.getX(t + k)), 1 / 3);
        }
        q.normalize();
        ray.set(p.clone().addScaledVector(q, 0.1), q.clone().negate());
        const hit = ray.intersectObject(body)[0];
        rays++;
        if (hit && hit.distance < 0.1 - 1e-7) through++;
      }
    }
    expect(rays).toBeGreaterThan(1000);
    expect(through).toBe(0);
  });

  it('show the state after turns played by the animator, sticker by sticker', () => {
    const model = cube(13);
    const assets = buildBigCubeAssets(model);
    const kinds = pieceKinds(model);
    const animator = new CuboidAnimator(assets.visuals, CuboidState.solved(model));
    const { moves } = generateDetailedScramble(model, mulberry32(5));
    let applied = 0;
    animator.onApplied = () => applied++;
    for (const m of moves) animator.enqueue(m, 20);
    let now = 0;
    for (; animator.busy && now < 60_000; now += 16) animator.update(now);
    expect(applied).toBe(moves.length);
    // A turn does not wait for the next frame, so the whole scramble takes about the time it was given.
    expect(now).toBeLessThan(moves.length * 20 * 1.15 + 100);
    const st = CuboidState.solved(model).applyAll(moves);
    const stickers = (assets.root!.children as THREE.InstancedMesh[]).filter((m) => m.name === 'sticker');
    const seen = new THREE.Color();
    const m4 = new THREE.Matrix4();
    let count = 0;
    const half = drawnBox(model, model.bounds)[1] * model.halfUnitScale;
    for (const mesh of stickers) {
      const { pieces } = kinds[mesh.userData.unit];
      pieces.forEach((id, i) => {
        mesh.getColorAt(i, seen);
        const face = FACES.find((f) => new THREE.Color(STICKER_PALETTES.western[f]).getHex() === seen.getHex())!;
        const faces = rotateFace(st.ori[id], face);
        mesh.getMatrixAt(i, m4);
        const at = new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'), 0).applyMatrix4(m4).toArray();
        const a = axisOf(faces);
        // On that face of the cube, over the piece's own place.
        expect(at[a] * FACE_NORMAL[faces][a]).toBeGreaterThan(half * 0.98);
        const box = drawnBox(model, st.boxes[id]);
        at.forEach((x, k) => k !== a && expect(Math.abs(x / model.halfUnitScale - (box[2 * k] + box[2 * k + 1]) / 2)).toBeLessThan(0.3 * (box[2 * k + 1] - box[2 * k])));
        count++;
      });
    }
    expect(count).toBe(6 * 13 * 13);
    assets.dispose();
  });

  it('light up the pieces of a turn, and only those', () => {
    const model = cube(10);
    const { visuals, root } = buildBigCubeAssets(model);
    const bodies = (root!.children as THREE.InstancedMesh[]).filter((m) => m.name === 'body');
    const st = CuboidState.solved(model);
    const moving = new Set(st.movingPieces('3R'));
    for (const v of visuals) v.light!(moving.has(v.pieceId) ? 'moving' : 'none');
    const kinds = pieceKinds(model);
    const c = new THREE.Color();
    const lit = bodies.flatMap((mesh) => kinds[mesh.userData.unit].pieces.filter((_, i) => (mesh.getColorAt(i, c), c.b > 0.05)));
    expect(new Set(lit)).toEqual(moving);
  });

  it.each([12, 15, 21])('%i: a click finds the face under it', (n) => {
    const model = cube(n);
    const { half } = outlineOf(model);
    for (const f of FACES) {
      const eye = new THREE.Vector3(...FACE_NORMAL[f]).multiplyScalar(9).add(new THREE.Vector3(1.1, 0.7, -0.4));
      const to = (p: THREE.Vector3) => p.sub(eye).normalize();
      expect(faceOnRay(model, eye, to(new THREE.Vector3(...FACE_NORMAL[f]).multiplyScalar(half)))).toBe(f);
      expect(faceOnRay(model, eye, new THREE.Vector3(...FACE_NORMAL[f]))).toBeNull();
      expect(faceOnRay(model, eye, to(new THREE.Vector3(...FACE_NORMAL[f]).multiplyScalar(half).addScaledVector(new THREE.Vector3(1, 1, 1), 3 * half)))).toBeNull();
    }
  });
});
