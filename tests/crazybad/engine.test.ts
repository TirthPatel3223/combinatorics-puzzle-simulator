import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { CUBE_GROUP, FACES } from '../../src/crazybad/geometry';
import { CAP_PIECE_COUNT, CORE_PIECE_COUNT, PIECES, PIECE_COUNT, STICKER_COUNT } from '../../src/crazybad/model';
import { ALL_MOVE_TOKENS, MOVE_SPECS, type MoveToken } from '../../src/crazybad/moves';
import {
  formatMove,
  formatSequence,
  invertMove,
  invertSequence,
  parseAlgorithm,
  validateAlgorithm,
} from '../../src/crazybad/notation';
import { generateDetailedScramble, generateScramble } from '../../src/crazybad/scramble';
import { CrazyBadState, type Move } from '../../src/crazybad/state';

describe('CrazyBad 4×4×5 piece inventory & rotation group', () => {
  it('builds the exact 24-element chiral octahedral group', () => {
    expect(CUBE_GROUP.mats).toHaveLength(24);
    expect(CUBE_GROUP.quats).toHaveLength(24);
    for (let i = 0; i < 24; i++) {
      expect(CUBE_GROUP.mul[i * 24 + CUBE_GROUP.inv[i]]).toBe(CUBE_GROUP.identity);
      expect(CUBE_GROUP.mul[CUBE_GROUP.inv[i] * 24 + i]).toBe(CUBE_GROUP.identity);
    }
  });

  it('has 72 pieces (56 core + 16 cap) and 112 exterior stickers', () => {
    expect(PIECE_COUNT).toBe(72);
    expect(PIECES.filter((p) => !p.isCap)).toHaveLength(CORE_PIECE_COUNT);
    expect(PIECES.filter((p) => p.isCap)).toHaveLength(CAP_PIECE_COUNT);
    expect(PIECES.filter((p) => p.isCapHost)).toHaveLength(16);
    expect(STICKER_COUNT).toBe(112);

    // Every solved piece occupies a unique grid cell.
    const cells = new Set(PIECES.map((p) => p.homePos.join(',')));
    expect(cells.size).toBe(72);

    // Breakdown of top cap layer (4 corners, 8 edges, 4 centres).
    expect(PIECES.filter((p) => p.kind === 'cap-corner')).toHaveLength(4);
    expect(PIECES.filter((p) => p.kind === 'cap-edge')).toHaveLength(8);
    expect(PIECES.filter((p) => p.kind === 'cap-centre')).toHaveLength(4);
    // 4 hidden core centres carry the 4 cap centres and have 0 exterior stickers.
    const hidden = PIECES.filter((p) => p.kind === 'core-hidden-centre');
    expect(hidden).toHaveLength(4);
    for (const p of hidden) expect(p.stickers).toHaveLength(0);
  });

  it('has exact per-face sticker counts (16 on U/D, 20 on R/L/F/B) in solved state', () => {
    const counts = new Map<string, number>();
    for (const p of PIECES) {
      for (const s of p.stickers) counts.set(s.face, (counts.get(s.face) ?? 0) + 1);
    }
    expect(counts.get('U')).toBe(16);
    expect(counts.get('D')).toBe(16);
    expect(counts.get('R')).toBe(20);
    expect(counts.get('L')).toBe(20);
    expect(counts.get('F')).toBe(20);
    expect(counts.get('B')).toBe(20);
  });
});

