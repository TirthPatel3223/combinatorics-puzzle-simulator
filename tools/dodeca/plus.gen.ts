/** npx vite-node tools/dodeca/plus.gen.ts: where one jumbling turn of the Andromeda carries the cuts of its neighbours. */
import { dodecaModel } from '../../src/dodeca/model';
import { DodecaState } from '../../src/dodeca/state';
import { axisAngleMat3, dot, mat3Vec, type Vec3 } from '../../src/puzzle/vec';
const m = dodecaModel('andromeda-dodecahedron');
const s = DodecaState.solved(m);
const axes = m.caps.map((c) => c.n);
console.log('region', JSON.stringify(m.caps[0].region), 'first stops', s.stops(0, 1).map((x) => `${x.label} ${((x.angle * 180) / Math.PI).toFixed(3)}`).join(', '));
const a0 = axes[0];
console.log('neighbours', axes.map((a, j) => [j, (Math.acos(Math.min(1, dot(a, a0))) * 180) / Math.PI] as const).filter(([, d]) => d < 60 && d > 1).sort((x, y) => x[1] - y[1]).map(([j, d]) => `${j}:${d.toFixed(2)}`).join(' '));
/** Same place under the 60 rotations. */
const name = (v: Vec3) => { const all = m.spec.group.map((g) => mat3Vec(g, v)); all.sort((p, q) => q[2] - p[2] || q[1] - p[1] || q[0] - p[0]); return all[0].map((x) => x.toFixed(4)).join(','); };
const orbits = new Map<string, string[]>();
for (const x of s.stops(0, 1)) for (let j = 1; j < axes.length; j++) {
  const d = (Math.acos(Math.min(1, dot(axes[j], a0))) * 180) / Math.PI;
  if (d > 50) continue;
  const v = mat3Vec(axisAngleMat3(a0, x.angle), axes[j]);
  if (axes.some((a) => dot(a, v) > 1 - 1e-7)) continue;
  const k = name(v);
  orbits.set(k, [...(orbits.get(k) ?? []), `${((x.angle * 180) / Math.PI).toFixed(1)}/${j}(${d.toFixed(1)})`]);
}
console.log(orbits.size, 'new orbits');
for (const [k, v] of orbits) console.log(k, v.join(' '));
const { DODECA_SPECS } = await import('../../src/dodeca/specs');
const plus = DODECA_SPECS['andromeda-dodecahedron-plus'];
console.log('caps', plus.caps!.length);
