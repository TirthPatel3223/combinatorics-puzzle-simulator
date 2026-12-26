import { expect, it } from 'vitest';
import { LOOK, MM } from '../../src/curvydino4/config';
import { AXES, EDGE_NEIGHBOURS, FACE_NORMAL, GROUP } from '../../src/curvydino4/geometry';
import { COUNT, PIECES, PIECE_KINDS, PROTOTYPES, cutsOf } from '../../src/curvydino4/pieces';
import { bodyDistance, faceFrame, roundedDodecahedron } from '../../src/curvydino4/render/body';
import { buildShapes, buildSolid } from '../../src/curvydino4/render/csg';
import { placement } from '../../src/curvydino4/render/meshes';
import { cutOnFace, ridgesOf, stickerOutlines } from '../../src/curvydino4/render/outline';
import { DinominxState } from '../../src/curvydino4/state';
import { type Mat3, add, axisAngleMat3, mat3Mul, scale } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const solids = Object.fromEntries(PIECE_KINDS.map((k) => [k, buildSolid(wasm, k)]));

it('makes one watertight solid with every sticker for each kind', () => {
  const shapes = buildShapes(wasm);
  let total = 0;
  for (const k of PIECE_KINDS) {
    const parts = solids[k].decompose();
    expect(parts.length, k).toBe(1);
    expect(solids[k].status(), k).toBe('NoError');
    parts.forEach((m) => m.delete());
    expect(shapes[k].stickers.map((s) => s.face), k).toEqual([...PROTOTYPES[k].faces]);
    total += COUNT[k] * solids[k].volume();
  }
  // Gaps and rounded edges take the rest.
  const whole = roundedDodecahedron(wasm);
  expect(total / whole.volume()).toBeGreaterThan(0.95);
  expect(total / whole.volume()).toBeLessThan(1);
  whole.delete();
}, 60_000);

it('gives every sticker one border, the same distance from every edge of its piece', () => {
  const margin = LOOK.stickerMarginMm * MM;
  const sides = { corner: 5, wing: 3, edge: 4, star: 4, core: 5 };
  for (const k of PIECE_KINDS) {
    const piece = PROTOTYPES[k];
    for (const face of piece.faces) {
      const loops = stickerOutlines(wasm, piece, face, margin, LOOK.stickerCornerMm * MM);
      expect(loops, k).toHaveLength(1);
      const touched = new Set<string>();
      let onMargin = 0;
      const { u, w, n } = faceFrame(face);
      for (const [x, y] of loops[0]) {
        const gaps: [string, number][] = ridgesOf(face).map((r, i) => [`ridge${i}`, r.d - r.m[0] * x - r.m[1] * y]);
        for (const c of cutsOf(piece)) {
          const s = cutOnFace(c, face);
          if (s) gaps.push([`${c.axis}:${c.radius}`, Math.abs(s.r - Math.hypot(x - s.c[0], y - s.c[1]))]);
        }
        gaps.sort((a, b) => a[1] - b[1]);
        expect(gaps[0][1], k).toBeGreaterThan(margin - 1e-4);
        if (gaps[0][1] < margin + 1e-4) {
          onMargin++;
          touched.add(gaps[0][0]);
        }
        // On the flat of the plastic, clear of the rounded ridge.
        expect(Math.abs(bodyDistance(add(n, add(scale(u, x), scale(w, y)))))).toBeLessThan(1e-6);
      }
      expect(touched.size, k).toBe(sides[k]);
      expect(onMargin / loops[0].length, k).toBeGreaterThan(0.4);
    }
  }
});

it('puts every piece on the faces it belongs to', () => {
  PIECES.forEach((p) => {
    const m = GROUP[placement(p)];
    const at = PROTOTYPES[p.kind].faces.map((f) => FACE_NORMAL.findIndex((q) => {
      const n = FACE_NORMAL[f];
      const t = [0, 1, 2].map((r) => m[3 * r] * n[0] + m[3 * r + 1] * n[1] + m[3 * r + 2] * n[2]);
      return t[0] * q[0] + t[1] * q[1] + t[2] * q[2] > 0.99;
    }));
    expect([...at].sort((a, b) => a - b)).toEqual([...p.faces].sort((a, b) => a - b));
  });
});

const mat4 = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as Parameters<(typeof solids)[string]['transform']>[0];

it('keeps the pieces apart, solved and part way through every kind of turn', () => {
  // The corner, its neighbours' layers and the core, with sharp edges (the rounded ones lie inside these).
  const start = DinominxState.solved();
  const near = PIECES.flatMap((p, i) => (p.kind === 'core' || [0, ...EDGE_NEIGHBOURS[0]].some((a) => start.level(i, a)) ? [i] : []));
  const sharp = Object.fromEntries(PIECE_KINDS.map((k) => [k, buildSolid(wasm, k, null)]));
  const clash = (turned: ReadonlySet<number>, angle: number) => {
    const all = near.map((i) => {
      const home = GROUP[placement(PIECES[i])];
      return sharp[PIECES[i].kind].transform(mat4(turned.has(i) ? mat3Mul(axisAngleMat3(AXES[0], angle), home) : home));
    });
    const a = wasm.Manifold.compose(all.filter((_, n) => turned.has(near[n])));
    const b = all.filter((_, n) => !turned.has(near[n]));
    let v = 0;
    for (const m of b) {
      const x = a.intersect(m);
      v += x.volume() / MM ** 3;
      x.delete();
    }
    [...all, a].forEach((m) => m.delete());
    return v;
  };
  for (const layer of ['outer', 'inner', 'both'] as const) {
    const moving = new Set(start.members({ axis: 0, layer }));
    for (const angle of [0, 0.3, 1, 1.7]) expect(clash(moving, angle), `${layer} ${angle}`).toBeLessThan(0.01);
  }
}, 120_000);
