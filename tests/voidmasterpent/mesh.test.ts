/** The real plastic, with manifold-3d: one solid per piece, no contact at rest or mid-turn, the see-through hollow and even borders. */

import type { CrossSection, Manifold, ManifoldToplevel, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type P2 } from '../../src/render/polygon2d';
import { type Vec3, cross, dot, normalize } from '../../src/puzzle/vec';
import { HOLLOW } from '../../src/voidmasterpent/config';
import { FACES, FACE_COUNT, GROUP, type Move, moveAngle, opposite } from '../../src/voidmasterpent/geometry';
import { PIECES, PIECE_COUNT, PIECE_KINDS } from '../../src/voidmasterpent/pieces';
import { buildShapes, buildVisuals, placing, stickerOutline } from '../../src/voidmasterpent/render/meshes';
import { DIMS, FLAT_BORDER, pieceSolids } from '../../src/voidmasterpent/render/solids';
import { scrambleMoves, seeded } from '../../src/voidmasterpent/scramble';
import { VoidMasterPentState } from '../../src/voidmasterpent/state';
import { MM } from '../../src/voidmasterpent/config';

let wasm: ManifoldToplevel;
/** Every piece's plastic in its solved place (the void puzzle), and the centres' caps. */
let bodies: Manifold[];
let caps: (Manifold | null)[];

/** A row-major 3x3 as manifold's column-major 4x4. */
const mat4 = (m: readonly number[]): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  const templates = PIECE_KINDS.map((k) => PIECES.find((p) => p.kind === k)!);
  const solids = pieceSolids(wasm, templates);
  bodies = [];
  caps = [];
  for (const piece of PIECES) {
    const k = PIECE_KINDS.indexOf(piece.kind);
    const turn = mat4(GROUP[placing(templates[k], piece)]);
    bodies.push(solids[k].body.transform(turn));
    caps.push(solids[k].cap?.transform(turn) ?? null);
  }
}, 120_000);

const overlapBox = (a: Manifold, b: Manifold): boolean => {
  const p = a.boundingBox();
  const q = b.boundingBox();
  return [0, 1, 2].every((i) => p.min[i] < q.max[i] - 1e-9 && q.min[i] < p.max[i] - 1e-9);
};
const shared = (a: Manifold, b: Manifold): number => {
  if (!overlapBox(a, b)) return 0;
  const both = a.intersect(b);
  const v = both.volume();
  both.delete();
  return v;
};
/** Worst shared volume between two pieces, in mm³. */
const MM3 = 1 / MM ** 3;
const worst = (list: readonly Manifold[], pairs: (i: number, j: number) => boolean): number => {
  let most = 0;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) if (pairs(i, j)) most = Math.max(most, shared(list[i], list[j]) * MM3);
  }
  return most;
};

