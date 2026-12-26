import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { type Mat3, type Vec3, axisAngleMat3, dot } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { LOOK, MM } from '../../src/kilominx/config';
import { FACES, GROUP, type Move } from '../../src/kilominx/geometry';
import { parseSequence } from '../../src/kilominx/notation';
import { PIECES, type PieceKind, STICKER_COUNT } from '../../src/kilominx/pieces';
import { KilominxAnimator } from '../../src/kilominx/render/animator';
import { type BuiltShape, PROTOTYPES, buildPieceSolid, buildShapes, dodecahedronVertices } from '../../src/kilominx/render/csg';
import { buildVisuals, groupPlacement, placement } from '../../src/kilominx/render/meshes';
import { KilominxState } from '../../src/kilominx/state';

/** A volume of 0.01 mm³ in model units: the most two pieces may share. */
const CONTACT = 0.01 * MM ** 3;

let wasm: ManifoldToplevel;
let shapes: Record<PieceKind, BuiltShape>;
/** Every piece's exact solid in its solved place. */
let solids: Manifold[];
let prototypes: Record<PieceKind, Manifold>;

const mat4 = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  shapes = buildShapes(wasm);
  prototypes = {
    corner: buildPieceSolid(wasm, PROTOTYPES.corner),
    edge: buildPieceSolid(wasm, PROTOTYPES.edge),
    centre: buildPieceSolid(wasm, PROTOTYPES.centre),
  };
  solids = PIECES.map((p) => prototypes[p.kind].transform(mat4(GROUP[placement(p)])));
}, 120_000);

const boxesMeet = (a: Manifold, b: Manifold): boolean => {
  const [x, y] = [a.boundingBox(), b.boundingBox()];
  return [0, 1, 2].every((i) => x.min[i] < y.max[i] && y.min[i] < x.max[i]);
};

function shared(a: Manifold, b: Manifold): number {
  if (!boxesMeet(a, b)) return 0;
  const both = a.intersect(b);
  const v = both.volume();
  both.delete();
  return v;
}

describe('solids', () => {
  it('are one watertight part each', () => {
    for (const kind of ['corner', 'edge', 'centre'] as const) {
      const m = prototypes[kind];
      expect(m.status(), kind).toBe('NoError');
      const parts = m.decompose();
      expect(parts, kind).toHaveLength(1);
      parts.forEach((p) => p.delete());
      expect(m.volume(), kind).toBeGreaterThan(0.005);
    }
  });

  it('turned into place, a piece is the piece built there', () => {
    // one of each kind away from the prototype: the same volume in the same box
    for (const kind of ['corner', 'edge', 'centre'] as const) {
      const i = PIECES.map((p) => p.kind).lastIndexOf(kind);
      const built = buildPieceSolid(wasm, PIECES[i]);
      expect(solids[i].volume() / built.volume(), kind).toBeCloseTo(1, 2);
      expect(shared(solids[i], built) / built.volume(), kind).toBeGreaterThan(0.99);
      built.delete();
    }
  });

  it('stay inside the dodecahedron, the corners filling most of it', () => {
    for (const m of solids) {
      const mesh = m.getMesh();
      let worst = -Infinity;
      for (let v = 0; v < mesh.vertProperties.length; v += mesh.numProp) {
        const p: Vec3 = [mesh.vertProperties[v], mesh.vertProperties[v + 1], mesh.vertProperties[v + 2]];
        for (const f of FACES) worst = Math.max(worst, dot(f.n, p) - 1);
      }
      expect(worst).toBeLessThan(1e-4);
    }
    const hull = wasm.Manifold.hull(dodecahedronVertices() as [number, number, number][]);
    const total = solids.reduce((v, m) => v + m.volume(), 0);
    // the rest is the core (0.90 of the 5.55), the gaps, the bevels and the recessed star
    expect(total / hull.volume()).toBeGreaterThan(0.72);
    expect(total / hull.volume()).toBeLessThan(0.85);
    hull.delete();
  });

  it('do not overlap at rest', () => {
    let worst = 0;
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) worst = Math.max(worst, shared(solids[i], solids[j]));
    }
    expect(worst).toBeLessThan(CONTACT);
  }, 120_000);

  it('do not overlap part way through a turn', () => {
    const state = KilominxState.solved();
    for (const face of [0, 2]) {
      const moving = state.members({ face });
      const still = PIECES.map((_, i) => i).filter((i) => !moving.includes(i));
      for (const degrees of [13, 36, 59]) {
        const turn = mat4(axisAngleMat3(FACES[face].n, (degrees * Math.PI) / 180));
        let worst = 0;
        for (const i of moving) {
          const turned = solids[i].transform(turn);
          for (const j of still) worst = Math.max(worst, shared(turned, solids[j]));
          turned.delete();
        }
        expect(worst, `${FACES[face].name} ${degrees}°`).toBeLessThan(CONTACT);
      }
    }
  }, 120_000);
});

