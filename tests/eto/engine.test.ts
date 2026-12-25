import { describe, expect, it } from 'vitest';
import { notate, resolveAlgorithm, resolveTurn } from '../../src/eto/notation';
import { type PieceKind, etoModel } from '../../src/eto/pieces';
import { COMBO, placed } from '../../src/eto/scramble';
import { EtoState, invertTurn } from '../../src/eto/state';
import { EXAMPLE } from '../../src/eto/ui/panel';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';

const model = etoModel();
const deg = (a: number) => +((a * 180) / Math.PI).toFixed(2);
const play = (text: string, from = EtoState.solved(model)): EtoState => {
  const r = resolveAlgorithm(from, text);
  expect(r.error, text).toBeNull();
  for (const t of r.turns) from.apply(t);
  return from;
};
/** How many pieces of each kind are not where they started. */
const changed = (s: EtoState): Partial<Record<PieceKind, number>> => {
  const out: Partial<Record<PieceKind, number>> = {};
  for (const p of model.pieces.slice(0, model.surface)) if (s.orients[p.id]) out[p.kind] = (out[p.kind] ?? 0) + 1;
  return out;
};
const ids = (grips: readonly number[]) => grips.map((g) => model.grips[g].id).sort();

describe('Edge Turning Octahedron: pieces', () => {
  it('has the pieces of the real puzzle taken apart', () => {
    const count = (k: PieceKind) => model.pieces.filter((p) => p.kind === k);
    expect((['corner', 'wing', 'flat', 'centre', 'edge', 'core'] as const).map((k) => count(k).length)).toEqual([6, 24, 24, 8, 12, 1]);
    expect((['corner', 'wing', 'flat', 'centre', 'edge'] as const).map((k) => count(k)[0].stickers.length)).toEqual([4, 2, 1, 1, 0]);
    expect([model.surface, model.stickerCount, model.grips.length, model.group.length]).toEqual([62, 104, 12, 24]);
    for (let f = 0; f < 8; f++) expect(model.pieces.flatMap((p) => p.stickers).filter((s) => s.face === f)).toHaveLength(13);
  });

  it('fills the octahedron exactly', () => {
    expect(model.pieces.reduce((s, p) => s + p.atom.volume, 0)).toBeCloseTo(polyhedronFromPlanes(model.faces)!.volume, 8);
  });

  it('has grooves that all run into the middles of the edges', () => {
    // As on the photos: every corner of every big triangle lies there, and four cuts pass through each.
    const middles = model.grips.map((g) => g.normal.map((x) => (x * model.k) / Math.SQRT2));
    for (const p of model.pieces.filter((x) => x.kind === 'centre')) {
      expect(p.stickers[0].verts).toHaveLength(3);
      for (const v of p.stickers[0].verts) expect(Math.min(...middles.map((m) => Math.hypot(...m.map((x, i) => x - v[i]))))).toBeLessThan(1e-9);
    }
    for (const m of middles) {
      expect(model.grips.filter((g) => Math.abs(g.normal[0] * m[0] + g.normal[1] * m[1] + g.normal[2] * m[2] - model.cut) < 1e-9)).toHaveLength(4);
    }
  });
});

