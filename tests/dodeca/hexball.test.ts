import { describe, expect, it } from 'vitest';
import { HEXAGONS, HEXAGON_STOPS, face } from '../../src/dodeca/hexball';
import { FIT } from '../../src/dodeca/config';
import { neighbours } from '../../src/dodeca/mixing';
import { dodecaModel } from '../../src/dodeca/model';
import { notate, resolveAlgorithm, resolveTurn } from '../../src/dodeca/notation';
import { placeTurn } from '../../src/dodeca/hexmix';
import { generateScramble } from '../../src/dodeca/scramble';
import { DodecaState, invertTurn } from '../../src/dodeca/state';
import { dot, mat3Vec } from '../../src/puzzle/vec';

const model = dodecaModel('verypuzzle-megaminx-ball-c1');
const after = (text: string) => {
  const s = DodecaState.solved(model);
  const r = resolveAlgorithm(s, text);
  if (r.error) throw new Error(`${text}: ${r.error}`);
  r.turns.forEach((t) => s.apply(t));
  return s;
};
const free = (s: DodecaState) => s.freeGrips().map((g) => model.grips[g].id).sort();
const inHexagon = (p: readonly [number, number, number]) => HEXAGONS.findIndex((h) => dot(face(h.id), p) > Math.cos(FIT.hexball.hexagon) * Math.hypot(...p));
/** Pieces cut for a hexagon: its middle, six edges, six corners. */
const ofHexagon = (i: number) => model.kinds[model.pieces[i].kind].inside.some((c) => HEXAGONS.some((h) => h.id === model.caps[c].id));

