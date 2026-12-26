import { describe, expect, it } from 'vitest';
import { FACES } from '../../src/gear3/geometry';
import type { Gear3Move } from '../../src/gear3/moves';
import { formatMove, formatSequence, invertMove, parseAlgorithm } from '../../src/gear3/notation';
import { Gear3State } from '../../src/gear3/state';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { NEIGHBOURS, gearMegaminxScramble } from '../../src/gearmegaminx/scramble';
import { MoveHistory } from '../../src/puzzle/history';
import { mulberry32 } from '../../src/puzzle/moves';
import { measure } from '../../tools/gearmegaminx/mixing';

const play = (text: string, from = Gear3State.solved(MODEL)): Gear3State => {
  const p = parseAlgorithm(text, MODEL);
  if (!p.ok) throw new Error(p.error);
  return from.applyAll(p.moves);
};

describe('Gear Megaminx engine', () => {
  it('needs twelve half turns of a face to come back, and no fewer', () => {
    for (const face of FACES) {
      const s = Gear3State.solved(MODEL);
      for (let k = 1; k <= 12; k++) {
        s.apply({ face, amount: 2 });
        expect(s.isSolved()).toBe(k === 12);
      }
    }
  });

  it('turns by half turns only', () => {
    expect(parseAlgorithm('R', MODEL).ok).toBe(false);
    expect(parseAlgorithm("U'", MODEL).ok).toBe(false);
  });

  it("does what the known Gear Cube algorithms do: R4 U2 R4' U2' swaps opposite edges, (R2 U2)3 moves no corner", () => {
    const swap = play("R4 U2 R4' U2'");
    expect(swap.isSolved()).toBe(false);
    expect([...swap.spin]).toEqual(Array(12).fill(0));
    for (const c of MODEL.corners) expect(swap.ori[c.id]).toBe(c.homeOri);
    expect(play("R4 U2 R4' U2'", swap).isSolved()).toBe(true);

    const three = play('(R2 U2)3');
    for (const c of MODEL.corners) expect(three.ori[c.id]).toBe(c.homeOri);
    expect(three.isSolved()).toBe(false);
  });

  it('scrambles from solved with legal moves, the same for the same seed, replayable from its text and undone to solved', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const moves = gearMegaminxScramble(mulberry32(seed));
      expect(formatSequence(moves, MODEL)).toBe(formatSequence(gearMegaminxScramble(mulberry32(seed)), MODEL));
      const s = Gear3State.solved(MODEL);
      for (const m of moves) {
        expect(s.isMoveLegal(m)).toBe(true);
        s.apply(m);
      }
      expect(s.isSolved()).toBe(false);
      expect(play(moves.map((m) => formatMove(m)).join(' ')).equals(s)).toBe(true);
      expect(s.applyAll(moves.slice().reverse().map(invertMove)).isExactIdentity()).toBe(true);
    }
  });

  it('undoes and redoes', () => {
    const h = new MoveHistory<Gear3Move>(invertMove);
    const s = Gear3State.solved(MODEL);
    const p = parseAlgorithm("R2 U2' F4 L2'", MODEL);
    if (!p.ok) throw new Error(p.error);
    for (const m of p.moves) {
      s.apply(m);
      h.push(m);
    }
    const end = s.key();
    for (let m = h.undo(); m; m = h.undo()) s.apply(m);
    expect(s.isExactIdentity()).toBe(true);
    for (let m = h.redo(); m; m = h.redo()) s.apply(m);
    expect(s.key()).toBe(end);
  });

  it('mixes: no kind of neighbours stays together, no side is left alone', () => {
    const m = measure(200);
    for (const kind of Object.keys(NEIGHBOURS)) expect(m.together[kind], kind).toBeLessThan(0.25);
    expect(m.chunkMax).toBeLessThanOrEqual(5);
    expect(m.calmestMax).toBeLessThanOrEqual(3);
  });
});

describe('Gear Megaminx states', () => {
  it('has 165,888 states apart from turning the whole puzzle and from how the centres stand', () => {
    // The centres never steer the other pieces, so they can be left out of the search. With them it is
    // 1,327,104 = 8 x 165,888 (counted once the same way; it takes a minute).
    const key = (s: Gear3State) => {
      let k = '';
      for (const p of MODEL.pieces) if (p.kind !== 'centre') k += String.fromCharCode(65 + s.ori[p.id]);
      return k + s.spin.join('');
    };
    const solved = Gear3State.solved(MODEL);
    const seen = new Set<string>([key(solved)]);
    const queue = [solved];
    for (let h = 0; h < queue.length; h++) {
      for (const face of ['U', 'R', 'F'] as const) {
        for (const amount of [2, -2]) {
          const s = queue[h].clone();
          s.apply({ face, amount });
          const k = key(s);
          if (seen.has(k)) continue;
          seen.add(k);
          queue.push(s);
        }
      }
    }
    expect(seen.size).toBe(165_888);
  }, 120_000);
});
