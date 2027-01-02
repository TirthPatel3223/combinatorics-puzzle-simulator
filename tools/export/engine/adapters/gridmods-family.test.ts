/**
 * Self-tests of the gridmods adapters.
 *
 *   npx vitest run --config tools/export/engine/vitest.config.ts gridmods-family.test
 *
 * Always: the catalogue is the engine's whole list, and loading the module builds no model.
 * GRIDMODS_FACTS=<id,id|all>: builds those puzzles and writes what the adapter found (pieces, stickers, grips, lead,
 *   pieces that turn in place) as JSON lines that begin with `GM| `.
 * GRIDMODS_WALK=<id,id|all>: plays random legal turns (GRIDMODS_STEPS, default 400) and checks on every state that a frame
 *   always belongs to the same outline of a sticker and an outline always to the same frame, that an inverse token undoes its
 *   token, and that no two stickers share a frame.
 */
import { expect, it } from 'vitest';
import { GRID_MODS, type GridModId } from '../../../../src/gridmods/ids';
import { type Vec3, cross, length, mat3Vec, sub } from '../../../../src/puzzle/vec';
import { GRIDMOD_IDS, adapters, kitOf } from './gridmods-family';

declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

const pick = (v: string | undefined): GridModId[] => {
  const want = (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return want.includes('all') ? [...GRIDMOD_IDS] : (want as GridModId[]);
};
/** Every line of a result begins with this, so that it can be picked out of the runner's output. */
const say = (line: string) => console.log(`GM| ${line}`);

it('covers every puzzle of the engine, once', () => {
  expect([...GRIDMOD_IDS].sort()).toEqual(GRID_MODS.map((p) => p.id).sort());
  expect(new Set(adapters.map((a) => a.id)).size).toBe(adapters.length);
  expect(adapters.every((a) => a.app === 'gridmods' && a.title.length > 0)).toBe(true);
});

it('says what it found', () => {
  for (const id of pick(process.env.GRIDMODS_FACTS)) {
    const t0 = Date.now();
    try {
      const kit = kitOf(id);
      const { spec, model } = kit;
      const all = kit.patches.flat();
      // stickers that lie almost, but not quite, on a line through the centre: worth a look
      const nearAxis = all.flatMap((p) => {
        const c = mat3Vec(kit.home.matrix(p.piece), p.centre);
        const n = mat3Vec(kit.home.matrix(p.piece), p.normal);
        const off = length(cross(c, n)) / Math.max(1e-9, length(c));
        const alone = kit.patches[p.piece].length;
        return off > 1e-7 && off < 5e-3 ? [`${p.piece}:${p.face} off ${off.toExponential(1)} of ${alone} ${p.how}`] : [];
      });
      const how: Record<string, number> = {};
      for (const p of all) how[p.how] = (how[p.how] ?? 0) + 1;
      say(JSON.stringify({
        id,
        layers: spec.cuts.map((c) => c.length + 1).join('x'),
        pieces: model.pieces.length,
        stickers: all.length,
        app: kit.appStickers,
        slivers: (model as unknown as { slivers: number }).slivers,
        split: spec.bodies.some((b) => b.faces.some((f) => f.split)),
        colours: kit.colours.length,
        specColours: spec.colors.length,
        tokens: kit.tokens.length,
        odd: spec.grips.filter((g) => g.odd).map((g) => `${g.name}:${Math.round(g.degrees * 100) / 100}`),
        wide: spec.grips.filter((g) => g.wide).length,
        degrees: [...new Set(spec.grips.filter((g) => !g.odd).map((g) => g.degrees))],
        lead: spec.lead,
        led: kit.led,
        thin: !!spec.thin,
        recipe: !!spec.recipe,
        bodies: spec.bodies.length,
        kinds: [...new Set(spec.bodies.flatMap((b) => b.faces.map((f) => f.s.kind)))],
        how,
        inPlace: kit.inPlace.map((x) => `${x.piece}:${x.same}/${x.about}${x.reach ? 'r' : ''}:${x.from}`),
        nearAxis: nearAxis.length,
        nearAxisList: nearAxis.slice(0, 12),
        freeAtHome: spec.grips.filter((g, i) => !g.odd && kit.home.canTurn(i)).length,
        seconds: (Date.now() - t0) / 1000,
      }));
    } catch (err) {
      say(JSON.stringify({ id, error: String((err as Error).message ?? err) }));
    }
  }
});

const near = (a: readonly Vec3[], b: readonly Vec3[], tol: number): boolean =>
  a.length === b.length && a.every((p) => b.some((q) => length(sub(p, q)) < tol));

it('keeps one frame for one outline on random walks', () => {
  const steps = Number(process.env.GRIDMODS_STEPS ?? 400);
  for (const id of pick(process.env.GRIDMODS_WALK)) {
    const t0 = Date.now();
    const a = adapters.find((x) => x.id === id)!;
    const kit = kitOf(id);
    const key = (v: readonly number[], d: number) => v.map((x) => Math.round(x * 10 ** d) || 0).join(',');
    const byFrame = new Map<string, { pts: Vec3[]; who: string }>();
    const byShape = new Map<string, { pts: Vec3[]; frame: string; who: string }[]>();
    const bad: Record<string, number> = {};
    const note = (k: string, what: string) => {
      bad[k] = (bad[k] ?? 0) + 1;
      if (bad[k] <= 3) say(`  ${id}: ${k}: ${what}`);
    };
    let seed = 12345;
    const rnd = () => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed / 4294967296;
    };
    let state = a.solved();
    let blocked = 0;
    let played = 0;
    const flat = kit.patches.flat();
    const done = new Set<string>();
    for (let step = 0; step <= steps; step++) {
      const frames = a.stickers(state);
      const inState = new Set<string>();
      frames.forEach((f, i) => {
        const patch = flat[i];
        const m = state.matrix(patch.piece);
        const frame = key([...f.centre, ...f.normal, ...(f.tangent ?? [0, 0, 0])], 4);
        if (inState.has(frame)) note('two stickers share a frame', f.key);
        inState.add(frame);
        // a sticker in a rotation it was seen in before is the same outline and the same frame again
        const met = `${i}:${state.turnOf(patch.piece)}`;
        if (done.has(met)) return;
        done.add(met);
        const pts = patch.pts.map((p) => mat3Vec(m, p));
        const who = `${f.key}@${step}`;
        const old = byFrame.get(frame);
        if (!old) byFrame.set(frame, { pts, who });
        else if (!near(old.pts, pts, 3e-3)) note('one frame, two outlines', `${old.who} and ${who} (${patch.how})`);
        // the other way round: the same outline, found by a coarse key of its middle
        const mid = pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]] as Vec3, [0, 0, 0] as Vec3).map((x) => x / pts.length);
        const coarse = key([...mid, ...f.normal], 2) + '|' + pts.length;
        const list = byShape.get(coarse) ?? [];
        const twin = list.find((o) => near(o.pts, pts, 1e-5));
        if (!twin) list.push({ pts, frame, who });
        else if (twin.frame !== frame) note('one outline, two frames', `${twin.who} and ${who} (${patch.how}): ${twin.frame} / ${frame}`);
        byShape.set(coarse, list);
      });
      // a random legal token, and its inverse straight after
      const order = [...a.tokens].sort(() => rnd() - 0.5);
      let next: typeof state | null = null;
      for (const tok of order) {
        next = a.apply(state, tok);
        if (next) {
          const back = a.apply(next, a.inverse[tok]);
          if (!back || back.key() !== state.key()) note('an inverse token does not undo', tok);
          break;
        }
        blocked++;
      }
      if (!next) break;
      state = next;
      played++;
    }
    say(JSON.stringify({ id, walk: played, blockedTries: blocked, frames: byFrame.size, stickers: flat.length, bad, seconds: (Date.now() - t0) / 1000 }));
  }
});