describe('plastic', () => {
  it('is one solid per piece, outside the hollow', () => {
    for (let i = 0; i < PIECE_COUNT; i++) {
      expect(bodies[i].decompose(), `piece ${i} ${PIECES[i].kind}`).toHaveLength(1);
      expect(bodies[i].volume()).toBeGreaterThan(0.01);
      const mesh = bodies[i].getMesh();
      let nearest = 9;
      for (let v = 0; v < mesh.vertProperties.length; v += mesh.numProp) {
        nearest = Math.min(nearest, Math.hypot(mesh.vertProperties[v], mesh.vertProperties[v + 1], mesh.vertProperties[v + 2]));
      }
      expect(nearest).toBeGreaterThan(HOLLOW - 1e-3);
    }
    for (const cap of caps) if (cap) expect(cap.decompose()).toHaveLength(1);
  });

  it('touches nothing at rest, caps in or out', () => {
    expect(worst(bodies, () => true)).toBeLessThan(0.01);
    const all = [...bodies, ...caps.filter((c): c is Manifold => !!c)];
    expect(worst(all, (_, j) => j >= bodies.length)).toBeLessThan(0.01);
  }, 120_000);

  it('touches nothing part of the way through a face turn or a slice, solved or scrambled', () => {
    const turns: Move[] = [
      { face: 1, k: 1, layer: 0 },
      { face: 1, k: 1, layer: 1 },
      { face: opposite(2), k: -2, layer: 0 },
    ];
    for (const scrambled of [false, true]) {
      const state = VoidMasterPentState.solved();
      if (scrambled) for (const m of scrambleMoves(seeded(5))) state.apply(m);
      const posed = bodies.map((b, i) => b.transform(mat4(state.pose(i))));
      for (const move of turns) {
        const members = new Set(state.members(move));
        const axis = FACES[move.face].n;
        for (const part of [0.13, 0.5, 0.82]) {
          const angle = moveAngle(move) * part;
          const c = Math.cos(angle);
          const s = Math.sin(angle);
          const [x, y, z] = axis;
          const spin = [
            c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s,
            y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s,
            z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c),
          ];
          const now = posed.map((b, i) => (members.has(i) ? b.transform(mat4(spin)) : b));
          expect(worst(now, (i, j) => members.has(i) !== members.has(j))).toBeLessThan(0.01);
          now.forEach((m, i) => members.has(i) && m.delete());
        }
      }
      posed.forEach((m) => m.delete());
    }
  }, 300_000);

  it('can be seen through along every axis: the holes line up over an empty hollow', () => {
    for (let f = 0; f < 6; f++) {
      const n = FACES[f].n;
      const u = normalize(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n));
      const w = cross(n, u);
      // a thin rod along the axis, as far as the narrowest part of the funnels allows
      const rod = wasm.Manifold.cylinder(2.4, 0.09, 0.09, 32, true).transform([...u, 0, ...w, 0, ...n, 0, 0, 0, 0, 1]);
      const open = bodies.reduce((v, b) => v + shared(b, rod), 0);
      expect(open).toBe(0);
      // with the caps in, both ends are closed
      const closed = caps.reduce((v, c) => v + (c ? shared(c, rod) : 0), 0);
      expect(closed).toBeGreaterThan(0);
      rod.delete();
    }
  });
});

describe('stickers', () => {
  /** Distance from p to a closed polyline. */
  const distance = (p: P2, rings: readonly (readonly P2[])[]): number => {
    let best = 9;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const d = [b[0] - a[0], b[1] - a[1]];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
        best = Math.min(best, Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]));
      }
    }
    return best;
  };
  const inside = (p: P2, ring: readonly P2[]): boolean => {
    let odd = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = [ring[i], ring[j]];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    }
    return odd;
  };

  it('all sit inside the flat of their plastic with the same black border round each', () => {
    const borders: number[] = [];
    for (let i = 0; i < PIECE_COUNT; i++) {
      const piece = PIECES[i];
      for (const sticker of piece.stickers) {
        const outline = stickerOutline(sticker, piece.kind)!;
        expect(outline).not.toBeNull();
        const { u, w, normal } = outline.basis;
        // the face's frame as x, y, z, so that the plastic can be sliced just under its surface
        const flat = (piece.kind === 'centre' ? caps[i]! : bodies[i]).transform([
          u[0], w[0], normal[0], 0, u[1], w[1], normal[1], 0, u[2], w[2], normal[2], 0, 0, 0, 0, 1,
        ]);
        const height = 1 - 2e-4;
        const section: CrossSection = flat.slice(height);
        const rings = section.toPolygons() as P2[][];
        expect(rings).toHaveLength(1);
        const origin: Vec3 = sticker.polygon[0];
        const shift: P2 = [dot(origin, u), dot(origin, w)];
        const points = outline.flat.map((p): P2 => [p[0] + shift[0], p[1] + shift[1]]);
        for (const p of points) expect(inside(p, rings[0])).toBe(true);
        borders.push(Math.min(...points.map((p) => distance(p, rings))) / MM);
        section.delete();
        flat.delete();
      }
    }
    expect(borders).toHaveLength(192);
    const min = Math.min(...borders);
    const max = Math.max(...borders);
    console.log(`sticker border ${min.toFixed(3)} to ${max.toFixed(3)} mm (designed ${(FLAT_BORDER / MM).toFixed(3)})`);
    expect(min).toBeGreaterThan(FLAT_BORDER / MM - 0.08);
    expect(max).toBeLessThan(FLAT_BORDER / MM + 0.12);
  });

  it('are built into the scene: 122 groups, 12 caps hidden, 192 stickers', () => {
    const { visuals } = buildVisuals(buildShapes(wasm));
    expect(visuals).toHaveLength(PIECE_COUNT);
    expect(visuals.filter((v) => v.cap && !v.cap.visible)).toHaveLength(FACE_COUNT);
    expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(192);
    expect(DIMS.cap).toBeGreaterThan(0);
  });
});
