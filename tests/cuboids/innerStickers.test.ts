import { describe, expect, it } from 'vitest';
import { CUBOID_CATALOG, getCuboidSpec } from '../../src/cuboids/catalog';
import { AXIS_INDEX, FACE_AXIS, FACE_NORMAL, FACES, type FaceId, rotateFace } from '../../src/cuboids/geometry';
import { type CuboidPieceDef, buildCuboidModel } from '../../src/cuboids/model';
import { buildCuboidSceneAssets, innerStickers } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';
import { LOOK, stickerCorner } from '../../src/cuboids/config';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

/** TheCubicle sells these only without stickers. */
const IDS = [
  '3x3x5-super-cuboid',
  '3x3x4-super-icube',
  '3x3x5-super-l-cube',
  '3x3x5-super-t-cube',
  '3x3x5-super-trio',
  '3x3x5-super-crossoid',
  '3x3x5-super-temple',
];
const modelOf = (id: string) => buildCuboidModel(getCuboidSpec(id));
const colorsOf = (p: CuboidPieceDef, face: FaceId) => p.inner?.find((s) => s.face === face)?.colors;

/** Every side of a piece with nothing against it, as [piece, its own face]. A cap piece is the only thing that reaches past the core. */
function bareSides(st: CuboidState): [CuboidPieceDef, FaceId][] {
  const { pieces } = st.model;
  const tall = new Set(pieces.flatMap((_, i) => (Math.max(...st.boxes[i].map(Math.abs)) === 5 ? [st.boxes[i].join()] : [])));
  const out: [CuboidPieceDef, FaceId][] = [];
  pieces.forEach((p, i) => {
    const box = st.boxes[i];
    const isTall = tall.has(box.join());
    const flat = p.circle!.role === 'disc' && !isTall;
    for (const face of FACES) {
      const world = rotateFace(st.ori[i], face);
      const { axis, sign } = FACE_AXIS[world];
      const k = AXIS_INDEX[axis];
      const at = box.slice() as number[];
      at[2 * k] += 2 * sign;
      at[2 * k + 1] += 2 * sign;
      const edge = Math.max(Math.abs(at[2 * k]), Math.abs(at[2 * k + 1]));
      // Inside the 3×3×3 and under a cap piece there is always something.
      if (edge <= 3 || tall.has(at.join())) continue;
      // Of a flat piece only the top shows, and the core's centres lie wholly under such a piece.
      if (flat && world !== rotateFace(st.ori[i], p.circle!.disc!)) continue;
      if (p.circle!.role === 'body' && p.homeCenter.filter((x) => x !== 0).length === 1) continue;
      out.push([p, face]);
    }
  });
  return out;
}

