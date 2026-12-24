import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { type Mat3, type Vec3, axisAngleMat3, dot, length } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { CORE_RADIUS, LOOK, MM } from '../../src/elitekilominx/config';
import { FACES, GROUP, type Move } from '../../src/elitekilominx/geometry';
import { parseSequence } from '../../src/elitekilominx/notation';
import { scrambleMoves, seeded } from '../../src/elitekilominx/scramble';
import { PIECES, PIECE_KINDS, type PieceKind, STICKERED_KINDS, STICKER_COUNT } from '../../src/elitekilominx/pieces';
import { EliteKilominxAnimator } from '../../src/elitekilominx/render/animator';
import { type BuiltShape, PROTOTYPES, buildPieceSolid, buildShapes } from '../../src/elitekilominx/render/csg';
import { buildVisuals, groupPlacement, placement } from '../../src/elitekilominx/render/meshes';
import { EliteKilominxState } from '../../src/elitekilominx/state';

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
  prototypes = Object.fromEntries(PIECE_KINDS.map((k) => [k, buildPieceSolid(wasm, PROTOTYPES[k])])) as Record<PieceKind, Manifold>;
  solids = PIECES.map((p) => prototypes[p.kind].transform(mat4(GROUP[placement(p)])));
}, 120_000);

/** Asking the kernel for a box is slow next to comparing two, and every pair of pieces is compared. */
const boxes = new WeakMap<Manifold, ReturnType<Manifold['boundingBox']>>();
const boxOf = (m: Manifold) => {
  let box = boxes.get(m);
  if (!box) boxes.set(m, (box = m.boundingBox()));
  return box;
};
const boxesMeet = (a: Manifold, b: Manifold): boolean => {
  const [x, y] = [boxOf(a), boxOf(b)];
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
    for (const kind of PIECE_KINDS) {
      const m = prototypes[kind];
      expect(m.status(), kind).toBe('NoError');
      const parts = m.decompose();
      expect(parts, kind).toHaveLength(1);
      parts.forEach((p) => p.delete());
      // the outer arm is a sliver, about 10 mm³
      expect(m.volume() / MM ** 3, kind).toBeGreaterThan(2);
    }
  });

  it('turned into place, a piece is the piece built there', () => {
    // one of each kind away from the prototype: the same volume in the same box
    for (const kind of PIECE_KINDS) {
      const i = PIECES.map((p) => p.kind).lastIndexOf(kind);
      const built = buildPieceSolid(wasm, PIECES[i]);
      expect(solids[i].volume() / built.volume(), kind).toBeCloseTo(1, 2);
      expect(shared(solids[i], built) / built.volume(), kind).toBeGreaterThan(0.98);
      built.delete();
    }
  });

  it('stay inside the dodecahedron and outside the core', () => {
    let out = -Infinity;
    let deep = Infinity;
    for (const m of solids) {
      const mesh = m.getMesh();
      for (let v = 0; v < mesh.vertProperties.length; v += mesh.numProp) {
        const p: Vec3 = [mesh.vertProperties[v], mesh.vertProperties[v + 1], mesh.vertProperties[v + 2]];
        for (const f of FACES) out = Math.max(out, dot(f.n, p) - 1);
        deep = Math.min(deep, length(p));
      }
    }
    expect(out).toBeLessThan(1e-4);
    expect(deep).toBeGreaterThan(CORE_RADIUS);
  });

  it('do not overlap at rest', () => {
    let worst = 0;
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) worst = Math.max(worst, shared(solids[i], solids[j]));
    }
    expect(worst).toBeLessThan(CONTACT);
  }, 120_000);

  it('do not overlap part way through a turn, of the face or of a slice', () => {
    // from solved and from a scrambled position
    const scrambled = EliteKilominxState.solved();
    for (const m of scrambleMoves(seeded(9))) scrambled.apply(m);
    for (const state of [EliteKilominxState.solved(), scrambled]) {
      const posed = solids.map((m, i) => m.transform(mat4(state.pose(i))));
      for (const layer of [0, 1, 2]) {
        const face = 2;
        const moving = state.members({ face, layer });
        const set = new Set(moving);
        const still = PIECES.map((_, i) => i).filter((i) => !set.has(i));
        for (const degrees of [13, 36, 59]) {
          const turn = mat4(axisAngleMat3(FACES[face].n, (degrees * Math.PI) / 180));
          let worst = 0;
          for (const i of moving) {
            const turned = posed[i].transform(turn);
            for (const j of still) worst = Math.max(worst, shared(turned, posed[j]));
            turned.delete();
          }
          expect(worst, `${layer ? layer + 1 : ''}${FACES[face].name} ${degrees}°`).toBeLessThan(CONTACT);
        }
      }
      posed.forEach((m) => m.delete());
    }
  }, 600_000);
});

describe('stickers', () => {
  /** The flat of a piece's face, seen face-on: the slice just under it. */
  const plateau = (kind: PieceKind, face: number, basis: BuiltShape['stickers'][number]['basis']): [number, number][] => {
    const { u, w, normal: n } = basis;
    const top = prototypes[kind].transform([u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, 0, 0, 0, 1]);
    const slice = top.slice(1 - 2e-5);
    const polygons = slice.toPolygons();
    expect(polygons, `${kind} face ${face}`).toHaveLength(1);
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

  it('are 540: three on a corner, two on a wing, one on a centre', () => {
    const { visuals } = buildVisuals(shapes);
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(STICKER_COUNT);
    expect(PIECE_KINDS.map((k) => shapes[k].stickers.length)).toEqual([3, 2, 2, 1, 1, 1, 1, 0, 0, 0]);
  });

  it('keep the same black border all round, on the plastic', () => {
    for (const kind of STICKERED_KINDS) {
      for (const s of shapes[kind].stickers) {
        const flat = plateau(kind, s.face, s.basis);
        const gaps = s.outline.map((p) => {
          expect(inside(p, flat)).toBe(true);
          return Math.min(...flat.map((a, i) => toSegment(p, a, flat[(i + 1) % flat.length]))) / MM;
        });
        // along the sides the border is exactly borderMm; round the corners the sticker pulls in further
        expect(Math.min(...gaps), kind).toBeGreaterThan(LOOK.borderMm - 0.05);
        expect(gaps.filter((g) => g < LOOK.borderMm + 0.05).length, kind).toBeGreaterThan(gaps.length / 5);
      }
    }
  });

  it('are the same on every face of a corner and of a wing', () => {
    const area = (p: readonly (readonly number[])[]) =>
      Math.abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;
    for (const kind of ['corner', 'wing', 'midwing'] as const) {
      const areas = shapes[kind].stickers.map((s) => area(s.outline));
      for (const a of areas) expect(a / areas[0], kind).toBeCloseTo(1, 2);
    }
  });
});

describe('animator', () => {
  it('ends every turn, and its undo, with the meshes exactly on the state', () => {
    const { visuals } = buildVisuals(shapes);
    const animator = new EliteKilominxAnimator(visuals, EliteKilominxState.solved());
    const expected = EliteKilominxState.solved();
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
    const moves = parseSequence("R 2U' DBL2 3F BR2' R");
    play(moves);
    play([...moves].reverse().map((m) => ({ ...m, k: -m.k })));
    expect(expected.isSolved()).toBe(true);
  });
});