describe('CrazyBad 4×4×5 center-shifted movement & bandaging', () => {
  it('starts solved in a flush 4×4×5 cuboid with U and 2U free', () => {
    const st = CrazyBadState.solved();
    expect(st.isSolved()).toBe(true);
    expect(st.isCuboidShape()).toBe(true);
    expect(st.activeCapFace()).toBe('U');
    expect(st.checkMove('U').ok).toBe(true);
    expect(st.checkMove('2U').ok).toBe(true);
    // Non-U cap moves are bandaged while all 16 caps are on U.
    for (const t of ['Dc', 'Rc', 'Lc', 'Fc', 'Bc'] as MoveToken[]) {
      expect(st.checkMove(t).ok).toBe(false);
    }
  });

  it('gives every solved-legal move exact order 4 (X^4 = id)', () => {
    const legalFromSolved = ALL_MOVE_TOKENS.filter((t) => CrazyBadState.solved().checkMove(t).ok);
    expect(legalFromSolved.length).toBeGreaterThanOrEqual(20);
    for (const token of legalFromSolved) {
      const st = CrazyBadState.solved();
      const m: Move = { token, amount: 1 };
      st.apply(m);
      expect(st.stateKey()).not.toBe(CrazyBadState.solved().stateKey());
      st.apply(m);
      st.apply(m);
      st.apply(m);
      expect(st.stateKey()).toBe(CrazyBadState.solved().stateKey());
    }
  });

  it('R2 moves the top right 4 cap pieces out of the bottom plane (iy = -5) and bandages U & 2U', () => {
    const st = CrazyBadState.solved();
    expect(st.movingPieces('R')).toHaveLength(20); // 4×5 right face
    st.apply({ token: 'R', amount: 2 });

    // 4 cap pieces now protrude below the bottom face (iy === -5, ix === +3).
    const bottomCaps = PIECES.filter((p) => p.isCap && st.pos[p.id][1] === -5);
    expect(bottomCaps).toHaveLength(4);
    for (const p of bottomCaps) expect(st.pos[p.id][0]).toBe(3);

    // Only 12 caps remain on top (+Y).
    expect(st.capsOnFace('U')).toBe(12);
    expect(st.capsOnFace('D')).toBe(4);
    expect(st.isCuboidShape()).toBe(false);
    expect(st.isSolved()).toBe(false);

    // U and 2U are now BANDAGED!
    const uCheck = st.checkMove('U');
    expect(uCheck.ok).toBe(false);
    expect(uCheck.missingCaps).toBe(4);
    expect(uCheck.blockers.length).toBeGreaterThan(0);
    expect(st.checkMove('2U').ok).toBe(false);
    expect(() => st.apply({ token: 'U', amount: 1 })).toThrow(/bandaged/i);

    // Meanwhile Uw (top core layer + its 12 attached caps), D (bottom core + 4 protruding caps),
    // and all other core slices stay completely FREE!
    expect(st.checkMove('Uw').ok).toBe(true);
    expect(st.checkMove('3U').ok).toBe(true);
    expect(st.checkMove('2D').ok).toBe(true);
    expect(st.checkMove('D').ok).toBe(true);
    expect(st.checkMove('F').ok).toBe(true);

    // Turning R2 back restores all 16 caps to top and unlocks U & 2U!
    st.apply({ token: 'R', amount: 2 });
    expect(st.isSolved()).toBe(true);
    expect(st.checkMove('U').ok).toBe(true);
    expect(st.checkMove('2U').ok).toBe(true);
  });

  it('R (90° CW) swings the 4 right cap pieces out the back face (iz = -5) and bandages U', () => {
    const st = CrazyBadState.solved();
    st.apply({ token: 'R', amount: 1 });
    expect(st.capsOnFace('B')).toBe(4);
    expect(st.capsOnFace('U')).toBe(12);
    expect(st.checkMove('U').ok).toBe(false);
    expect(st.checkMove('Uw').ok).toBe(true);
    expect(st.checkMove('B').ok).toBe(true);

    // R' returns to solved.
    st.apply({ token: 'R', amount: -1 });
    expect(st.isSolved()).toBe(true);
  });

  it('a 4×4×4 Niklas centre 3-cycle removes a single cap-centre from U and bandages U', () => {
    const st = CrazyBadState.solved();
    const parsed = parseAlgorithm("2R Uw 2L' Uw' 2R' Uw 2L Uw'");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    st.applyAll(parsed.moves);

    // 15 of 16 caps remain on +Y; 1 cap-centre was moved to another face!
    expect(st.capsOnFace('U')).toBe(15);
    expect(st.checkMove('U').ok).toBe(false);
    expect(st.checkMove('U').missingCaps).toBe(1);
    expect(st.checkMove('2U').ok).toBe(false);
  });

  it('cap-mixing algorithms (outer J-swap, inner wing/center swap, Aa 3-corner cycle) preserve cuboid shape and unlock every cap orbit', () => {
    // 1. 7-move Outer J-Swap swaps 2 adjacent corners + 2 adjacent edge pairs while returning 16/16 caps to +Y.
    const s1 = CrazyBadState.solved();
    const p1 = parseAlgorithm('R2 D R2 D2 F2 D R2');
    expect(p1.ok).toBe(true);
    if (p1.ok) s1.applyAll(p1.moves);
    expect(s1.isCuboidShape()).toBe(true);
    expect(s1.activeCapFace()).toBe('U');
    expect(s1.checkMove('U').ok).toBe(true);
    const movedCorners = PIECES.filter((p) => p.kind === 'cap-corner' && (s1.pos[p.id][0] !== p.homePos[0] || s1.pos[p.id][2] !== p.homePos[2]));
    expect(movedCorners).toHaveLength(2);

    // 2. 7-move Inner Wing/Center Swap swaps 2 adjacent inner cap centers (breaking D4 -> full S4) and splits all 4 wing pairs!
    const s2 = CrazyBadState.solved();
    const p2 = parseAlgorithm('2R2 D 2R2 D2 2F2 D 2R2');
    expect(p2.ok).toBe(true);
    if (p2.ok) s2.applyAll(p2.moves);
    expect(s2.isCuboidShape()).toBe(true);
    expect(s2.checkMove('U').ok).toBe(true);
    const movedCenters = PIECES.filter((p) => p.kind === 'cap-centre' && (s2.pos[p.id][0] !== p.homePos[0] || s2.pos[p.id][2] !== p.homePos[2]));
    expect(movedCenters).toHaveLength(2);

    // 3. 9-move Aa-perm 3-cycles 3 cap corners on +Y while leaving all wings & centers fixed.
    const s3 = CrazyBadState.solved();
    const p3 = parseAlgorithm("R B' R F2 R' B R F2 R2");
    expect(p3.ok).toBe(true);
    if (p3.ok) s3.applyAll(p3.moves);
    expect(s3.isCuboidShape()).toBe(true);
    expect(s3.checkMove('U').ok).toBe(true);
    expect(PIECES.filter((p) => p.kind === 'cap-corner' && (s3.pos[p.id][0] !== p.homePos[0] || s3.pos[p.id][2] !== p.homePos[2]))).toHaveLength(3);
    expect(PIECES.filter((p) => p.kind === 'cap-edge' && (s3.pos[p.id][0] !== p.homePos[0] || s3.pos[p.id][2] !== p.homePos[2]))).toHaveLength(0);

    // 4. Phase 1 scramble genuinely reaches non-D4 inner-center perms, non-C4 corner perms, splits wing pairs, and parses cleanly.
    const capCorners = PIECES.filter((p) => p.kind === 'cap-corner');
    const capCenters = PIECES.filter((p) => p.kind === 'cap-centre');
    const capWings = PIECES.filter((p) => p.kind === 'cap-edge');
    let sawNonD4Center = false;
    let sawNonD4Corner = false;
    let sawSplitEdgePair = false;
    for (let seed = 1; seed <= 20; seed++) {
      const detailed = generateDetailedScramble(mulberry32(seed), { capMixRounds: 3, shapeShiftTurns: 0 });
      expect(detailed.text).toContain('(');
      const reparsed = parseAlgorithm(detailed.text);
      expect(reparsed.ok).toBe(true);
      if (reparsed.ok) expect(reparsed.moves).toEqual(detailed.moves);

      const st = CrazyBadState.solved();
      st.applyAll(detailed.moves, true);
      expect(st.capsOnFace('U')).toBe(16);

      const cA = capCorners.find((p) => p.homePos[0] === 3 && p.homePos[2] === 3)!;
      const cOpp = capCorners.find((p) => p.homePos[0] === -3 && p.homePos[2] === -3)!;
      if (!(st.pos[cA.id][0] === -st.pos[cOpp.id][0] && st.pos[cA.id][2] === -st.pos[cOpp.id][2])) sawNonD4Corner = true;

      const icA = capCenters.find((p) => p.homePos[0] === 1 && p.homePos[2] === 1)!;
      const icOpp = capCenters.find((p) => p.homePos[0] === -1 && p.homePos[2] === -1)!;
      if (!(st.pos[icA.id][0] === -st.pos[icOpp.id][0] && st.pos[icA.id][2] === -st.pos[icOpp.id][2])) sawNonD4Center = true;

      const w1 = capWings.find((p) => p.homePos[0] === 3 && p.homePos[2] === 1)!;
      const w2 = capWings.find((p) => p.homePos[0] === 3 && p.homePos[2] === -1)!;
      if (Math.abs(st.pos[w1.id][0] - st.pos[w2.id][0]) + Math.abs(st.pos[w1.id][2] - st.pos[w2.id][2]) !== 2) {
        sawSplitEdgePair = true;
      }
    }
    expect(sawNonD4Corner).toBe(true);
    expect(sawNonD4Center).toBe(true);
    expect(sawSplitEdgePair).toBe(true);
  });

  it('moving all 16 caps onto D (whole-puzzle flip) unlocks Dc and stays visually solved', () => {
    const st = CrazyBadState.solved();
    const flip = parseAlgorithm('R2 2R2 2L2 L2');
    expect(flip.ok).toBe(true);
    if (!flip.ok) return;
    st.applyAll(flip.moves);

    expect(st.activeCapFace()).toBe('D');
    expect(st.isCuboidShape()).toBe(true);
    expect(st.isSolved()).toBe(true); // whole-puzzle rotation is still solved!
    expect(st.checkMove('Dc').ok).toBe(true);
    expect(st.checkMove('U').ok).toBe(false);

    // Turning Dc breaks solved, turning Dc' restores solved.
    st.apply({ token: 'Dc', amount: 1 });
    expect(st.isSolved()).toBe(false);
    st.apply({ token: 'Dc', amount: -1 });
    expect(st.isSolved()).toBe(true);
  });

  it('moving all 16 caps onto F (whole-puzzle 90° pitch) unlocks Fc', () => {
    const st = CrazyBadState.solved();
    const pitch = parseAlgorithm("R' 2R' 2L L");
    expect(pitch.ok).toBe(true);
    if (!pitch.ok) return;
    st.applyAll(pitch.moves);

    expect(st.activeCapFace()).toBe('F');
    expect(st.isSolved()).toBe(true);
    expect(st.checkMove('Fc').ok).toBe(true);
    expect(st.checkMove('U').ok).toBe(false);
  });

  it('Uw followed by U prime equals 2U when U is unlocked', () => {
    const a = CrazyBadState.solved();
    a.apply({ token: '2U', amount: 1 });

    const b = CrazyBadState.solved();
    b.apply({ token: 'Uw', amount: 1 });
    b.apply({ token: 'U', amount: -1 });

    expect(a.stateKey()).toBe(b.stateKey());
  });

  it('maintains 72 distinct occupied cells and valid cap-host pairing across long random walks', () => {
    const rng = mulberry32(42);
    const moves = generateScramble(rng, { capMixRounds: 4, shapeShiftTurns: 40 });
    const st = CrazyBadState.solved();

    for (const m of moves) {
      st.apply(m, true);
      // Every piece sits in a unique cell.
      const cells = new Set(st.pos.map((p) => p.join(',')));
      expect(cells.size).toBe(72);
      // Every cap piece sits directly outside a 4×4×4 core piece (one coord ±5, other two in {-3,-1,1,3}).
      for (const p of PIECES) {
        const [x, y, z] = st.pos[p.id];
        const abs = [Math.abs(x), Math.abs(y), Math.abs(z)];
        if (p.isCap) {
          expect(abs.filter((v) => v === 5)).toHaveLength(1);
          expect(abs.filter((v) => v === 1 || v === 3)).toHaveLength(2);
          // Core piece directly underneath must exist!
          const host: [number, number, number] = [
            Math.abs(x) === 5 ? Math.sign(x) * 3 : x,
            Math.abs(y) === 5 ? Math.sign(y) * 3 : y,
            Math.abs(z) === 5 ? Math.sign(z) * 3 : z,
          ];
          expect(cells.has(host.join(','))).toBe(true);
        } else {
          expect(abs.every((v) => v === 1 || v === 3)).toBe(true);
        }
      }
    }

    // Scrambled state should be shape-shifted, bandaged, with caps spread across multiple faces!
    const rep = st.report();
    expect(rep.solved).toBe(false);
    expect(rep.cuboidShape).toBe(false);
    expect(rep.topBandaged).toBe(true);
    expect(rep.capFacesUsed).toBeGreaterThanOrEqual(3);

    // Exact inverse returns strictly to solved!
    st.applyAll(invertSequence(moves), true);
    expect(st.stateKey()).toBe(CrazyBadState.solved().stateKey());
    expect(st.isSolved()).toBe(true);
  });
});

