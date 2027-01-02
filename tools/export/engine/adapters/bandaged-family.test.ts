/**
 * Checks of the bandaged-engine adapters (bandaged-family.ts) that the export harness cannot make itself.
 *
 *   npx vitest run --config tools/export/engine/vitest.config.ts adapters/bandaged-family
 *   ONLY=<id>,<id> ...          some puzzles only;  SURVEY_OUT=<file> writes what was found as JSON
 */
import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BANDAGED } from '../../../../src/bandaged/ids';
import { Model } from '../../../../src/bandaged/model';
import { specOf } from '../../../../src/bandaged/specs';
import { State } from '../../../../src/bandaged/state';
import type { StickerFrame } from '../adapter';
import { adapters } from './bandaged-family';

const only = (process.env.ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const chosen = adapters.filter((a) => !only.length || only.includes(a.id));

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const text = (s: StickerFrame) => [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])].map((x) => String(Math.round(x * 1e4) || 0)).join(',');

it('covers every id of the engine once', () => {
  expect(adapters.map((a) => a.id).sort()).toEqual(BANDAGED.map((p) => p.id).sort());
});

it('builds every puzzle: stickers as the app counts them, no two in one place, tokens with inverses', () => {
  const rows: Record<string, unknown>[] = [];
  for (const a of chosen) {
    const t0 = Date.now();
    const home = a.solved();
    const st = a.stickers(home);
    const model = home.model;
    const real = st.filter((s) => /:\d+$/.test(s.key));
    const places = new Set(st.map(text));
    expect(places.size, `${a.id}: two stickers in one place`).toBe(st.length);
    expect(new Set(st.map((s) => s.key)).size).toBe(st.length);
    // With stickers the app counts its tiles; every tile is one sticker here.
    if (model.stickerCount) expect(real.length, a.id).toBe(model.stickerCount);
    for (const tok of a.tokens) expect(a.tokens.includes(a.inverse[tok]), `${a.id} ${tok}`).toBe(true);
    const legal = a.tokens.filter((tok) => a.apply(home, tok) !== null);
    rows.push({
      id: a.id, pieces: model.pieces.length, visible: model.visible, stickers: real.length, app: model.stickerCount, pseudo: st.length - real.length,
      tangents: st.filter((s) => s.tangent && /:\d+$/.test(s.key)).length, colours: a.colours.length, tokens: a.tokens.length, legalAtHome: legal.length,
      ms: Date.now() - t0, notes: a.notes,
    });
    console.log(`${a.id}: ${model.pieces.length} pieces, ${real.length} stickers (+${st.length - real.length} pseudo), ${st.filter((s) => s.tangent && /:\d+$/.test(s.key)).length} tangents, ` +
      `${a.colours.length} colours, ${a.tokens.length} tokens (${legal.length} legal at home), ${Date.now() - t0} ms`);
  }
  if (process.env.SURVEY_OUT) writeFileSync(process.env.SURVEY_OUT, JSON.stringify(rows, null, 1));
});

it('joined puzzles: the engine does not change when the whole puzzle is moved back to the first core', () => {
  // The adapter keeps the first body's core at home. The same tokens played on the engine as it is (nothing moved back) must be
  // legal in the same states and give the same puzzle up to one rigid motion of everything.
  for (const a of chosen) {
    const spec = specOf(a.id as (typeof BANDAGED)[number]['id']);
    if (!spec.bodies?.length) continue;
    const model = new Model(spec);
    const raw = State.solved(model);
    let state = a.solved();
    const rng = mulberry32(7);
    const grip = (tok: string) => model.gripNamed(tok.replace(/'$/, ''));
    let played = 0;
    for (let step = 0; step < 300; step++) {
      const legalHere = a.tokens.filter((tok) => a.apply(state, tok) !== null);
      const legalRaw = a.tokens.filter((tok) => raw.canStep(grip(tok), tok.endsWith("'") ? -1 : 1));
      expect(legalHere, `${a.id} step ${step}`).toEqual(legalRaw);
      if (!legalHere.length) break;
      const tok = legalHere[Math.floor(rng() * legalHere.length)];
      state = a.apply(state, tok)!;
      expect(raw.apply({ grip: grip(tok), steps: tok.endsWith("'") ? -1 : 1 })).toBe(true);
      // The raw state, moved back by its first core, is the adapter's state.
      const core = spec.bodies[0].core;
      const back = model.motions.inv(raw.at[core]);
      const moved = Array.from(raw.at, (m) => model.motions.get(model.motions.mul(back, m)));
      const mine = Array.from(state.at, (m) => state.model.motions.get(m));
      moved.forEach((m, i) => {
        const close = m.r.every((x, k) => Math.abs(x - mine[i].r[k]) < 1e-6) && m.t.every((x, k) => Math.abs(x - mine[i].t[k]) < 1e-6);
        if (!close) throw new Error(`${a.id}: piece ${i} differs after ${step + 1} turns`);
      });
      played++;
    }
    console.log(`${a.id}: ${played} turns, legality and places agree with the engine left as it is`);
  }
}, 3_600_000);

it('a random walk: the inverse token undoes a turn where it is not blocked, and a state is told by its frames', () => {
  // Two states of the walk with the same frames (colours left aside: shape and hidden state only) must allow the same tokens.
  for (const a of chosen) {
    const rng = mulberry32(11);
    let state = a.solved();
    const seen = new Map<string, string>();
    let [blockedBack, wrongBack, clash, played] = [0, 0, 0, 0];
    const steps = Number(process.env.WALK ?? 400);
    for (let step = 0; step < steps; step++) {
      const st = a.stickers(state);
      const shape = st.map(text).sort().join('|');
      const nexts = a.tokens.map((tok) => a.apply(state, tok));
      const legal = a.tokens.filter((_, k) => nexts[k] !== null).join(' ');
      const before = seen.get(shape);
      if (before !== undefined && before !== legal) clash++;
      seen.set(shape, legal);
      const open = a.tokens.flatMap((tok, k) => (nexts[k] ? [k] : []));
      if (!open.length) break;
      const k = open[Math.floor(rng() * open.length)];
      const next = nexts[k]!;
      const back = a.apply(next, a.inverse[a.tokens[k]]);
      if (!back) blockedBack++;
      else if (a.stickers(back).map(text).join('|') !== st.map(text).join('|')) wrongBack++;
      state = next;
      played++;
    }
    console.log(`${a.id}: walk of ${played}, ${seen.size} shapes, inverse blocked ${blockedBack}, inverse wrong ${wrongBack}, same frames but other legal tokens ${clash}`);
    expect(clash, `${a.id}: the frames do not tell the state`).toBe(0);
    expect(wrongBack, `${a.id}: an inverse token does not undo`).toBe(0);
  }
}, 3_600_000);
