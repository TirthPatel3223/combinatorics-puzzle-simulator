import type { Manifold as ManifoldSolid } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { to3D } from '../../src/render/polygon2d';
import { LOOK, MM, SHAPE, DOT } from '../../src/voidpent/config';
import { FACES, FACE_COUNT, GROUP, moveAngle, neighbours } from '../../src/voidpent/geometry';
import { PIECES, PIECE_COUNT } from '../../src/voidpent/pieces';
import {
  CUT_MARGIN,
  type PieceVisual,
  RIM_MARGIN,
  bodySolid,
  buildBodies, buildVisuals,
  dotPlace,
  ringOutlines,
  tipOutline,
} from '../../src/voidpent/render/meshes';
import { scrambleMoves, seeded } from '../../src/voidpent/scramble';
import { VoidState } from '../../src/voidpent/state';
import { axisAngleMat3, type Mat3, type Vec3, add, dot, length, mat3Mul, normalize, scale, sub } from '../../src/puzzle/vec';

let solids: ManifoldSolid[];
let visuals: readonly PieceVisual[];

beforeAll(async () => {
  const wasm = await loadManifoldKernel();
  solids = PIECES.map((p) => bodySolid(wasm, p));
  visuals = buildVisuals(buildBodies(wasm)).visuals;
});

const at = (s: ManifoldSolid, m: Mat3): ManifoldSolid =>
  s.transform([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1]);

/** Largest volume two pieces share, the pieces placed by `poses`. */
function worstOverlap(poses: readonly Mat3[]): number {
  const placed = solids.map((s, i) => at(s, poses[i]));
  let worst = 0;
  for (let i = 0; i < PIECE_COUNT; i++) {
    for (let j = i + 1; j < PIECE_COUNT; j++) {
      const both = placed[i].intersect(placed[j]);
      worst = Math.max(worst, both.volume());
      both.delete();
    }
  }
  for (const p of placed) p.delete();
  return worst;
}

describe('bodies', () => {
  it('are one solid each, all centres alike and all corners alike', () => {
    for (const [i, s] of solids.entries()) {
      const parts = s.decompose();
      expect(parts).toHaveLength(1);
      parts.forEach((p) => p.delete());
      expect(s.volume()).toBeCloseTo(solids[PIECES[i].kind === 'centre' ? 0 : 12].volume(), 3);
    }
    // the drawn mesh of every piece sits where its own solid does
    const box = new THREE.Box3();
    visuals.forEach((v, i) => {
      box.setFromObject(v.group.children[0]);
      const own = solids[i].boundingBox();
      for (let k = 0; k < 3; k++) {
        expect(box.min.getComponent(k)).toBeCloseTo(own.min[k], 2);
        expect(box.max.getComponent(k)).toBeCloseTo(own.max[k], 2);
      }
    });
  });

  it('stop at the hollow, leaving it empty', () => {
    for (const s of solids) {
      const mesh = s.getMesh();
      for (let i = 0; i < mesh.numVert; i++) {
        const p = [0, 1, 2].map((k) => mesh.vertProperties[mesh.numProp * i + k]) as [number, number, number];
        expect(length(p)).toBeGreaterThan(SHAPE.cavity - 1e-3);
      }
    }
  });

  it('never overlap: at rest, scrambled, and part way through turns', () => {
    const solved = PIECES.map(() => GROUP[0]);
    expect(worstOverlap(solved)).toBeLessThan(1e-9);
    const state = VoidState.solved();
    for (const m of scrambleMoves(seeded(12), 23)) state.apply(m);
    const poses = PIECES.map((_, i) => state.pose(i));
    expect(worstOverlap(poses)).toBeLessThan(1e-9);
    for (const [face, fraction] of [
      [0, 0.5],
      [2, 0.2],
      [9, 0.77],
    ]) {
      const turn = axisAngleMat3(FACES[face].n, moveAngle({ face, k: 2 }) * fraction);
      const members = new Set(state.members({ face }));
      expect(worstOverlap(poses.map((p, i) => (members.has(i) ? mat3Mul(turn, p) : p)))).toBeLessThan(1e-7);
    }
  });

  it('can be seen through: a line down each hole meets nothing', () => {
    const ray = new THREE.Raycaster();
    const bodies = visuals.map((v) => v.group.children[0]);
    for (let f = 0; f < FACE_COUNT; f++) {
      const n = new THREE.Vector3(...FACES[f].n);
      ray.set(n.clone().multiplyScalar(4), n.clone().negate());
      expect(ray.intersectObjects(bodies)).toHaveLength(0);
    }
  });
});

