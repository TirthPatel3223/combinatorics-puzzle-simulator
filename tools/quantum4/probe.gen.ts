import { it } from 'vitest';
import { EDGES } from '../../src/quantum4/geometry';
import { QUANTUM_PIECES } from '../../src/quantum4/pieces';
import { QuantumState } from '../../src/quantum4/state';
import { parseAlgorithm } from '../../src/quantum4/notation';
import { rotateVec3 } from '../../src/quantum4/orient';

const f = (n: number) => n.toFixed(3);

it('probe: describe the two blockers of UR after R L', () => {
  const st = new QuantumState(QUANTUM_PIECES);
  for (const m of parseAlgorithm('R L')) st.applyMut(m);
  const n = EDGES.UR.normal;
  for (const i of st.checkTurn('UR').straddlers) {
    const p = QUANTUM_PIECES[i];
    const m = st.orientation(i);
    const pts = p.samples.map((s) => rotateVec3(m, s));
    const pr = pts.map((q) => q[0] * n[0] + q[1] * n[1] + q[2] * n[2]);
    const lo = [0, 1, 2].map((k) => Math.min(...pts.map((q) => q[k])));
    const hi = [0, 1, 2].map((k) => Math.max(...pts.map((q) => q[k])));
    console.log(`piece ${i} ${p.kind} ${p.stickers.map((s) => s.id).join('+')} atoms=${p.atoms.length}`);
    console.log(`  x[${f(lo[0])},${f(hi[0])}] y[${f(lo[1])},${f(hi[1])}] z[${f(lo[2])},${f(hi[2])}] proj[${f(Math.min(...pr))},${f(Math.max(...pr))}] cut=0.528`);
    for (const a of p.atoms) {
      const v = a.vertices.map((q) => rotateVec3(m, q));
      const ap = v.map((q) => q[0] * n[0] + q[1] * n[1] + q[2] * n[2]);
      console.log(`    atom centroid=${rotateVec3(m, a.centroid).map(f)} vol=${a.volume.toFixed(5)} proj[${f(Math.min(...ap))},${f(Math.max(...ap))}]`);
    }
  }
});