describe('Edge Turning Octahedron: turns', () => {
  it('turns every edge half over from solved, keeping the shape', () => {
    for (const g of model.grips) {
      const s = EtoState.solved(model);
      for (const t of [s.halfTurn(g.index, 1)!, s.halfTurn(g.index, -1)!]) {
        const e = s.clone();
        expect(e.apply(t)).toHaveLength(15);
        expect([e.isShape(), e.isSolved()]).toEqual([true, false]);
        e.apply(e.halfTurn(g.index)!);
        expect(e.isSolved()).toBe(true);
      }
    }
  });

  it('stops where cuts line up: arccos(1/3), its supplement and half a turn', () => {
    const s = EtoState.solved(model);
    expect(deg(Math.acos(1 / 3))).toBe(70.53);
    for (const g of model.grips) for (const dir of [1, -1] as const) expect(s.stops(g.index, dir).map((x) => deg(x.angle)), g.id).toEqual([70.53, 109.47, 180]);
  });

  it('blocks the edges whose cut is bridged after a part turn', () => {
    const s = play('UF+');
    expect(s.isShape()).toBe(false);
    expect(ids(model.grips.filter((g) => s.isClear(g.index)).map((g) => g.index))).toEqual(['BL', 'DB', 'DR', 'FR', 'UF', 'UL']);
    for (const id of ['UR', 'FL', 'UB', 'DF']) expect(s.canTurn(model.gripById.get(id)!.index), id).toBe(false);
    // Pieces hang over these two cuts, but there is room to go part of the way.
    for (const id of ['BR', 'DL']) {
      const g = model.gripById.get(id)!.index;
      expect([s.isClear(g), s.canFlip(g), s.canTurn(g)], id).toEqual([false, false, true]);
    }
    const blocked = s.check(model.gripById.get('UR')!.index);
    expect(blocked.ok).toBe(false);
    expect(blocked.blockers.length).toBeGreaterThan(0);
  });

  it('has the mirror image of every stop after a mirrored part turn', () => {
    const a = play('UF+');
    const b = play('UF-');
    const swap = (id: string) => ({ UR: 'UL', UL: 'UR', FR: 'FL', FL: 'FR', BR: 'BL', BL: 'BR', DR: 'DL', DL: 'DR' })[id] ?? id;
    for (const g of model.grips) {
      const h = model.gripById.get(swap(g.id))!.index;
      for (const dir of [1, -1] as const) {
        expect(b.stops(h, -dir as 1 | -1).map((x) => deg(x.angle)), g.id).toEqual(a.stops(g.index, dir).map((x) => deg(x.angle)));
      }
    }
  });

  it('gives the results published for the real puzzle', () => {
    // PuzzleMad's review: this one moves small triangles and long ones only, eight pieces.
    const swap = play('UF UR UF UR UF UR');
    expect(changed(swap)).toEqual({ wing: 4, flat: 4 });
    // Its short sequence for the corners takes the small triangles along, like the composite corners he describes.
    expect(changed(play('FR FL FR FL'))).toEqual({ corner: 3, wing: 6 });
    // The jumbling combo of the Helicopter Cube family leaves the shape whole.
    const combo = play(EXAMPLE);
    expect(combo.isShape()).toBe(true);
    expect(changed(combo)).toEqual({ corner: 2, wing: 6, flat: 4, centre: 2 });
  });

  it('reaches the states of two photos of the jumbled puzzle', () => {
    // tools/eto/jumblestate.py: PuzzleMad's picture and the museum's picture 11.
    expect(play('UR+ BR+').isShape()).toBe(false);
    expect(play('FR+2').isShape()).toBe(false);
  });

  it('needs the combo: half turns keep the long triangles in four sets of six', () => {
    const at = (ms: readonly string[]) => ms.join(' ');
    const flats = model.pieces.filter((p) => p.kind === 'flat');
    const set = flats.map((_, i) => i);
    const find = (i: number): number => (set[i] === i ? i : find(set[i]));
    const place = (s: EtoState, i: number) => {
      const m = s.matrix(flats[i].id);
      const c = flats[i].centroid;
      const to = [0, 3, 6].map((r) => m[r] * c[0] + m[r + 1] * c[1] + m[r + 2] * c[2]);
      return flats.findIndex((f) => Math.hypot(...f.centroid.map((x, k) => x - to[k])) < 1e-6);
    };
    for (const g of model.grips) flats.forEach((_, i) => (set[find(i)] = find(place(play(g.id), i))));
    const sizes = new Map<number, number>();
    flats.forEach((_, i) => sizes.set(find(i), (sizes.get(find(i)) ?? 0) + 1));
    expect([...sizes.values()]).toEqual([6, 6, 6, 6]);
    const combo = play(at(COMBO));
    expect(flats.filter((_, i) => find(place(combo, i)) !== find(i))).toHaveLength(2);
    // It works in every place and mirrored.
    for (let r = 0; r < 24; r++) for (const mirror of [false, true]) expect(play(at(placed(model, COMBO, r, mirror))).isShape()).toBe(true);
  });

  it('undoes any legal turn', () => {
    const s = play('UF+ UL FR+');
    const before = [...s.orients];
    for (const g of s.freeGrips()) {
      for (const dir of [1, -1] as const) {
        for (const { turn } of s.stops(g, dir)) {
          const e = s.clone();
          e.apply(turn);
          expect(e.allows(invertTurn(turn)), turn.label).toBe(true);
          e.apply(invertTurn(turn));
          expect([...e.orients]).toEqual(before);
        }
      }
    }
  });
});

describe('Edge Turning Octahedron: notation', () => {
  it('reads what it writes', () => {
    const s = EtoState.solved(model);
    for (const g of model.grips) {
      for (const dir of [1, -1] as const) {
        for (const { turn } of s.stops(g.index, dir)) {
          const r = resolveTurn(s, notate(model, turn.label)!);
          expect(r.ok && deg(Math.abs(r.turn.angle)), turn.label).toBe(deg(Math.abs(turn.angle)));
          expect(r.ok && r.turn.grip).toBe(g.index);
        }
      }
    }
    expect(notate(model, 'FU')).toEqual(notate(model, 'UF'));
    expect(notate(model, 'UF2')).toEqual(notate(model, "UF'"));
  });

  it('says what is wrong with a move, and applies nothing', () => {
    const s = EtoState.solved(model);
    for (const bad of ['UD', 'U', 'XY', 'UF+1']) expect(resolveAlgorithm(s, `UF ${bad}`).error, bad).toContain(bad);
    expect(resolveAlgorithm(s, 'UF+ UR').error).toContain('UR is blocked');
    expect(resolveAlgorithm(s, 'UF+4').error).toContain('no such stop');
    expect(s.isSolved()).toBe(true);
  });
});