/** Height n·x of the body under a point of a face plane, or -1 if the ray meets nothing there. */
function heightUnder(body: THREE.Object3D, point: Vec3, n: Vec3): number {
  const ray = new THREE.Raycaster(new THREE.Vector3(...add(point, n)), new THREE.Vector3(...scale(n, -1)));
  const hit = ray.intersectObject(body)[0];
  return hit ? dot(hit.point.toArray(), n) : -1;
}

/** How far outwards from a sticker's outline the plastic stays flat, over its points, in mm. */
function borders(body: THREE.Object3D, outline: readonly Vec3[], n: Vec3, outwards: (i: number) => Vec3): number[] {
  return outline.map((p, i) => {
    let lo = 0;
    let hi = 4 * CUT_MARGIN;
    expect(heightUnder(body, p, n)).toBeGreaterThan(1 - 1e-4);
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (heightUnder(body, add(p, scale(outwards(i), mid)), n) > 1 - 1e-4) lo = mid;
      else hi = mid;
    }
    return lo / MM;
  });
}

describe('stickers', () => {
  it('leave the same black border on every side of every flat', () => {
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(132);
    const all: number[] = [];
    const by: Record<string, number[]> = {};
    visuals.forEach((v, i) => {
      const piece = PIECES[i];
      const body = v.group.children[0];
      if (piece.kind === 'centre') {
        const f = piece.faces[0];
        const n = FACES[f].n;
        const r = ringOutlines(f);
        for (const [edge, sign] of [
          [r.outer, 1],
          [r.inner, -1],
        ] as const) {
          const points = edge.map((p) => to3D(r.basis, p));
          const out = (j: number): Vec3 => {
            const a = points[(j + points.length - 1) % points.length];
            const b = points[(j + 1) % points.length];
            const along = normalize(sub(b, a));
            const normal: Vec3 = [along[1] * n[2] - along[2] * n[1], along[2] * n[0] - along[0] * n[2], along[0] * n[1] - along[1] * n[0]];
            return scale(normal, sign);
          };
          const got = borders(body, points, n, out);
          (by[sign > 0 ? 'ring outer' : 'ring inner'] ??= []).push(...got);
          all.push(...got);
        }
      } else {
        for (const f of piece.faces) {
          const n = FACES[f].n;
          const t = tipOutline(piece, f);
          const points = t.outline.map((p) => to3D(t.basis, p));
          const out = (j: number): Vec3 => {
            const a = points[(j + points.length - 1) % points.length];
            const b = points[(j + 1) % points.length];
            const along = normalize(sub(b, a));
            return [along[1] * n[2] - along[2] * n[1], along[2] * n[0] - along[0] * n[2], along[0] * n[1] - along[1] * n[0]];
          };
          const got = borders(body, points, n, out);
          (by.tip ??= []).push(...got);
          all.push(...got);
        }
      }
    });
    // nowhere thinner than the inset; wider only where a rounded corner stands back from a sharp one
    const inset = LOOK.stickerInsetMm;
    for (const [family, widths] of Object.entries(by)) {
      const sorted = [...widths].sort((a, b) => a - b);
      console.log(`${family}: border min ${sorted[0].toFixed(3)} median ${sorted[sorted.length >> 1].toFixed(3)} max ${sorted[sorted.length - 1].toFixed(3)} mm`);
      expect(sorted[0]).toBeGreaterThan(inset - 0.07);
      expect(sorted[sorted.length >> 1]).toBeLessThan(inset + 0.15);
    }
    expect(all.length).toBeGreaterThan(1000);
    expect(RIM_MARGIN).toBeGreaterThan(CUT_MARGIN);
  });

  it('put each dot flat inside its wall', () => {
    const ray = new THREE.Raycaster();
    for (let f = 0; f < FACE_COUNT; f++) {
      const body = visuals[f].group.children[0];
      for (const h of neighbours(f)) {
        const { at: centre, normal } = dotPlace(f, h);
        const u = normalize([normal[1], -normal[0], 0.0001]);
        const w: Vec3 = [normal[1] * u[2] - normal[2] * u[1], normal[2] * u[0] - normal[0] * u[2], normal[0] * u[1] - normal[1] * u[0]];
        const side = normalize(w);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const p = add(centre, add(scale(u, (DOT.radius + 0.004) * Math.cos(a)), scale(side, (DOT.radius + 0.004) * Math.sin(a))));
          ray.set(new THREE.Vector3(...add(p, scale(normal, 0.02))), new THREE.Vector3(...scale(normal, -1)));
          const hit = ray.intersectObject(body)[0];
          expect(hit).toBeDefined();
          expect(hit.distance).toBeCloseTo(0.02, 4);
        }
      }
    }
  });
});
