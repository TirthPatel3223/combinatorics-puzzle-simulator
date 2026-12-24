import type { Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { type Mat3, type Vec3, axisAngleMat3, dot, length } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { CORE_RADIUS, LOOK, MM } from '../../src/kilominx8/config';
import { FACES, GROUP, type Move } from '../../src/kilominx8/geometry';
import { parseSequence } from '../../src/kilominx8/notation';
import { scrambleMoves, seeded } from '../../src/kilominx8/scramble';
import { KINDS, PIECES, PIECE_COUNT, PIECE_KINDS, type PieceKind, STICKER_COUNT, isStickered } from '../../src/kilominx8/pieces';
import { Kilominx8Animator } from '../../src/kilominx8/render/animator';
import { type BuiltShape, PROTOTYPES, buildPieceSolid, buildShapes } from '../../src/kilominx8/render/csg';
import { Kilominx8Visuals, rotationQuaternion } from '../../src/kilominx8/render/meshes';
import { Kilominx8State } from '../../src/kilominx8/state';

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
  solids = new Array<Manifold>(PIECE_COUNT);
  for (const { kind, pieces, home } of KINDS) {
    pieces.forEach((i, n) => (solids[i] = prototypes[kind].transform(mat4(GROUP[home[n]]))));
  }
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
    for (const kind of PIECE_KINDS) {
      const m = prototypes[kind];
      expect(m.status(), kind).toBe('NoError');
      const parts = m.decompose();
      expect(parts, kind).toHaveLength(1);
      parts.forEach((p) => p.delete());
      // the smallest is the tip, 63 mm³
      expect(m.volume() / MM ** 3, kind).toBeGreaterThan(50);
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

  /** Pairs of pieces that can touch: their boxes meet. Found by a sweep along x, since there are 962. */
  const pairs = (a: readonly Manifold[], b: readonly Manifold[], same = false): [number, number][] => {
    const boxes = (ms: readonly Manifold[]) => ms.map((m, i) => ({ i, ...m.boundingBox() })).sort((p, q) => p.min[0] - q.min[0]);
    const [A, B] = [boxes(a), boxes(b)];
    const out: [number, number][] = [];
    for (const p of A) {
      for (const q of B) {
        if (q.min[0] >= p.max[0]) break;
        if (q.max[0] <= p.min[0] || (same && q.i <= p.i)) continue;
        if ([1, 2].every((k) => p.min[k] < q.max[k] && q.min[k] < p.max[k])) out.push([p.i, q.i]);
      }
    }
    return out;
  };

  it('do not overlap at rest', () => {
    // by symmetry it is enough to look at the first piece of every kind against all the others
    let worst = 0;
    for (const { pieces } of KINDS) {
      for (const [, j] of pairs([solids[pieces[0]]], solids)) {
        if (j !== pieces[0]) worst = Math.max(worst, shared(solids[pieces[0]], solids[j]));
      }
    }
    expect(worst).toBeLessThan(CONTACT);
  });

  it.each([0, 1, 2, 3])('do not overlap part way through a turn of layer %i', (layer) => {
    // a turn is about an axis that every cut of the layer is round, so one position stands for all; it is
    // looked at from solved and from a scrambled one, and only near the axis's own fifth
    const scrambled = Kilominx8State.solved();
    for (const m of scrambleMoves(seeded(9))) scrambled.apply(m);
    for (const [state, angles] of [[Kilominx8State.solved(), [13, 36]], [scrambled, [23]]] as const) {
      const face = 2;
      const posed = solids.map((m, i) => m.transform(mat4(state.pose(i))));
      const moving = state.members({ face, layer });
      const set = new Set(moving);
      const still = posed.filter((_, i) => !set.has(i));
      for (const degrees of angles) {
        const turn = mat4(axisAngleMat3(FACES[face].n, (degrees * Math.PI) / 180));
        const turned = moving.map((i) => posed[i].transform(turn));
        let worst = 0;
        for (const [i, j] of pairs(turned, still)) worst = Math.max(worst, shared(turned[i], still[j]));
        expect(worst, `${degrees}°`).toBeLessThan(CONTACT);
        turned.forEach((m) => m.delete());
      }
      posed.forEach((m) => m.delete());
    }
  }, 120_000);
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

  it('are 972: three on a corner, two on a wing, one on a centre piece or a cap', () => {
    const visuals = new Kilominx8Visuals(shapes);
    expect(visuals.kinds.reduce((n, k) => n + k.stickers.length * k.kind.pieces.length, 0)).toBe(STICKER_COUNT);
    for (const k of PIECE_KINDS) expect(shapes[k].stickers.length, k).toBe(PROTOTYPES[k].stickers.length);
  });

  it('have the colour of the face they lie on', () => {
    const visuals = new Kilominx8Visuals(shapes);
    PIECES.forEach((p, i) => {
      const at = p.stickers.map((_, s) => visuals.stickerColorFace(i, s)).sort((a, b) => a - b);
      expect(at, `piece ${i}`).toEqual(p.stickers);
    });
  });

  it('keep the same black border all round, on the plastic', () => {
    for (const kind of PIECE_KINDS.filter(isStickered)) {
      const border = kind === 'cap' ? LOOK.capBorderMm : LOOK.borderMm;
      for (const s of shapes[kind].stickers) {
        const flat = plateau(kind, s.face, s.basis);
        const gaps = s.outline.map((p) => {
          expect(inside(p, flat)).toBe(true);
          return Math.min(...flat.map((a, i) => toSegment(p, a, flat[(i + 1) % flat.length]))) / MM;
        });
        // along the sides the border is exactly the kind's; round the corners the sticker pulls in further
        expect(Math.min(...gaps), kind).toBeGreaterThan(border - 0.05);
        expect(gaps.filter((g) => g < border + 0.05).length, kind).toBeGreaterThan(gaps.length / 5);
      }
    }
  });

  it('are the same on every face of a corner and of a wing', () => {
    const area = (p: readonly (readonly number[])[]) =>
      Math.abs(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)) / 2;
    for (const kind of ['corner', 'wing1', 'wing2', 'wing3'] as const) {
      const areas = shapes[kind].stickers.map((s) => area(s.outline));
      for (const a of areas) expect(a / areas[0], kind).toBeCloseTo(1, 2);
    }
  });
});

