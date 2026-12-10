import { describe, expect, it } from 'vitest';
import {
  formatAlgorithm,
  formatMove,
  invertAlgorithm,
  parseAlgorithm,
  parseMove,
} from '../../src/quantum4/notation';
import { type QuantumMove, QuantumState, invertMove } from '../../src/quantum4/state';

describe('MF8 Quantum Cube V4 notation', () => {
  it('formats, parses, and inverts all face stops and edge jumble stops', () => {
    const faceSamples: QuantumMove[] = [
      { kind: 'face', axis: 'U', steps: 1 },
      { kind: 'face', axis: 'D', steps: -1 },
      { kind: 'face', axis: 'F', steps: 2 },
      { kind: 'face', axis: 'B', steps: -2 },
      { kind: 'face', axis: 'R', steps: 3 },
      { kind: 'face', axis: 'L', steps: -3 },
      { kind: 'face', axis: 'F', steps: 4 },
    ];
    for (const m of faceSamples) {
      const txt = formatMove(m);
      expect(parseMove(txt)).toEqual(m);
      const round = invertMove(invertMove(m));
      expect(round).toEqual(m);
    }

    const edgeSamples: QuantumMove[] = [
      { kind: 'edge', axis: 'UR', stop: '1+' },
      { kind: 'edge', axis: 'UR', stop: '1-' },
      { kind: 'edge', axis: 'UF', stop: 'q+' },
      { kind: 'edge', axis: 'UF', stop: 'q-' },
      { kind: 'edge', axis: 'FR', stop: '2+' },
      { kind: 'edge', axis: 'FR', stop: '2-' },
      { kind: 'edge', axis: 'BL', stop: '2' },
    ];
    for (const m of edgeSamples) {
      const txt = formatMove(m);
      expect(parseMove(txt)).toEqual(m);
      expect(invertMove(invertMove(m))).toEqual(m);
    }
  });

  it('parses comma/whitespace algorithms, reversed edge pairs, and aliases', () => {
    const alg = parseAlgorithm("F45, B-45 RF90 RU-1 F- F' F-45 B+45");
    expect(formatAlgorithm(alg)).toBe("F+ B- FRq UR- F- F' F- B+");

    // Algorithm followed by its inverse returns solved state
    const commutator = parseAlgorithm("R L F+ B- URq F URq' F' F- B+ L' R'");
    const inv = invertAlgorithm(commutator);
    const st = new QuantumState();
    for (const m of [...commutator, ...inv]) {
      expect(st.applyMut(m).ok).toBe(true);
    }
    expect(st.isSolved()).toBe(true);
  });

  it('rejects unknown tokens cleanly', () => {
    expect(() => parseMove('')).toThrow();
    expect(() => parseMove('FB')).toThrow();
    expect(() => parseMove('F99')).toThrow();
    expect(() => parseMove('URz')).toThrow();
  });
});
