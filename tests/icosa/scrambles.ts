import { expect, it } from 'vitest';
import type { IcosaId } from '../../src/icosa/ids';
import { modelOf } from '../../src/icosa/model';
import { parseSequence, resolveMove } from '../../src/icosa/notation';
import { calmestSide, pairShares, placedShares, scramble, seededRng } from '../../src/icosa/scramble';
import { specOf } from '../../src/icosa/specs';
import { State, invertTurn } from '../../src/icosa/state';

/** One scramble of each puzzle, played, undone, and played again from its text. In several files, which run side by side. */
export function checkScrambles(ids: readonly IcosaId[]): void {
  it.each(ids)('%s: scrambles are legal, listed, mixed, and undo to solved', (id) => {
    const m = modelOf(specOf(id));
    const { turns } = scramble(m, seededRng(7));
    const s = State.solved(m);
    for (const t of turns) {
      expect(s.apply(t)).toBe(true);
    }
    expect(s.isSolved()).toBe(false);
    // The 66 stops everywhere but stays round and whole.
    const jumbles = m.spec.jumbles && !m.spec.rings && !m.spec.petals;
    expect(s.inShape()).toBe(!jumbles);
    // Nothing that can move stays where it was, but for what chance leaves; middles of faces only spin.
    placedShares(s).forEach((share, k) => {
      const shape = m.shapes[k];
      if (share === 1) expect(shape.count <= 30 || shape.absent, `${id} ${shape.name}`).toBe(true);
    });
    if (jumbles) {
      // The balls with extra cuts have many small pieces that lie between all cuts even then.
      expect(s.outCount() / m.pieces.length).toBeGreaterThan(m.spec.solid.ball ? 0.2 : 0.45);
      expect(calmestSide(s)).toBeGreaterThanOrEqual(0);
    }
    const { parts } = m.spec.scramble;
    for (const two of parts ?? []) {
      // What only the extra cut parts is parted.
      const pair = pairShares(s).find((p) => p.name === two.join('-'))!;
      expect(pair.count).toBe(60);
      expect(pair.share, id).toBeLessThan(0.2);
    }
    const back = s.clone();
    for (const t of [...turns].reverse()) expect(back.apply(invertTurn(m, t))).toBe(true);
    expect(back.isSolved()).toBe(true);
    // Played from its own written form it comes to the same place.
    const again = State.solved(m);
    for (const move of parseSequence(m, turns.map((t) => t.name).join(' '))) again.apply(resolveMove(again, move)!);
    for (let i = 0; i < m.pieces.length; i++) expect(again.deltaId(i)).toBe(s.deltaId(i));
  }, 30_000);
}
