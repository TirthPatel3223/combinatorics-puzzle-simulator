/** What every one of the assorted puzzles must do; the test files share the puzzles out so that they run side by side. */
import { describe, expect, it } from 'vitest';
import { ASSORTED, type AssortedId } from '../../src/assorted/ids';
import { type Model, modelOf as storedModelOf } from '../../src/assorted/model';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { cycleOf } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State, invertTurn } from '../../src/assorted/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { ready } from '../ready';

const models = new Map<AssortedId, Model>();
export const modelOf = (id: AssortedId) => {
  if (!models.has(id)) models.set(id, storedModelOf(specOf(id)));
  return models.get(id)!;
};

/** The parts of every puzzle that show, middles and all. */
const PIECES: Record<AssortedId, number> = {
  'dayan-bermuda-cube-mercury': 26,
  'dayan-bermuda-cube-venus': 26,
  'dayan-bermuda-cube-earth': 26,
  'dayan-bermuda-cube-mars': 26,
  'dayan-bermuda-cube-jupiter': 26,
  'dayan-bermuda-cube-saturn': 26,
  'dayan-bermuda-cube-uranus': 26,
  'dayan-bermuda-cube-neptune': 26,
  'dayan-bermuda-megaminx-mercury': 62,
  'dayan-bermuda-megaminx-venus': 62,
  'dayan-bermuda-megaminx-earth': 62,
  'dayan-bermuda-megaminx-mars': 62,
  'dayan-bermuda-megaminx-jupiter': 62,
  'dayan-bermuda-megaminx-saturn': 62,
  'dayan-bermuda-megaminx-uranus': 62,
  'dayan-bermuda-megaminx-neptune': 62,
  'dayan-bermuda-barrel': 26,
  'dayan-bermuda-house-i': 26,
  'dayan-bermuda-house-ii': 26,
  'dayan-bermuda-sunflower': 26,
  'tornado-wheel-cube': 98,
  'lantern-wheel-cube': 94,
  'multi-star-wheel-cube': 110,
  'moyu-wheel-of-time': 74,
  'moyu-axis-time-wheel': 74,
  'moyu-fisher-time-wheel': 74,
  'lanlan-cane-ball': 56,
  'lanlan-wolf-tooth-cube': 8,
  'witeden-rainbow-cube': 20,
  'witeden-rainbow-plus-cube': 32,
  'armadillo-cube': 26,
  'ziina-twisty-3x3': 26,
  'shengshou-7-axis-3x3-cube': 32,
  'lanlan-five-star': 11,
  'dayan-12-axis-hexadecagon': 59,
  'dayan-16-axis-hexadecagon': 86,
  'dayan-30-axis-hexadecagon': 170,
  'dayan-wheels-of-wisdom': 170,
  'dayan-30-axis-wheels-of-wisdom': 170,
  'dayan-12-axis-puzzle-ball': 122,
  'dayan-hydrangea': 12,
  'fangshi-limcube-void-star-wheel': 260,
  'mf8-grilles-i': 74,
  'super-gem-iii-cube-tetradecaminx': 74,
  'fangshi-kaleidoscope-hex-prism': 26,
  'kanyon-kaleidoscope-cuboctahedron': 74,
  'fangshi-limcube-3x3-dreidel-v2': 50,
  'mf8-crystal-dreidel': 142,
  'mf8-crazy-tetrahedron-plus-mercury': 38,
  'mf8-crazy-tetrahedron-plus-venus': 26,
  'mf8-crazy-tetrahedron-plus-earth': 20,
  'mf8-crazy-tetrahedron-plus-mars': 38,
  'mf8-crazy-tetrahedron-plus-jupiter': 38,
  'mf8-crazy-tetrahedron-plus-saturn': 32,
  'mf8-crazy-tetrahedron-plus-uranus': 32,
  'mf8-crazy-tetrahedron-plus-neptune': 26,
  'calvins-full-function-crazy-tetrahedron': 26,
  'aj-double-crazy-pyramid': 62,
  'kanyon-square-honeycomb': 12,
  'diansheng-2-layer-super-square-star': 14,
  'lefun-2-layered-cheese-puzzle': 12,
  'ayi-3-layered-cheese-puzzle': 18,
  'diansheng-galaxy-2x2-magic-wheel': 32,
  'z-helicopter-cube': 32,
  'z-corner-cut-helicopter-cube': 32,
  'yuxin-corner-helicopter-2x2': 64,
  'mf8-3x3-curvy-copter': 50,
  'mf8-curvy-copter-iii': 74,
  'lanlan-honey-copter': 20,
  'lanlan-gear-honey-copter': 20,
  'lanlan-clover-octahedron-cube': 61,
  'smaz-2x2-curvy-chop-cube': 21,
  'manish-cubo-copter-plus': 68,
  'manish-hexacopter': 44,
  'lanlan-scopperil': 56,
  'fangshi-limcube-morpho-deidamia': 96,
  'fangshi-limcube-morpho-helena': 120,
  'fangshi-limcube-morpho-helenor-octavia': 120,
  'fangshi-limcube-morpho-marinita': 120,
  'fangshi-limcube-venom-cube': 24,
  'limcube-circle-pyramorphix-i': 20,
  'limcube-circle-pyramorphix-ii': 32,
  'mf8-crazy-2x2-plus-type-000': 32,
  'mf8-crazy-2x2-plus-type-001': 32,
  'mf8-crazy-2x2-plus-type-011': 32,
  'shengshou-crazy-2x2': 32,
  'shengshou-full-function-crazy-2x2': 32,
  'super-crazy-2x2': 32,
  'dayan-mf8-crazy-3x3-2-faces': 42,
  'dayan-mf8-crazy-3x3-4-faces': 58,
  'dayan-mf8-crazy-3x3-plus-mercury': 74,
  'dayan-mf8-crazy-3x3-plus-venus': 74,
  'dayan-mf8-crazy-3x3-plus-earth': 74,
  'dayan-mf8-crazy-3x3-plus-mars': 74,
  'dayan-mf8-crazy-3x3-plus-jupiter': 74,
  'dayan-mf8-crazy-3x3-plus-saturn': 74,
  'dayan-mf8-crazy-3x3-plus-uranus': 74,
  'dayan-mf8-crazy-3x3-plus-neptune': 74,
  'shengshou-crazy-3x3': 50,
  'calvins-full-function-crazy-3x3-center-locking': 50,
  'diansheng-crazy-3x3x2': 34,
  'lee-mirror-crazy-3x3x2': 34,
  'lee-ghost-crazy-3x3x2': 34,
  'shengshou-crazy-4x4': 80,
  'shengshou-crazy-4x4-v2': 104,
  'shengshou-crazy-4x4-v3': 128,
  'shengshou-crazy-5x5-v1': 122,
  'shengshou-crazy-5x5-v2': 146,
  'shengshou-crazy-5x5-v3': 170,
  'shengshou-crazy-5x5-v4': 194,
  'mf8-crazy-octahedron-i': 90,
  'mf8-crazy-octahedron-ii': 98,
  'mf8-crazy-octahedron-iii': 98,
  'dayan-mf8-crazy-octahedron-plus-mercury': 74,
  'dayan-mf8-crazy-octahedron-plus-venus': 98,
  'dayan-mf8-crazy-octahedron-plus-mars': 74,
  'dayan-mf8-crazy-octahedron-plus-jupiter': 74,
  'dayan-mf8-crazy-octahedron-plus-saturn': 74,
  'mf8-crazy-pentahedron-mercury': 32,
  'mf8-crazy-pentahedron-venus': 44,
  'mf8-crazy-pentahedron-earth': 56,
  'mf8-crazy-pentahedron-mars': 56,
  'mf8-crazy-pentahedron-jupiter': 32,
  'mf8-crazy-pentahedron-saturn': 44,
  'mf8-crazy-pentahedron-uranus': 56,
  'mf8-crazy-pentahedron-neptune': 56,
  'mf8-crazy-5-layer-pentahedron': 54,
  'mf8-crazy-rhomdo-plus': 218,
  'mf8-crazy-pyraminx-crystal': 170,
  'mf8-multi-crazy-pyraminx-crystal': 170,
  'shengshou-crazy-magic-tower': 26,
  'shengshou-crazy-tower': 26,
  'mf8-crazy-unicorn-cube': 98,
  'mf8-crazy-grilles-i': 146,
  'mf8-double-crazy-cube': 122,
  'moyu-crazy-fisher-cube': 26,
  'moyu-crazy-windmill-cube': 26,
  'lee-crazy-fisher-2x2': 8,
  'lee-crazy-windmill-2x2': 8,
  'zepuzzles-crazy-fisher-2x3x3-tiled': 18,
  'lee-crazy-mirror-2x2': 32,
  'shengshou-crazy-mirror-3x3': 50,
  'mf8-super-square-1': 34,
  'kanyon-triangle-1': 14,
  'kanyon-curvy-pentagon-1': 22,
  'kanyon-hexagon-0': 14,
  'kanyon-hexagon-0-tower': 26,
  'kanyon-hexagon-1': 26,
  'kanyon-heptagon-1': 30,
  'kanyon-octagon-1': 34,
  'qiyi-pyramorphix': 8,
  'mozhi-pyramorphinx': 8,
  'mefferts-pyraminx-diamond': 14,
  'calvins-pyraminx-star-2x2': 8,
  'mefferts-pyrastar': 8,
  'fangshi-limcube-2x2-transform-pyraminx': 32,
  'limcube-2x2-transform-rhombohedron-ii': 32,
  'limcube-rhombohedron-iii': 62,
  'fangshi-limcube-2x2-frame-pyraminx': 12,
  'diansheng-galaxy-penrose-2x2': 8,
  'calvins-twisted-2x2': 8,
  'diansheng-galaxy-squished-2x2': 8,
  'diansheng-galaxy-barrel-2x2': 8,
  'diansheng-x2-cube': 8,
  'qiyi-sail-2x2': 8,
  'zepuzzles-levinstone-2x2': 8,
  'square-wheel-2x2-ji-mod': 56,
  'xinglun-star-2x2': 8,
  'qiyi-2x2-fto': 14,
  'diansheng-2x2-house-circus': 8,
  'lefun-2x2-dart': 14,
  'calvins-horror-mirror-2x2': 8,
  'witeden-2x2-megaminx': 272,
  'lanlan-2x2-dodecahedron': 8,
  'eitans-twist-cube': 26,
  'eitans-fishertwist-cube': 26,
  'lanlan-curvy-windmill-cube': 26,
  'mfjs-dna-3x3': 26,
  'mfjs-fisher-dna-cube': 26,
  'mfjs-windmill-dna-cube': 26,
  'calvins-bao-niao-chao-feng-fisher-cube': 26,
  'lefun-deformed-3x3-centrosphere': 26,
  // 21 wedges and the two halves of the hub.
  'fanxin-nautilus-cube': 23,
  'mfjs-pandora-cube': 26,
  'super-triangle-cube-3x3': 26,
  'vk-3x3-sloping-frame-cube-2-solutions': 26,
  'grey-matter-3x3-bastinazo-cube': 26,
  'lee-pyramid-pentahedron-tower-3x3': 14,
  'z-christmas-tree-3x2x1': 6,
  'shengshou-phoenix-cube': 26,
  'limcube-hollow-xo-cube': 13,
  'mefferts-venus-cube': 26,
  'fenz-bermuda-pyraminx-earth': 14,
  'fenz-bermuda-pyraminx-venus': 14,
  'fenz-bermuda-pyraminx-mercury': 14,
  // Sixteen that turn and the fixed middle, which shows at the back.
  'fenz-bermuda-flower-earth': 17,
  'fenz-bermuda-flower-venus': 17,
  'fenz-bermuda-flower-mars': 17,
  'fenz-bermuda-flower-mercury': 17,
  'sengso-war-drum-2': 32,
  'sengso-war-drum-4': 128,
  'sengso-war-drum-5': 146,
  'oskar-sloppy-3x3x3': 26,
  'verypuzzle-stingray': 50,
  'verypuzzle-cord': 146,
  // The maker counts 92 without the six middles of the faces, and 146 with them.
  'verypuzzle-crazy-chopper': 98,
  'verypuzzle-crazy-chopper-f1': 146,
  'calvins-x-2x2-v2': 12,
  'calvins-x-2x2-v3': 12,
  'witeden-sq224': 32,
  'sq224-plus': 40,
  'zepuzzles-devil-fruit-2x2-v1': 8,
  'zepuzzles-devil-fruit-2x2-v2': 8,
  'ji-dia-in-dia-octahedron': 26,
};