describe('stickers on the hidden sides', () => {
  it('are on the puzzles that are sold without stickers, and on no other', () => {
    expect(CUBOID_CATALOG.filter((c) => c.circles?.innerStickers).map((c) => c.id).sort()).toEqual([...IDS].sort());
    for (const spec of CUBOID_CATALOG.filter((c) => c.circles && !IDS.includes(c.id))) {
      expect(buildCuboidModel(spec).pieces.some((p) => p.inner?.length), spec.id).toBe(false);
    }
  });

  it('have the colours seen on the stickerless X-Cube', () => {
    const model = modelOf('3x3x5-super-crossoid');
    const at = (x: number, y: number, z: number, disc = true) =>
      model.pieces.find((p) => p.homeCenter.join() === [x, y, z].join() && (p.circle!.role === 'disc') === disc)!;
    // Green arm, orange back: seen from the side, green above orange, parted by the diagonal from their common edge.
    expect(colorsOf(at(4, 0, -2), 'U')).toEqual(['R', 'B']);
    // The side towards the red face touches green only.
    expect(colorsOf(at(4, 0, -2), 'F')).toEqual(['R']);
    // A corner of an arm: each hidden side has the arm's colour and that of the other face it touches.
    expect(colorsOf(at(4, 2, 2), 'D')).toEqual(['R', 'F']);
    expect(colorsOf(at(4, 2, 2), 'B')).toEqual(['R', 'U']);
    // The middle of an arm has one colour all round.
    for (const f of ['U', 'D', 'F', 'B'] as const) expect(colorsOf(at(4, 0, 0), f)).toEqual(['R']);
    // The core under an arm has the arm's colour round the circle.
    expect(at(2, 2, 2, false).inner).toEqual([
      { face: 'U', colors: ['U'], ring: true },
      { face: 'R', colors: ['R'], ring: true },
    ]);
  });

  it.each(IDS)('%s: nothing bare shows, solved or scrambled', (id) => {
    const model = modelOf(id);
    const covered = (p: CuboidPieceDef, f: FaceId) => p.stickers.some((s) => s.face === f) || colorsOf(p, f) !== undefined;
    const solved = CuboidState.solved(model);
    // In the solved puzzle only the ordinary stickers show.
    for (const [p, f] of bareSides(solved)) expect(p.stickers.some((s) => s.face === f), `${p.id} ${f}`).toBe(true);
    let inner = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let st = solved.clone();
      for (const m of generateDetailedScramble(model, mulberry32(seed)).moves) {
        st = st.applyAll([m], true);
        for (const [p, f] of bareSides(st)) {
          if (!covered(p, f)) throw new Error(`${id} seed ${seed}: piece ${p.id} at ${p.homeCenter} shows its bare ${f} side`);
          if (!p.stickers.some((s) => s.face === f)) inner++;
        }
      }
    }
    expect(inner).toBeGreaterThan(200);
  });

  it.each(IDS)('%s: they lie on the plastic with the usual margin and fit in the gap', (id) => {
    const model = modelOf(id);
    const geo = buildCuboidGeometry(model, true);
    const gap = LOOK.cubieGap * geo.cubiePitch;
    const unit = model.halfUnitScale;
    for (const p of model.pieces) {
      const meshes = [...innerStickers(model, geo, p).values()];
      expect(meshes.length > 0).toBe((p.inner?.length ?? 0) > 0);
      const area = new Map<FaceId, number>();
      for (const { positions: q, normals: n, indices } of meshes) {
        for (let t = 0; t < indices.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((j) => q[3 * indices[t + k] + j]));
          const face = FACES.find((f) => FACE_NORMAL[f].every((x, j) => Math.abs(x - n[3 * indices[t] + j]) < 1e-4));
          if (!face) continue;
          const e = [0, 1, 2].map((j) => b[j] - a[j]);
          const g = [0, 1, 2].map((j) => c[j] - a[j]);
          const cross = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
          const signed = cross.reduce((s, x, j) => s + x * FACE_NORMAL[face][j], 0) / 2;
          expect(signed, 'triangle faces outwards').toBeGreaterThan(-1e-12);
          area.set(face, (area.get(face) ?? 0) + signed);
          for (const v of [a, b, c]) {
            const k = AXIS_INDEX[FACE_AXIS[face].axis];
            // Two stickers face to face still leave air in the gap.
            const lift = Math.abs(v[k]) - (unit - gap / 2);
            expect(lift).toBeGreaterThan(0);
            expect(lift).toBeLessThan(gap / 2);
            for (const j of [0, 1, 2]) if (j !== k) expect(Math.abs(v[j])).toBeLessThan(unit - geo.stickerMargin + 1e-6);
          }
        }
      }
      expect([...area.keys()].sort()).toEqual((p.inner ?? []).map((s) => s.face).sort());
      // One colour or two, a full side carries the same sticker as an outer one.
      const side = 2 * (unit - geo.stickerMargin);
      const full = side ** 2 - (4 - Math.PI) * stickerCorner(side, side, geo.stickerRadius) ** 2;
      for (const s of p.inner ?? []) if (!s.ring) expect(area.get(s.face)! / full).toBeCloseTo(1, 1);
    }
  });

  it('build with the scene, a mesh per colour', () => {
    const model = modelOf('3x3x5-super-temple');
    const assets = buildCuboidSceneAssets(model, buildCuboidGeometry(model, true));
    const count = (p: CuboidPieceDef) => p.stickers.length + new Set(p.inner?.flatMap((s) => [...s.colors])).size;
    assets.visuals.forEach((v, i) => expect(v.stickerMats).toHaveLength(count(model.pieces[i])));
    assets.dispose();
  });
});
