/** Measures how well random scrambles of several lengths mix: npx vitest run -c tools/gearocta/vitest.config.ts mixing */
import { it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { CORNER_SLOTS, EDGE_SLOTS, FACE_SLOTS, type Slot } from '../../src/gearocta/geometry';
import { EDGE0, FACE0, PIECES } from '../../src/gearocta/pieces';
import { generateScramble } from '../../src/gearocta/scramble';
import { GearOctaState } from '../../src/gearocta/state';

const slotOf = (id: number): Slot => [CORNER_SLOTS, EDGE_SLOTS, FACE_SLOTS][id < EDGE0 ? 0 : id < FACE0 ? 1 : 2][PIECES[id].home];
/** Neighbours when solved, by kind. Together = the same relative place and the same teeth against each other. */
const PAIRS: [string, number, number, number][] = [['edge-face', 1, 2, 0.8], ['edge-edge', 1, 1, 0.49], ['corner-edge', 0, 1, 0.7], ['face-face', 2, 2, 0.32]];
const kindOf = (id: number) => (id < EDGE0 ? 0 : id < FACE0 ? 1 : 2);
it('mixing', () => {
  const N = 4000;
  const solved = GearOctaState.solved();
  const rel = (s: GearOctaState, a: number, b: number) => {
    const [p, q] = [s.matrix(a), s.matrix(b)];
    return [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => Math.round(100 * (p[i] * q[j] + p[3 + i] * q[3 + j] + p[6 + i] * q[6 + j])))).join();
  };
  for (const len of [10, 15, 20, 25, 30, 40, 80]) {
    const home = [0, 0, 0], right = [0, 0, 0], spin = [new Array(8).fill(0), new Array(8).fill(0)], n = [6, 12, 8];
    const together = PAIRS.map(() => [0, 0]);
    for (let seed = 1; seed <= N; seed++) {
      const s = GearOctaState.solved().applyAll(generateScramble(seed * 7919, len));
      for (const p of PIECES) {
        const k = kindOf(p.id), at = s.slot[p.id] === p.home;
        home[k] += +at;
        right[k] += +(at && s.k[p.id] === 0);
        if (k < 2) spin[k][s.k[p.id]]++;
      }
      if (seed <= 600)
        PAIRS.forEach(([, a, b, c], i) => {
          for (const p of PIECES) for (const q of PIECES) {
            if (kindOf(p.id) !== a || kindOf(q.id) !== b || (a === b && p.id >= q.id) || dot(slotOf(p.id).dir, slotOf(q.id).dir) < c) continue;
            together[i][0]++;
            // face pieces look the same after a third of a turn, so compare centres for them
            const same = a === 2 || b === 2
              ? Math.abs(dot(dirOf(s, p.id), dirOf(s, q.id)) - dot(slotOf(p.id).dir, slotOf(q.id).dir)) < 1e-6 && (b !== 2 || a === 2 || local(s, p.id, q.id) === local(solved, p.id, q.id))
              : rel(s, p.id, q.id) === rel(solved, p.id, q.id);
            if (same) together[i][1]++;
          }
        });
    }
    const pc = (x: number) => (100 * x).toFixed(1);
    console.info(len, 'home', home.map((h, k) => pc(h / N / n[k])).join('/'), 'home+right way', right.map((h, k) => pc(h / N / n[k])).join('/'),
      'spin range', spin.map((s, k) => `${pc(Math.min(...s) / N / n[k])}-${pc(Math.max(...s) / N / n[k])}`).join(' '), 'pairs', PAIRS.map(([name], i) => `${name} ${pc(together[i][1] / together[i][0])}`).join(' '));
  }
  function dirOf(s: GearOctaState, id: number) { return [CORNER_SLOTS, EDGE_SLOTS, FACE_SLOTS][kindOf(id)][s.slot[id]].dir; }
  function local(s: GearOctaState, a: number, b: number) {
    const m = s.matrix(a), d = dirOf(s, b);
    return [0, 1, 2].map((i) => Math.round(100 * (m[i] * d[0] + m[3 + i] * d[1] + m[6 + i] * d[2]))).join();
  }
});