describe('animator', () => {
  it('ends every turn, and its undo, with the meshes exactly on the state', () => {
    const visuals = new Kilominx8Visuals(shapes);
    const animator = new Kilominx8Animator(visuals, Kilominx8State.solved());
    const expected = Kilominx8State.solved();
    const m = new THREE.Matrix4();
    const got = new THREE.Quaternion();
    const play = (moves: readonly Move[]) => {
      for (const move of moves) {
        animator.enqueue(move, 100);
        expected.apply(move);
      }
      for (let now = 0; animator.busy; now += 1000) animator.update(now);
      for (const { kind, body, stickers } of visuals.kinds) {
        kind.pieces.forEach((piece, i) => {
          const want = rotationQuaternion(expected.pose(piece)).multiply(rotationQuaternion(GROUP[kind.home[i]]));
          for (const mesh of [body, ...stickers]) {
            mesh.getMatrixAt(i, m);
            got.setFromRotationMatrix(m);
            if (Math.abs(got.dot(want)) < 1 - 1e-6) throw new Error(`piece ${piece} is out of place`);
          }
        });
      }
    };
    const moves = parseSequence("R 2U' DBL2 4F 3BR2' R");
    play(moves);
    expect(expected.isSolved()).toBe(false);
    play([...moves].reverse().map((x) => ({ ...x, k: -x.k })));
    expect(expected.isSolved()).toBe(true);
  });
});
