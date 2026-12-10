import { describe, expect, it } from 'vitest';
import { PUPPET_VARIANTS } from '../../src/puppet/config';
import { formatAlgorithm, parseAlgorithm } from '../../src/puppet/notation';
import { PUPPET_PIECES } from '../../src/puppet/pieces';
import {
  V1_BB_SWAP,
  V1_EDGE_5CYC,
  V1_LB_SWAP,
  V2_EDGE_CW,
  V2_EDGE_FLIP,
  generatePuppetScramble,
  runAlgorithm,
} from '../../src/puppet/scramble';
import { PuppetState, invertMove } from '../../src/puppet/state';
import { IDENTITY3 } from '../../src/puzzle/vec';

function changedPieces(state: PuppetState): string[] {
  const out: string[] = [];
  for (const p of state.pieces) {
    const m = state.matrix(p.id);
    if (m.some((v, i) => v !== IDENTITY3[i])) out.push(p.name);
  }
  return out.sort();
}

describe('MoYu Puppet Cube I & II inventory and kinematics', () => {
  it('matches exact piece and sticker counts for V1 and V2', () => {
    const p1 = PUPPET_PIECES.v1;
    const p2 = PUPPET_PIECES.v2;
    expect(p1.length).toBe(PUPPET_VARIANTS.v1.movingPieces);
    expect(p2.length).toBe(PUPPET_VARIANTS.v2.movingPieces);

    const ext1 = p1.reduce((s, p) => s + p.stickers.filter((st) => st.exterior).length, 0);
    const tot1 = p1.reduce((s, p) => s + p.stickers.length, 0);
    expect(ext1).toBe(PUPPET_VARIANTS.v1.exteriorStickers);
    expect(tot1).toBe(PUPPET_VARIANTS.v1.totalStickers);

    const ext2 = p2.reduce((s, p) => s + p.stickers.filter((st) => st.exterior).length, 0);
    const tot2 = p2.reduce((s, p) => s + p.stickers.length, 0);
    expect(ext2).toBe(PUPPET_VARIANTS.v2.exteriorStickers);
    expect(tot2).toBe(PUPPET_VARIANTS.v2.totalStickers);
  });

  it('blocks M/E/S slices in solved V1 while allowing them in solved V2', () => {
    const s1 = PuppetState.solved('v1');
    expect(s1.checkTurn('M', 1, 'slice').ok).toBe(false);
    expect(s1.checkTurn('E', 1, 'slice').ok).toBe(false);
    expect(s1.checkTurn('S', 1, 'slice').ok).toBe(false);
    // Outer wide turns work in solved V1
    expect(s1.checkTurn('R', 1, 'auto').ok).toBe(true);
    expect(s1.checkTurn('U', 1, 'auto').ok).toBe(true);

    const s2 = PuppetState.solved('v2');
    expect(s2.checkTurn('M', 1, 'slice').ok).toBe(true);
    expect(s2.checkTurn('E', 1, 'slice').ok).toBe(true);
    expect(s2.checkTurn('S', 1, 'slice').ok).toBe(true);
    // Outer 1-layer turns work in solved V2
    expect(s2.checkTurn('U', 1, 'outer').ok).toBe(true);
    expect(s2.checkTurn('L', 1, 'outer').ok).toBe(true);
    expect(s2.checkTurn('B', 1, 'outer').ok).toBe(true);
  });

  it('shapeshifts after 1 turn on R/U/B and detects protruding pieces + bandaged axes', () => {
    const s1 = PuppetState.solved('v1');
    const chk = s1.checkTurn('R', 1, 'auto');
    expect(chk.ok).toBe(true);
    s1.apply(chk.move, false);
    expect(s1.isCube()).toBe(false);
    expect(s1.protrudingCount()).toBeGreaterThan(0);
    // Turning U' (CCW) or U (wide) or B (outer) is bandaged after R in V1
    expect(s1.checkTurn('U', -1, 'wide').ok).toBe(false);
    expect(s1.checkTurn('U', 1, 'wide').ok).toBe(false);
    expect(s1.checkTurn('B', 1, 'outer').ok).toBe(false);
  });

  it('executes verified V1 Big Block Swap, L-Block Swap, and 5-Edge Cycle algorithms', () => {
    const sBB = PuppetState.solved('v1');
    const rBB = runAlgorithm(sBB, V1_BB_SWAP);
    expect(rBB.ok).toBe(true);
    expect(sBB.isCube()).toBe(true);
    const chBB = changedPieces(sBB);
    // Only the two Big Blocks C_+1_-1_+1 and C_-1_+1_+1 (plus edges/centers) move; MB, AP, and LBs stay solved
    expect(chBB).toContain('C_1_-1_1');
    expect(chBB).toContain('C_-1_1_1');
    expect(chBB).not.toContain('AP');
    expect(chBB).not.toContain('C_-1_-1_1');
    expect(chBB).not.toContain('C_1_1_1');

    const sLB = PuppetState.solved('v1');
    const rLB = runAlgorithm(sLB, V1_LB_SWAP);
    expect(rLB.ok).toBe(true);
    expect(sLB.isCube()).toBe(true);
    const chLB = changedPieces(sLB);
    expect(chLB).toContain('C_1_1_1');
    expect(chLB).toContain('C_-1_1_-1');
    expect(chLB).not.toContain('AP');
    expect(chLB).not.toContain('C_1_-1_1');

    const sEdge = PuppetState.solved('v1');
    const rEdge = runAlgorithm(sEdge, V1_EDGE_5CYC);
    expect(rEdge.ok).toBe(true);
    expect(sEdge.isCube()).toBe(true);
    const chEdge = changedPieces(sEdge);
    expect(chEdge.every((n) => n.startsWith('E_') || n.startsWith('Z_'))).toBe(true);
  });

  it('executes verified V2 edge permutation & flip algorithms cleanly', () => {
    const sCw = PuppetState.solved('v2');
    const rCw = runAlgorithm(sCw, V2_EDGE_CW);
    expect(rCw.ok).toBe(true);
    expect(sCw.isCube()).toBe(true);
    const chCw = changedPieces(sCw);
    // Preserves all 8 corners, cycles 3 edges (UF, UR, UL) + center spin
    expect(chCw.every((n) => n.startsWith('E_') || n.startsWith('Z_'))).toBe(true);
    expect(chCw.filter((n) => n.startsWith('E_')).length).toBe(3);

    const sFlip = PuppetState.solved('v2');
    const rFlip = runAlgorithm(sFlip, V2_EDGE_FLIP);
    expect(rFlip.ok).toBe(true);
    expect(sFlip.isCube()).toBe(true);
    expect(changedPieces(sFlip).filter((n) => n.startsWith('E_')).length).toBe(3);
  });

  it('round-trips scrambles and inverses back to solved for both V1 and V2', () => {
    for (const variant of ['v1', 'v2'] as const) {
      const scr = generatePuppetScramble(variant, 1337, 22);
      expect(scr.moves.length).toBe(22);

      const parsed = parseAlgorithm(scr.text);
      expect(parsed.ok).toBe(true);
      expect(formatAlgorithm(scr.moves)).toBe(scr.text);

      const state = PuppetState.solved(variant);
      for (const m of scr.moves) {
        expect(state.apply(m, true)).toBe(true);
      }
      expect(state.isSolved(true)).toBe(false);

      for (let i = scr.moves.length - 1; i >= 0; i--) {
        expect(state.apply(invertMove(scr.moves[i]), true)).toBe(true);
      }
      expect(state.isSolved(true)).toBe(true);
    }
  }, 60_000); // CI runners are several times slower than local; 22-move scrambles exceed vitest's 5 s default there
});
