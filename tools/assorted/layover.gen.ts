/**
 * Writes the app's final meshes for layover.py: fit-out/assorted/mesh/<id>.json. `wrong` is the same puzzle with every cut
 * moved by 0.05 units, to show that the layover tells a wrong model from the right one.
 *   ONLY=id,id npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { env } from 'node:process';
import Module from 'manifold-3d';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { rotationByAngle } from '../../src/curvy/orient';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { State } from '../../src/assorted/state';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { kindsOf } from '../../src/assorted/scramble';
import type { Spec } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { RAINBOW_PLAIN } from '../../src/assorted/families/solids';
import { BALL_SIZES, HEART_SIZES, PETAL_SIZES } from '../../src/assorted/families/hollow';
import { CRYSTAL_SIZES, GEM_SIZES, KALEIDO_SIZES } from '../../src/assorted/families/deep';
import { SIZES as SHAPE_SIZES } from '../../src/assorted/families/shapes';
import { POCKET_SIZES } from '../../src/assorted/families/pocket';
import { CUBE_SIZES } from '../../src/assorted/families/crazycubes';
import { OCTA_SIZES } from '../../src/assorted/families/crazyocta';
import { PENTA_SIZES } from '../../src/assorted/families/crazypenta';
import { SOLID_SIZES } from '../../src/assorted/families/crazysolids';
import { type Draft, PLAIN, STICKERS } from '../../src/assorted/kit';
import { FAMILIES } from '../../src/assorted/specs';
import { DART, HORROR, HOUSE, LEVIN, MINX, TWOS, WHEEL } from '../../src/assorted/families/twos';
import { CURVY, TWISTS } from '../../src/assorted/families/twists';
import { BIRD_SIZES } from '../../src/assorted/families/birds';
import { CAGE_SIZES } from '../../src/assorted/families/cage';
import { SHELL_SIZES } from '../../src/assorted/families/shells';
import { CRAZY_SIZES } from '../../src/assorted/families/crazy';
import { INK } from '../../src/assorted/render/csg';
import { grown } from '../../src/assorted/surface';

async function dump(spec: Spec) {
  const wasm = await Module();
  wasm.setup();
  const model = new Model(spec);
  // Parts of a body share colours, and faces that lie in one plane.
  const face = (c: number) => (spec.id in TWOS && c >= 0 && c < INK ? spec.body.findIndex((f) => f.color === spec.body[c].color) : c);
  return buildPieces(wasm, model, model.core ? [...model.pieces, model.core] : model.pieces).map((b) => ({ p: Array.from(b.positions, (x, k) => +(x + (spec.offset?.[k % 3] ?? 0)).toFixed(4)), i: Array.from(b.indices), c: Array.from(b.paint, (c) => (c >= INK ? spec.body.length + c - INK : face(c))) }));
}
/** Where the pieces are on a photo flagged "!after=U R2:5": moves, or a layer turned by some degrees clockwise. */
function posed(model: Model, text: string): number[][] {
  const at: Mat3[] = model.pieces.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  let st = State.solved(model);
  for (const word of text.split(' ')) {
    const [name, by] = word.split(':');
    if (by) {
      const g = model.gripNamed(name), m = rotationByAngle(model.spec.grips[g].axis, (-Number(by) * Math.PI) / 180);
      for (const i of st.members(g)) at[i] = mat3Mul(m, at[i]);
      continue;
    }
    for (const move of parseSequence(model, name)) {
      const turn = resolveMove(st, move);
      if (!turn) throw new Error(`${model.spec.id}: ${name} is blocked`);
      const m = model.table.get(turn.rotId);
      for (const i of st.members(turn.grip)) at[i] = mat3Mul(m, at[i]);
      st.apply(turn);
    }
  }
  return at.map((m) => [...m]);
}
const POCKET_WRONG: Record<string, number> = Object.fromEntries(['qiyi-pyramorphix', 'mozhi-pyramorphinx', 'calvins-pyraminx-star-2x2', 'mefferts-pyrastar', 'calvins-twisted-2x2', 'diansheng-galaxy-penrose-2x2', 'diansheng-galaxy-squished-2x2', 'diansheng-galaxy-barrel-2x2', 'diansheng-x2-cube'].map((i) => [i, 0.15]));
const PHOTOS = JSON.parse(readFileSync('tools/assorted/photos.json', 'utf8')) as Record<string, string[]>;
// Where all cuts go through the middle, the second part of the body is made smaller as well.
// The halves of the pocket puzzles are the only cut they have: they move further.
const wrong = (s: Spec, by = s.id in POCKET_WRONG ? POCKET_WRONG[s.id] : 0.05): Spec => ({ ...s, body: s.id === 'lanlan-wolf-tooth-cube' ? s.body.map((f) => (f.part ? { ...f, s: grown(f.s, -0.08) } : f)) : s.body, cuts: s.cuts.map((c) => ({ ...c, s: grown(c.s, by) })) });
mkdirSync(env.MESH ?? 'fit-out/assorted/mesh', { recursive: true });
it.each(ASSORTED.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', async (id) => {
  const put = async (name: string, s: Spec, moved: boolean) => writeFileSync(`${env.MESH ?? 'fit-out/assorted/mesh'}/${name}.json`, JSON.stringify({
    poses: Object.fromEntries((PHOTOS[id] ?? []).flatMap((a) => { const after = /!after=([^!]*)/.exec(a)?.[1]; return after ? [[a, posed(new Model(s), after)]] : []; })),
    group: s.group, colors: [...s.body.map((f) => s.colors[f.color]), ...s.colors], kinds: kindsOf(new Model(s)), right: await dump(s), wrong: moved ? await dump(wrong(s)).catch(() => dump(wrong(s, -0.05)).catch(() => null)) : null,
  }));
  const SIZES: Record<string, object> = { 'lefun-2x2-dart': DART, 'diansheng-2x2-house-circus': HOUSE, 'zepuzzles-levinstone-2x2': LEVIN, 'witeden-2x2-megaminx': MINX, 'square-wheel-2x2-ji-mod': WHEEL, 'calvins-horror-mirror-2x2': HORROR, ...SHAPE_SIZES, ...POCKET_SIZES, ...CRAZY_SIZES, ...TWISTS, 'lanlan-curvy-windmill-cube': CURVY, 'dayan-12-axis-puzzle-ball': BALL_SIZES, 'dayan-hydrangea': PETAL_SIZES, 'fanxin-nautilus-cube': SHELL_SIZES, 'lefun-deformed-3x3-centrosphere': CAGE_SIZES, 'calvins-bao-niao-chao-feng-fisher-cube': BIRD_SIZES, 'fangshi-limcube-void-star-wheel': HEART_SIZES, 'super-gem-iii-cube-tetradecaminx': GEM_SIZES, 'kanyon-kaleidoscope-cuboctahedron': KALEIDO_SIZES, 'mf8-crystal-dreidel': CRYSTAL_SIZES,
    ...Object.fromEntries(ASSORTED.flatMap(({ id: i }) => (i.includes('octahedron-plus') ? [[i, OCTA_SIZES.plus]] : i.includes('crazy-pentahedron') ? [[i, PENTA_SIZES.planets]] : []))),
    'mf8-crazy-octahedron-i': OCTA_SIZES.i, 'mf8-crazy-octahedron-ii': OCTA_SIZES.ii, 'mf8-crazy-octahedron-iii': OCTA_SIZES.iii, 'mf8-crazy-5-layer-pentahedron': PENTA_SIZES.five,
    'mf8-crazy-rhomdo-plus': SOLID_SIZES.rhomdo, 'mf8-crazy-pyraminx-crystal': SOLID_SIZES.crystal, 'mf8-multi-crazy-pyraminx-crystal': SOLID_SIZES.multi, 'shengshou-crazy-magic-tower': SOLID_SIZES.magicTower, 'shengshou-crazy-tower': SOLID_SIZES.tower,
    'mf8-crazy-unicorn-cube': CUBE_SIZES.unicorn, 'mf8-crazy-grilles-i': CUBE_SIZES.grilles, 'mf8-double-crazy-cube': CUBE_SIZES.double, 'lee-crazy-mirror-2x2': CUBE_SIZES.mirror2, 'shengshou-crazy-mirror-3x3': CUBE_SIZES.mirror3,
    'moyu-crazy-fisher-cube': CUBE_SIZES.fisher3, 'moyu-crazy-windmill-cube': CUBE_SIZES.windmill3, 'lee-crazy-fisher-2x2': CUBE_SIZES.fisher2, 'lee-crazy-windmill-2x2': CUBE_SIZES.windmill2, 'zepuzzles-crazy-fisher-2x3x3-tiled': CUBE_SIZES.fisher233 };
  // TUNE tries other proportions, a list of {name: value}, saved as <id>~<number>.
  if (env.TUNE) {
    const sizes = SIZES[id] ?? {};
    const first = { ...sizes };
    for (const [k, by] of (JSON.parse(env.TUNE) as object[]).entries()) {
      Object.assign(sizes, first, by);
      const s = FAMILIES.reduce<(() => Draft) | undefined>((a, f) => a ?? f[id], undefined)!();
      const { border = s.look.border, corner = s.look.corner, brim = s.look.brim } = by as { border?: number; corner?: number; brim?: number };
      await put(`${id}~${Number(env.FROM ?? 0) + k}`, { id, ...s, look: { ...s.look, border, corner, ...(brim === undefined ? {} : { brim }) } }, false);
    }
    return;
  }
  // "!unmarked": the sign on the photo is only hinted at by the model's, so it is left out.
  const own = PHOTOS[id]?.some((a) => a.includes('!unmarked')) ? { ...specOf(id), marks: [] } : specOf(id);
  // BORDER tries another width of the black border.
  const s = env.BORDER && own.look.border ? { ...own, look: { ...own.look, border: Number(env.BORDER), corner: Number(env.BORDER) * 0.85 } } : own;
  await put(id, s, !env.BORDER);
  // Photos of the black version of a puzzle that is stickerless here.
  if (PHOTOS[id]?.some((a) => a.includes('!stickers'))) await put(`${id}.stickered`, { ...own, look: { ...STICKERS, border: Number(env.BLACK ?? 0.05), corner: 0.035 } }, true);
  // Photos of the stickerless version are compared with the same pieces without stickers.
  if (own.look.border && PHOTOS[id]?.some((a) => a.includes('!mono'))) await put(`${id}.plain`, { ...own, look: PLAIN, colors: id.startsWith('witeden-rainbow') ? RAINBOW_PLAIN : own.colors }, true);
});