/** Puzzles with a layer that only carries one colour round, as a wheel of one colour: its turn shows no change. The DNA cubes are square on every level. */
const UNSEEN: readonly AssortedId[] = ['tornado-wheel-cube', 'lantern-wheel-cube', 'multi-star-wheel-cube', 'moyu-wheel-of-time', 'moyu-fisher-time-wheel', 'dayan-wheels-of-wisdom', 'fangshi-limcube-void-star-wheel', 'shengshou-crazy-2x2', 'limcube-circle-pyramorphix-i', 'limcube-circle-pyramorphix-ii', 'diansheng-galaxy-2x2-magic-wheel', 'mfjs-dna-3x3', 'mfjs-fisher-dna-cube', 'mfjs-windmill-dna-cube'];
/** Pieces that are bare black on the real puzzle: the edges between the wheels. */
const BARE: Partial<Record<AssortedId, number>> = { 'dayan-wheels-of-wisdom': 12 };

export function checkPuzzles(share: number, of: number): void {
  const ids = ASSORTED.map((p) => p.id).filter((_, i) => i % of === share);
  describe.each(ids.map((id) => [id] as const))('%s', (id) => {
    it('has the pieces of the real puzzle, alike under the rotations of its shape', () => {
      const model = modelOf(id);
      const shown = model.pieces.filter((p) => !p.hidden);
      expect(model.count).toBe(PIECES[id]);
      for (const g of model.spec.group) {
        for (const p of shown) {
          const q = mat3Vec(g, p.center);
          expect(shown.some((o) => Math.hypot(o.center[0] - q[0], o.center[1] - q[1], o.center[2] - q[2]) < 1e-6)).toBe(true);
        }
      }
    });

    it('turns every layer that is free when solved, and back', () => {
      const model = modelOf(id);
      const solved = State.solved(model);
      // The Ghost Crazy 3x3x2 has to be lined up before its sides and slices turn.
      if (!model.spec.bandaged && !(model.spec.opening && model.spec.carry)) expect(solved.free()).toHaveLength(model.spec.grips.length);
      model.spec.grips.forEach((grip, g) => {
        if (!solved.canTurn(g)) return;
        const turns = grip.degrees ? [solved.step(g, 1)] : solved.stops(g, 1).map((s) => s.turn);
        expect(turns.length).toBeGreaterThan(0);
        for (const t of turns) {
          const st = solved.clone();
          expect(st.apply(t)).toBe(true);
          // A level layer of the Phoenix has one colour and looks the same after a quarter turn. So does an edge of CORD after a half turn.
          if (!UNSEEN.includes(id)) expect(st.isSolved()).toBe((id === 'shengshou-phoenix-cube' && ['U', 'D', 'E'].includes(grip.name)) || (id === 'verypuzzle-cord' && grip.degrees === 180));
          st.apply(invertTurn(model, t));
          expect(st.isSolved()).toBe(true);
        }
        if (!grip.degrees) return;
        const st = solved.clone();
        for (let k = 0; k < cycleOf(grip); k++) st.apply(st.step(g, 1), false);
        expect(st.isSolved()).toBe(true);
      });
    });

    it('writes and reads its moves', () => {
      const model = modelOf(id);
      for (const g of State.solved(model).free()) {
        const st = State.solved(model);
        for (const turn of model.spec.grips[g].degrees ? [st.step(g, 1), st.step(g, -1)] : st.stops(g, 1).map((s) => s.turn)) {
          const [move] = parseSequence(model, formatMove(model, nameTurn(st, turn)));
          const again = resolveMove(st, move)!;
          const [a, b] = [st.clone(), st.clone()];
          a.apply(turn);
          b.apply(again);
          expect(model.pieces.map((_, i) => b.orientation(i))).toEqual(model.pieces.map((_, i) => a.orientation(i)));
        }
      }
      expect(parseSequence(model, model.spec.example).length).toBeGreaterThan(1);
      const st = State.solved(model);
      for (const m of parseSequence(model, model.spec.example)) expect(st.apply(resolveMove(st, m)!)).toBe(true);
      expect(() => parseSequence(model, 'Q')).toThrow();
    });

    it('fills the whole body with its pieces', async () => {
      const model = modelOf(id);
      const all = await ready(id, async () => buildPieces(await loadManifoldKernel(), model, model.core ? [...model.pieces, model.core] : model.pieces));
      const built = all.slice(0, model.pieces.length);
      // One face of a Wolf Tooth piece is three stickers, round the tooth that stands on it; the base of the Curvy Chop shows two on each side; on the Ghost Crazy 3x3x2 the circle runs over an edge and leaves a piece two tips.
      const parted = id === 'lanlan-wolf-tooth-cube' || id === 'smaz-2x2-curvy-chop-cube' || id === 'lee-ghost-crazy-3x3x2';
      expect(built.filter((b) => (!parted && b.faults) || !b.indices.length)).toEqual([]);
      if (!model.spec.look.skin) expect(model.pieces.filter((p, i) => !p.hidden && built[i].stickersFrom >= built[i].indices.length)).toHaveLength(BARE[id] ?? 0);
      // Stickerless: coloured all the way through, the part in the middle too. Only pieces that are black outside as well may be bare, like those of the Puzzle Ball or the Nautilus Cube's hub.
      const { look, colors } = model.spec;
      if (look.skin) {
        const parts = model.core && look.through !== 'pieces' ? [...model.pieces, model.core] : model.pieces;
        const isBlack = ({ spots }: (typeof parts)[number]) => spots.length > 0 && spots.every((s) => colors[s.color] === look.plastic);
        const meshes = all;
        expect(parts.flatMap((p, i) => (meshes[i].paint.some((c) => c < 0) && !isBlack(p) ? [i] : []))).toEqual([]);
      }
      // Each point of a piece's mesh lies on that piece's side of every cut, but for the thickness of a sticker.
      model.pieces.forEach((p, i) => {
        if (p.hidden) return;
        for (let k = 0; k < built[i].positions.length; k += 3 * 37) {
          const q = [built[i].positions[k], built[i].positions[k + 1], built[i].positions[k + 2]] as const;
          // The shaft in the holes belongs to the middle layer and stands out of it.
          const pin = model.spec.look.pin;
          const inShaft = !!pin && Math.abs(p.center[1]) < 1e-3 && Math.hypot(q[0], q[2]) < pin.r + 1e-3 && Math.abs(q[1]) < pin.y + 1e-3;
          model.spec.cuts.forEach((c, j) => {
            if (inShaft && c.s.kind === 'plane' && Math.abs(c.s.n[1]) > 0.999) return;
            if (c.s.kind === 'plane' && p.sides[j]) expect((dot(c.s.n, q) - c.s.d) * p.sides[j]).toBeGreaterThan(-5e-3);
          });
        }
      });
    });

    it('never blocks a layer, unless it jumbles or is bandaged', () => {
      const model = modelOf(id);
      // A slice of the crazy 3x3x2 that stands on end holds up the layers across it.
      if (model.spec.jumbles || model.spec.bandaged || model.spec.carry?.still === 'all') return;
      const st = State.solved(model);
      let seed = 5;
      for (let k = 0; k < 60; k++) {
        seed = (seed * 48271) % 2147483647;
        st.apply(st.step(seed % model.spec.grips.length, 1));
        expect(st.free()).toHaveLength(model.spec.grips.length);
      }
    });
  });
}
