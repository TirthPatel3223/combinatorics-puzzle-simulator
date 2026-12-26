import { describe, expect, it } from 'vitest';
import { getMixupSpec, MIXUP_CATALOG as ALL_MIXUP } from '../../src/mixup/catalog';
import { invertMoves, parseMoves } from '../../src/mixup/notation';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';

/** The 13 WitEden cubes plus the Son-Mum V1 3x3 and 4x4 (their pieces still reach near the core ball); Son-Mum V2 has its own tests in sonmum.test.ts (shell cells, not core-anchored), and so have the octahedral Mixups in octahedral.test.ts. */
const MIXUP_CATALOG = ALL_MIXUP.filter((s) => s.family !== 'sonmum' && s.family !== 'octahedral');

describe('Mixup engine catalog & invariants across all 27 puzzles', () => {
  it('constructs exact piece counts and sticker counts for every WitEden Mixup Cube', () => {
    expect(MIXUP_CATALOG).toHaveLength(27);

    for (const spec of MIXUP_CATALOG) {
      const state = MixupState.solved(spec);
      expect(state.pieces.length, spec.id).toBe(spec.expectedPieces);

      const totalStickers = state.pieces.reduce((acc, p) => acc + p.stickers.length, 0);
      expect(totalStickers, `${spec.id} stickers`).toBe(spec.expectedStickers);

      for (const p of state.pieces) {
        expect(p.poly.volume, `${spec.id} ${p.label} volume`).toBeGreaterThan(1e-6);
        expect(p.solidPoly.volume, `${spec.id} ${p.label} solid volume`).toBeGreaterThan(1e-6);
        expect(p.poly.vertices.length, `${spec.id} ${p.label} verts`).toBeGreaterThanOrEqual(4);
      }
      expect(state.isSolved().solved, `${spec.id} solved`).toBe(true);
    }
  });

  it('obeys exact slice cyclic periods (4 for 90°, 8 for 45°, 12 for 30°)', () => {
    for (const spec of MIXUP_CATALOG) {
      const state = MixupState.solved(spec);
      for (const s of state.legalSlices()) {
        for (let k = 0; k < s.stepOrder; k++) {
          const check = state.turn(s.id, 1);
          expect(check.ok).toBe(true);
          if (k < s.stepOrder - 1) {
            expect(state.isSolved().solved, `${spec.id} ${s.id} step ${k + 1}`).toBe(false);
          }
        }
        expect(state.isSolved().solved, `${spec.id} ${s.id} full period`).toBe(true);
      }
    }
  });

  it('reverses arbitrary legal scrambles across all models cleanly', () => {
    for (let i = 0; i < MIXUP_CATALOG.length; i++) {
      const spec = MIXUP_CATALOG[i];
      const state = MixupState.solved(spec);
      const moves = scrambleMixup(state, 20, 1000 + i * 77);
      expect(moves.length, `${spec.id} scramble length`).toBe(20);
      expect(state.isSolved().solved, `${spec.id} after scramble`).toBe(false);

      const inv = invertMoves(moves);
      for (const m of inv) {
        expect(state.tryTurn(m.slice, m.steps), `${spec.id} invert ${m.slice}`).toBe(true);
      }
      expect(state.isSolved().solved, `${spec.id} restored solved`).toBe(true);
    }
  });

  it('thoroughly scrambles, separates multi-layer/cap/split orbits, and shape-shifts all models', () => {
    for (let i = 0; i < MIXUP_CATALOG.length; i++) {
      const spec = MIXUP_CATALOG[i];
      const state = MixupState.solved(spec);
      const moves = scrambleMixup(state, undefined, 0x517ed3a1 + i * 97);
      expect(moves.length, `${spec.id} full scramble length`).toBeGreaterThanOrEqual(30);

      let moved = 0;
      let offCube = 0;
      for (let k = 0; k < state.pieces.length; k++) {
        if (state.getOrientationIndex(k) !== 0) moved++;
        const m = state.getPieceMatrix(k);
        if (!m.every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) offCube++;
      }
      expect(moved / state.pieces.length, `${spec.id} moved ratio`).toBeGreaterThanOrEqual(0.9);
      expect(offCube, `${spec.id} shape-shifted pieces`).toBeGreaterThanOrEqual(8);

      if (spec.layers.includes(4)) {
        const byFace = new Map<string, number[]>();
        for (let k = 0; k < state.pieces.length; k++) {
          if (state.pieces[k].kind === 'center') {
            const face = state.pieces[k].label.split('-')[1];
            const arr = byFace.get(face) ?? [];
            arr.push(state.getOrientationIndex(k));
            byFace.set(face, arr);
          }
        }
        for (const [face, arr] of byFace) {
          if (arr.length > 1) {
            expect(new Set(arr).size, `${spec.id} center face ${face} split`).toBeGreaterThan(1);
          }
        }
      }

      if (spec.family === 'plus') {
        let separatedCaps = 0;
        let totalCaps = 0;
        for (let k = 0; k < state.pieces.length; k++) {
          if (state.pieces[k].kind === 'plus-outer-edge') {
            for (const j of [k + 1, k + 2]) {
              totalCaps++;
              if (state.getOrientationIndex(k) !== state.getOrientationIndex(j)) separatedCaps++;
            }
          }
        }
        expect(separatedCaps / totalCaps, `${spec.id} plus caps separated`).toBeGreaterThanOrEqual(0.75);
      }

      if (spec.edgeSplit && spec.family !== '30deg' && spec.family !== 'limcube4v4' && spec.layers.includes(4)) {
        let separatedHalves = 0;
        for (let k = 0; k < state.pieces.length; k += 2) {
          if (
            state.pieces[k].kind === 'edge-half' &&
            state.pieces[k + 1]?.kind === 'edge-half' &&
            state.getOrientationIndex(k) !== state.getOrientationIndex(k + 1)
          ) {
            separatedHalves++;
          }
        }
        expect(separatedHalves, `${spec.id} split edge halves`).toBeGreaterThanOrEqual(4);
      }

      if (spec.family === '30deg' || spec.family === 'limcube4v4') {
        let separatedTriples = 0;
        for (let k = 0; k < state.pieces.length; k++) {
          if (state.pieces[k].kind === 'strip30-inner') {
            const o1 = state.getOrientationIndex(k);
            const o2 = state.getOrientationIndex(k + 1);
            const o3 = state.getOrientationIndex(k + 2);
            if (!(o1 === o2 && o2 === o3)) separatedTriples++;
          }
        }
        expect(separatedTriples, `${spec.id} 30deg strip triples separated`).toBeGreaterThanOrEqual(16);
      }

      for (const m of invertMoves(moves)) {
        expect(state.tryTurn(m.slice, m.steps), `${spec.id} invert ${m.slice}`).toBe(true);
      }
      expect(state.isSolved().solved, `${spec.id} restored solved`).toBe(true);
    }
  }, 120_000);

  it('allows perpendicular 45° middle turns and outer turns after 45° mixup on 3x3 Mixup', () => {
    const state = MixupState.solved(getMixupSpec('3x3-mixup'));
    // E (45° around -Y) swaps edges into center slots & centers into edge slots
    expect(state.tryTurn('E', 1)).toBe(true);
    // U and D stay completely clear of E and should remain legal
    expect(state.checkTurn('U', 1).ok).toBe(true);
    expect(state.checkTurn('D', 1).ok).toBe(true);
    // Edge now sits rotated in F center slot; F (z >= D1) and M (|x| <= D1) should remain legal!
    expect(state.checkTurn('F', 1).ok).toBe(true);
    expect(state.checkTurn('M', 1).ok).toBe(true);
    expect(state.checkTurn('M', -1).ok).toBe(true);
    expect(state.checkTurn('S', 1).ok).toBe(true);

    // Apply sequence from clean state, then invert cleanly
    const st2 = MixupState.solved(getMixupSpec('3x3-mixup'));
    const seq = parseMoves("E F M' E2 S U' D", st2.sliceMap);
    for (const m of seq) expect(st2.tryTurn(m.slice, m.steps), `${m.slice}(${m.steps})`).toBe(true);
    for (const m of invertMoves(seq)) expect(st2.tryTurn(m.slice, m.steps)).toBe(true);
    expect(st2.isSolved().solved).toBe(true);
  });

  it('blocks 0-plane half-turns on solid 4x4 Mixup/Plus after 45° E turn, but unlocks them on 4x4 Edge-Split', () => {
    const oskar4 = MixupState.solved(getMixupSpec('4x4-mixup'));
    const plus4 = MixupState.solved(getMixupSpec('4x4-mixup-plus'));
    const split4 = MixupState.solved(getMixupSpec('4x4-mixup-edge-split'));

    for (const st of [oskar4, plus4, split4]) {
      expect(st.tryTurn('E', 1)).toBe(true); // 45° equator turn puts edges across x=0 and z=0!
    }

    // Solid edges straddle x=0 and z=0 after E (45°), blocking Rw/Lw/Mr/Ml/Fw/Bw/Sf/Sb
    expect(oskar4.checkTurn('Rw', 1).ok).toBe(false);
    expect(oskar4.checkTurn('Mr', 1).ok).toBe(false);
    expect(plus4.checkTurn('Rw', 1).ok).toBe(false);
    expect(plus4.checkTurn('Mr', 1).ok).toBe(false);

    // On Edge-Split, the 45° edge split plane aligns cleanly with x=0 and z=0 -> UNLOCKED!
    expect(split4.checkTurn('Rw', 1).ok).toBe(true);
    expect(split4.checkTurn('Mr', 1).ok).toBe(true);
    expect(split4.checkTurn('Fw', 1).ok).toBe(true);
    // Turning Rw 90° physically separates the two diagonal edge halves across x=0!
    expect(split4.tryTurn('Rw', 1)).toBe(true);
    expect(split4.tryTurn('U', 1)).toBe(true);
    // Now reverse
    expect(split4.tryTurn('U', -1)).toBe(true);
    expect(split4.tryTurn('Rw', -1)).toBe(true);
    expect(split4.tryTurn('E', -1)).toBe(true);
    expect(split4.isSolved().solved).toBe(true);
  });

  it('supports independent Eu/Ed 45° slices and Y=0 splits on 3x3x4 and 4x4x3', () => {
    const m334 = MixupState.solved(getMixupSpec('3x3x4-mixup-edge-split'));
    expect(m334.sliceMap.has('Eu')).toBe(true);
    expect(m334.sliceMap.has('Ed')).toBe(true);
    expect(m334.sliceMap.has('Mr')).toBe(false);

    expect(m334.tryTurn('Eu', 1)).toBe(true);
    expect(m334.tryTurn('F', 1)).toBe(true);
    // 90° F turn rotates 2x1 center strip across y=0, physically bandaging Ed/Eu until undone or turned 180°
    expect(m334.checkTurn('Ed', -1).ok).toBe(false);
    expect(m334.tryTurn('F', 1)).toBe(true); // Now F2 = 180°, y=0 is unblocked!
    expect(m334.tryTurn('Ed', -1)).toBe(true);
    expect(m334.tryTurn('Ed', 1)).toBe(true);
    expect(m334.tryTurn('F', 2)).toBe(true);
    expect(m334.tryTurn('Eu', -1)).toBe(true);
    expect(m334.isSolved().solved).toBe(true);

    const m443 = MixupState.solved(getMixupSpec('4x4x3-mixup-plus'));
    expect(m443.sliceMap.has('Eu')).toBe(false);
    expect(m443.sliceMap.has('Mr')).toBe(true);
    expect(m443.sliceMap.has('Sf')).toBe(true);
    expect(m443.tryTurn('Mr', 1)).toBe(true);
    expect(m443.tryTurn('U', 1)).toBe(true);
    expect(m443.tryTurn('U', -1)).toBe(true);
    expect(m443.tryTurn('Mr', -1)).toBe(true);
    expect(m443.isSolved().solved).toBe(true);
  });

  it('supports 30° and 60° middle-slice jumbling & center-strip swaps on 30° Mixup', () => {
    const st = MixupState.solved(getMixupSpec('3x3-mixup-30deg'));
    // 30° middle turn moves Med strip [T2, T3] cleanly into center band [-T1, +T1]!
    expect(st.tryTurn('M', 1)).toBe(true);
    // So perpendicular U/D (90°) and E (30°/60°) remain UNBLOCKED!
    expect(st.checkTurn('U', 1).ok).toBe(true);
    expect(st.checkTurn('E', 1).ok).toBe(true);
    expect(st.checkTurn('E', 2).ok).toBe(true);
    expect(st.checkTurn('S', 1).ok).toBe(true);

    // 60° middle turn keeps clear cuts too
    const st2 = MixupState.solved(getMixupSpec('3x3-mixup-30deg'));
    expect(st2.tryTurn('M', 2)).toBe(true);
    expect(st2.checkTurn('E', 1).ok).toBe(true);
    expect(st2.tryTurn('E', 1)).toBe(true);
    expect(st2.tryTurn('E', -1)).toBe(true);
    expect(st2.tryTurn('M', -2)).toBe(true);
    expect(st2.isSolved().solved).toBe(true);

    // 30° middle turn followed by perpendicular 90° and 30°/60° turns keeps OuterThin/Med unblocked
    const st3 = MixupState.solved(getMixupSpec('3x3-mixup-30deg'));
    expect(st3.tryTurn('M', 1)).toBe(true);
    expect(st3.tryTurn('U', 1)).toBe(true);
    expect(st3.checkTurn('S', 1).ok).toBe(true);
    expect(st3.checkTurn('S', -1).ok).toBe(true);
    expect(st3.checkTurn('S', 2).ok).toBe(true);
    expect(st3.tryTurn('S', 1)).toBe(true);
    expect(st3.tryTurn('S', -1)).toBe(true);
    expect(st3.tryTurn('U', -1)).toBe(true);
    expect(st3.tryTurn('M', -1)).toBe(true);
    expect(st3.isSolved().solved).toBe(true);
  });
});