describe('CrazyBad 4×4×5 notation & validator', () => {
  it('round-trips every move token and modifier', () => {
    const seq: Move[] = ALL_MOVE_TOKENS.flatMap((token): Move[] => [
      { token, amount: 1 },
      { token, amount: -1 },
      { token, amount: 2 },
    ]);
    const text = formatSequence(seq);
    const parsed = parseAlgorithm(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.moves).toEqual(seq);
    for (const m of seq) {
      expect(invertMove(invertMove(m))).toEqual(m);
      expect(formatMove(m)).toContain(m.token);
    }
  });

  it('expands parenthesised groups, repeat counts, and lowercase wide aliases', () => {
    const p = parseAlgorithm("(r2 d2 l2)2 (U' 2R)2");
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(formatSequence(p.moves)).toBe("Rw2 Dw2 Lw2 Rw2 Dw2 Lw2 U' 2R U' 2R");
  });

  it('rejects unknown tokens and catches bandaged steps during validation', () => {
    expect(parseAlgorithm('X2').ok).toBe(false);
    expect(parseAlgorithm('(R2 U').ok).toBe(false);

    const parsed = parseAlgorithm('R2 U');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const v = validateAlgorithm(CrazyBadState.solved(), parsed.moves);
    expect(v.ok).toBe(false);
    if (v.ok) return;
    expect(v.step).toBe(1);
    expect(v.error).toContain('U');
    expect(v.blockers.length).toBeGreaterThan(0);

    // Every defined move token has a valid face in FACES.
    for (const t of ALL_MOVE_TOKENS) expect(FACES).toContain(MOVE_SPECS[t].face);
  });
});
