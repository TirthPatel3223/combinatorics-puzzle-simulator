import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MoveHistory } from '../../src/puzzle/history';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { insetConvex, to2D } from '../../src/render/polygon2d';
import { CUT, HEX_DISTANCE, LOOK, MM } from '../../src/tuttstarminx/config';
import { FACE_DISTANCE, FACE_NORMALS, HEXAGONS } from '../../src/tuttstarminx/geometry';
import { type AppliedTurn, invertTurn, thirdTurn, turnOf } from '../../src/tuttstarminx/notation';
import { PIECES, SHAPES } from '../../src/tuttstarminx/pieces';
import { StarminxAnimator } from '../../src/tuttstarminx/render/animator';
import { CUT_MARGIN, FLAT_BORDER, RIM_MARGIN, bodyPoints, buildVisuals, stickerOutline } from '../../src/tuttstarminx/render/meshes';
import { partAt } from '../../src/tuttstarminx/render/picking';
import { generateScramble } from '../../src/tuttstarminx/scramble';
import { StarminxState } from '../../src/tuttstarminx/state';

const { visuals } = buildVisuals();
const mesh = (id: number, k: number) => visuals[id].group.children[k] as THREE.Mesh;
const verts = (g: THREE.BufferGeometry): THREE.Vector3[] => {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
};

describe('meshes', () => {
  it('draws 182 pieces with 252 stickers', () => {
    expect(visuals).toHaveLength(182);
    expect(visuals.reduce((n, v) => n + v.group.children.length - 1, 0)).toBe(252);
  });

  it('keeps bodies inside their cells, so neighbours never overlap and turns clear each other', () => {
    for (const s of SHAPES) {
      for (const p of bodyPoints(s.poly))
        for (const f of s.poly.faces) {
          const outer = FACE_NORMALS.some((n, k) => dot(n, f.plane.n) > 1 - 1e-9 && Math.abs(FACE_DISTANCE(k) - f.plane.d) < 1e-9);
          const over = dot(f.plane.n, [p.x, p.y, p.z]) - f.plane.d;
          expect(over).toBeLessThan(outer ? 1e-7 : -LOOK.gapMm * MM * 0.5 + 1e-7);
        }
    }
  });

  it('has the same black border on every side of every sticker', () => {
    expect(CUT_MARGIN - (LOOK.gapMm / 2 + LOOK.bevelOuterMm) * MM).toBeCloseTo(FLAT_BORDER, 12);
    expect(RIM_MARGIN - LOOK.edgeRoundMm * MM).toBeCloseTo(FLAT_BORDER, 12);
    for (const s of SHAPES)
      for (const k of s.stickers) {
        const { basis, outline } = stickerOutline(k.polygon, k.normal);
        // Distance from the sticker to each side of its cell, over all stickers of the piece.
        const m = k.polygon.length;
        const flat = k.polygon.map((p) => to2D(basis, p));
        for (let i = 0; i < m; i++) {
          const [a, b] = [flat[i], flat[(i + 1) % m]];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const gap = Math.min(...outline.map((q) => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l));
          expect(gap / MM).toBeGreaterThan(Math.min(CUT_MARGIN, RIM_MARGIN) / MM - 1e-6);
          expect(gap / MM).toBeLessThan(Math.max(CUT_MARGIN, RIM_MARGIN) / MM + 1e-6);
        }
        expect(insetConvex(outline, 0.2 * MM)).not.toBeNull();
      }
  });

  it('has flat, outward stickers just above the plastic', () => {
    PIECES.forEach((p, id) =>
      p.faces.forEach((f, k) => {
        const m = StarminxState.solved().matrix(id);
        const h = verts(mesh(id, k + 1).geometry).map((v) => dot(mat3Vec(m, [v.x, v.y, v.z]), FACE_NORMALS[f]) - FACE_DISTANCE(f));
        expect(Math.max(...h)).toBeCloseTo(LOOK.stickerLiftMm * MM, 6);
        expect(Math.min(...h)).toBeGreaterThan(-0.02 * MM);
      }),
    );
  });

  it('picks the hexagon under the pointer', () => {
    HEXAGONS.forEach((n, h) => expect(partAt(...(n.map((x) => x * HEX_DISTANCE) as [number, number, number]))).toBe(h));
  });
});

describe('animator', () => {
  const near = (id: number, s: StarminxState) => {
    const g = visuals[id].group;
    const c = SHAPES[PIECES[id].shape].poly.centroid;
    const w = mat3Vec(s.matrix(id), c);
    return g.localToWorld(new THREE.Vector3(...c)).distanceTo(new THREE.Vector3(...w));
  };

  it('turns rigidly about the hexagon axis and lands on the state', () => {
    const s = StarminxState.solved();
    const a = new StarminxAnimator(visuals, StarminxState.solved());
    const t = thirdTurn(0, 1);
    const moving = new Set(s.turnCheck(0).moving);
    a.enqueue(t, 100, true);
    a.update(0);
    a.update(40);
    visuals.forEach((v, id) => {
      v.group.updateMatrixWorld(true);
      const c = v.group.localToWorld(new THREE.Vector3(...SHAPES[PIECES[id].shape].poly.centroid));
      const h = dot([c.x, c.y, c.z], HEXAGONS[0]);
      if (moving.has(id)) expect(h).toBeGreaterThan(CUT);
      else expect(near(id, s)).toBeLessThan(1e-6);
    });
    a.update(1000);
    s.apply(t);
    visuals.forEach((v) => v.group.updateMatrixWorld(true));
    for (let id = 0; id < visuals.length; id++) expect(near(id, s)).toBeLessThan(1e-6);
  });

  it('plays a whole scramble, a jumbling undo and redo, and undoes all to solved', () => {
    const a = new StarminxAnimator(visuals, StarminxState.solved());
    let applied = 0;
    a.onApplied = () => applied++;
    const scramble = generateScramble(5).turns;
    for (const t of scramble) a.enqueue(t, 170, true);
    let now = 0;
    while (a.busy) a.update((now += 16));
    expect(applied).toBe(scramble.length);
    const history = new MoveHistory<AppliedTurn>(invertTurn);
    for (const t of [...scramble].reverse()) a.enqueue(invertTurn(t), 1, true);
    while (a.busy) a.update((now += 1000));
    expect(a.visualState.isHome()).toBe(true);
    const first = StarminxState.solved().stops(0, 1)[0];
    for (const t of [turnOf(0, first.angle), thirdTurn(3, -1)]) {
      history.push(t);
      a.enqueue(t, 1);
    }
    a.enqueue(history.undo()!, 1);
    a.enqueue(history.redo()!, 1);
    a.enqueue(history.undo()!, 1);
    a.enqueue(history.undo()!, 1);
    while (a.busy) a.update((now += 1000));
    expect(a.visualState.isHome()).toBe(true);
    a.syncAll();
  });
});