describe('stickers', () => {
  /** The flat of the corner's face, seen face-on: the slice just under it. */
  const plateau = (face: number, basis: BuiltShape['stickers'][number]['basis']): [number, number][] => {
    const { u, w, normal: n } = basis;
    const top = prototypes.corner.transform([u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1]);
    const slice = top.slice(1 - 2e-5);
    const polygons = slice.toPolygons();
    expect(polygons, `face ${face}`).toHaveLength(1);
    slice.delete();
    top.delete();
    return polygons[0] as [number, number][];
  };

  const toSegment = (p: readonly number[], a: readonly number[], b: readonly number[]): number => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  };

  const inside = (p: readonly number[], poly: readonly (readonly number[])[]): boolean => {
    let odd = false;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) odd = !odd;
    });
    return odd;
  };

  it('are 60, three on every corner', () => {
    const { visuals } = buildVisuals(shapes);
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
    expect(shapes.corner.stickers).toHaveLength(3);
    expect(shapes.edge.stickers).toHaveLength(0);
    expect(shapes.centre.stickers).toHaveLength(0);
  });

  it('keep the same black border all round, on the plastic', () => {
    for (const s of shapes.corner.stickers) {
      const flat = plateau(s.face, s.basis);
      const gaps = s.outline.map((p) => {
        expect(inside(p, flat)).toBe(true);
        return Math.min(...flat.map((a, i) => toSegment(p, a, flat[(i + 1) % flat.length]))) / MM;
      });
      // along the sides the border is exactly borderMm; round the corners the sticker pulls in further
      expect(Math.min(...gaps)).toBeGreaterThan(LOOK.borderMm - 0.05);
      expect(gaps.filter((g) => g < LOOK.borderMm + 0.05).length).toBeGreaterThan(gaps.length / 5);
    }
  });

  it('are the same on all three faces of a corner', () => {
    const area = (p: readonly (readonly number[])[]) =>
      Math.abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;
    const areas = shapes.corner.stickers.map((s) => area(s.outline));
    for (const a of areas) expect(a / areas[0]).toBeCloseTo(1, 3);
  });
});

describe('animator', () => {
  it('ends every turn, and its undo, with the meshes exactly on the state', () => {
    const { visuals } = buildVisuals(shapes);
    const animator = new KilominxAnimator(visuals, KilominxState.solved());
    const expected = KilominxState.solved();
    const want = new THREE.Quaternion();
    const play = (moves: readonly Move[]) => {
      for (const m of moves) {
        animator.enqueue(m, 100);
        expected.apply(m);
      }
      for (let now = 0; animator.busy; now += 1000) animator.update(now);
      visuals.forEach((v, i) => {
        groupPlacement(expected.pose(i), want);
        expect(Math.abs(v.group.quaternion.dot(want))).toBeCloseTo(1, 10);
      });
    };
    const moves = parseSequence("R U' DBL2 F BR2' R");
    play(moves);
    play([...moves].reverse().map((m) => ({ ...m, k: -m.k })));
    expect(expected.isSolved()).toBe(true);
  });
});