// What the owner of a real one shows in his tutorial, https://www.youtube.com/watch?v=tRNa_bR_r_c.
describe('Megaminx Ball C1: pieces that do not fit', () => {
  it('has two hexagons of 13 pieces and ten pentagons with 20 edges and 10 corners between them', () => {
    const count = (hexagon: boolean, caps: number) => model.pieces.filter((p) => ofHexagon(p.id) === hexagon && model.kinds[p.kind].inside.length === caps).length;
    expect([1, 2, 3].map((n) => count(true, n))).toEqual([2, 12, 12]);
    expect([1, 2, 3].map((n) => count(false, n))).toEqual([10, 20, 10]);
  });

  it('a hexagon is in line with one of its neighbours at a time, with each of them six times in a full turn', () => {
    for (const { id, ring } of HEXAGONS) {
      const seen = new Map<string, number>();
      const s = DodecaState.solved(model);
      for (let k = 0; k < HEXAGON_STOPS; k++) {
        const now = free(s).filter((x) => ring.includes(x));
        expect(now).toHaveLength(1);
        seen.set(now[0], (seen.get(now[0]) ?? 0) + 1);
        // Still solved: the colours are all in place.
        expect(s.isSolved()).toBe(true);
        expect(s.apply(placeTurn(model, model.gripById.get(id)!.index, 1)).ok).toBe(true);
      }
      expect([...seen.values()]).toEqual([6, 6, 6, 6, 6]);
      expect([...s.orients].every((o) => o === 0)).toBe(true);
    }
  });

  it('three pieces of a hexagon turned into a pentagon go on turning with it, and block the faces at both their ends', () => {
    // F clockwise takes the row from U over to R: it lies across the cuts of U and DR.
    const s = after('F');
    const row = model.pieces.filter((p) => ofHexagon(p.id) && s.orients[p.id] !== 0);
    expect(row).toHaveLength(3);
    expect(s.canTurn(model.gripById.get('F')!.index)).toBe(true);
    for (const id of ['U', 'DR']) {
      const { ok, blockers } = s.check(model.gripById.get(id)!.index);
      expect(ok).toBe(false);
      expect(blockers.some((b) => row.some((p) => p.id === b))).toBe(true);
    }
  });

  it('a row of a pentagon in a hexagon turns with it and leaves it free', () => {
    const s = after('F2');
    expect(free(s)).toContain('U');
    expect(free(after('F2 U2'))).toContain('U');
  });

  it("the owner's three-cycle of corners, (R' L R L') D (L R' L' R) D', runs with a hexagon as D and moves three corners and nothing else", () => {
    const pentagons = model.grips.filter((g) => !g.stops);
    const beside = pentagons.flatMap((r) => pentagons.filter((l) => Math.abs(dot(r.n, l.n) - Math.sqrt(0.2)) < 1e-6).map((l) => [r, l] as const));
    const turn = (s: DodecaState, g: number, k: number) => {
      const of = model.grips[g].stops ?? model.grips[g].order;
      return s.canTurn(g) && s.apply(placeTurn(model, g, (k + of) % of)).ok;
    };
    /** Pieces the cycle moves in this state, the first time it runs and moves any. */
    const cycle = (at: DodecaState): readonly number[] | null => {
      for (const [r, l] of beside) for (const x of [1, -1]) {
        const s = at.clone();
        if (![[r, x], [l, -x], [r, -x], [l, x]].every(([g, k]) => turn(s, (g as typeof r).index, k as number))) continue;
        for (const { id } of HEXAGONS) for (let k = 1; k < HEXAGON_STOPS; k++) {
          const t = s.clone();
          const d = model.gripById.get(id)!;
          if (![[d, k], [l, -x], [r, x], [l, x], [r, -x], [d, -k]].every(([g, n]) => turn(t, (g as typeof r).index, n as number))) continue;
          const moved = model.pieces.filter((p) => p.id < model.surface && t.orients[p.id] !== at.orients[p.id]).map((p) => p.id);
          if (moved.length) return moved;
        }
      }
      return null;
    };
    // The rows of the hexagons have to be out of the way first, as he says: states on the way through scrambles.
    let moved: readonly number[] | null = null;
    for (let seed = 1; seed <= 6 && !moved; seed++) {
      const s = DodecaState.solved(model);
      for (const t of generateScramble(model, seed).turns) {
        s.apply(t);
        if ((moved = cycle(s))) break;
      }
    }
    expect(moved).toHaveLength(3);
    for (const i of moved!) expect(model.kinds[model.pieces[i].kind].inside).toHaveLength(3);
  });

  it('turns of a hexagon have names for all their places', () => {
    const s = DodecaState.solved(model);
    const u = model.gripById.get('U')!.index;
    for (let k = 1; k < HEXAGON_STOPS; k++) {
      const t = placeTurn(model, u, k);
      const r = resolveTurn(s, notate(model, t.label)!);
      expect(r.ok && Math.abs(Math.sin((r.turn.angle - t.angle) / 2)) < 1e-9, t.label).toBe(true);
    }
    expect(s.stops(u, 1).map((t) => t.label)).toEqual(['U+', 'U+2', 'U+3', 'U+4', 'U', 'U+6', 'U+7', 'U+8', 'U+9', 'U2', 'U+11', 'U+12', 'U+13', 'U+14', 'U3']);
    expect(notate(model, 'F+')).toBeNull();
  });

  it('scrambles part every kind of neighbours, and pieces of both hexagons wander', () => {
    const never = new Set(neighbours(model).filter(({ a, b }) => Math.max(a, b) < model.pieces.length - 1));
    let [out, crossed] = [0, 0];
    // Neighbours within a hexagon are the hardest to part: a row of three has to leave through the one pentagon in line.
    const within = [...never].filter(({ a, b }) => ofHexagon(a) && ofHexagon(b));
    let together = 0;
    const seeds = 8;
    for (let seed = 1; seed <= seeds; seed++) {
      const s = DodecaState.solved(model);
      const { turns } = generateScramble(model, seed);
      turns.forEach((t, i) => {
        if (i) expect(t.grip).not.toBe(turns[i - 1].grip);
        expect(s.apply(t).ok).toBe(true);
      });
      const used = new Set(turns.map((t) => t.grip));
      expect(used.size).toBe(12);
      together += within.filter(({ a, b }) => s.orients[a] === s.orients[b]).length / within.length / seeds;
      for (const pair of never) if (s.orients[pair.a] !== s.orients[pair.b]) never.delete(pair);
      for (const p of model.pieces) if (ofHexagon(p.id) && model.kinds[p.kind].inside.length > 1) {
        const now = inHexagon(mat3Vec(s.matrix(p.id), p.centre));
        if (now < 0) out++;
        else if (now !== inHexagon(p.centre)) crossed++;
      }
      for (const t of [...turns].reverse()) expect(s.apply(invertTurn(t)).ok).toBe(true);
      expect([...s.orients].every((o) => o === 0)).toBe(true);
    }
    expect(never.size).toBe(0);
    expect(within).toHaveLength(36);
    expect(together).toBeLessThan(0.3);
    expect(out).toBeGreaterThan(5 * seeds);
    expect(crossed).toBeGreaterThan(0);
  });
});
