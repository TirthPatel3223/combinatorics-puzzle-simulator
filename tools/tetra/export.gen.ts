/**
 * Writes the final meshes (as shown in the app, solved) for tools/tetra/layover.py, in units of the frame: every
 * triangle with its piece and whether it is coloured. `wrong` is the same puzzle with its cuts about 10% off, to
 * show that the layover tells a wrong model from a right one.
 *
 *   ONLY=<part of an id> npx vitest run -c tools/tetra/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { CURVED, FIT } from '../../src/tetra/config';
import { carnation, duomo, gearPyraminx, platypus } from '../../src/tetra/curved';
import { PYRA_IDS, type PyraId } from '../../src/tetra/ids';
import { PYRA } from '../../src/tetra/pyraConfig';
import { PYRA_MAKERS } from '../../src/tetra/pyraSpecs';
import { FACE_NORMALS } from '../../src/tetra/directions';
import { type TetraModel, buildModel } from '../../src/tetra/pieces';
import { buildVisuals, roundSolids } from '../../src/tetra/render/meshes';
import { type RawPlane, TETRA_IDS, TETRA_SPECS, type TetraSpec } from '../../src/tetra/specs';
import { loadManifoldKernel } from '../../src/render/manifold';

async function dump(model: TetraModel, file: string) {
  const solids = model.spec.round ? roundSolids(await loadManifoldKernel(), model) : [];
  const at: number[] = [];
  const tag: number[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const v of buildVisuals(model, solids)) {
    if (v.id >= model.surface) continue;
    let mesh = 0;
    for (const o of v.group.children as THREE.Mesh[]) {
      if (o === v.pick) continue;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      const p = g.getAttribute('position');
      const sticker = mesh++ > 0;
      const { look } = model.spec;
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        at.push(...[a, b, c].flatMap((q) => [q.x / model.k, q.y / model.k, q.z / model.k]));
        const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        // Bare plastic: the flat part of a tile counts as coloured, its rounded edge does not.
        const flat = look.stickerless && FACE_NORMALS.some((f) => f[0] * n.x + f[1] * n.y + f[2] * n.z > 0.999);
        tag.push(v.id, sticker || flat ? 2 : 1);
      }
    }
  }
  writeFileSync(file, Buffer.concat([Buffer.from(Uint32Array.of(tag.length / 2).buffer), Buffer.from(Float32Array.from(at).buffer), Buffer.from(Uint8Array.from(tag).buffer)]));
}

const off = <P extends RawPlane>(p: P): P => (Math.abs(p.d) > 0.999 ? p : { ...p, d: Math.abs(p.d) < 1e-6 ? 0.1 : p.d * 1.1 });
type Loose = Record<string, Record<string, number> & Record<string, Record<string, number>>>;
function wrong(spec: TetraSpec): TetraSpec {
  if (!spec.round)
    return { ...spec, cuts: spec.cuts.map(off), localCuts: spec.localCuts.map((c) => ({ ...off(c), within: c.within.map(off) })), whole: spec.whole.map((r) => r.map(off)), union: spec.union.map((r) => r.map(off)) };
  if ((PYRA_IDS as readonly string[]).includes(spec.id)) {
    // Every number that places a cut, 10% off, or 0.1 of the inscribed radius for depths near the middle; sizes of the body stay.
    const cfg = PYRA as unknown as Record<string, Record<string, number | number[]>>;
    const keep = structuredClone(cfg);
    const turned = cfg.mutabilis.deg as number;
    for (const [name, c] of Object.entries(cfg)) for (const [key, v] of Object.entries(c)) {
      if (key !== 'ball') cfg[name][key] = Array.isArray(v) ? v.map((x) => (Math.abs(x) < 0.3 ? x + 0.1 : x * 1.1)) : Math.abs(v) < 0.05 || key === 'cut' ? v + 0.1 : v * 1.1;
    }
    // An angle: 10% of a quarter turn off, not 10% of its own size.
    cfg.mutabilis.deg = turned + 9;
    const out = PYRA_MAKERS[spec.id as PyraId]();
    Object.assign(cfg, keep);
    return out;
  }
  const c = structuredClone(CURVED) as unknown as Loose;
  const live = CURVED as unknown as Loose;
  live.duomo.floor += 0.1; live.duomo.wall *= 1.1;
  live.carnation.discDeg *= 1.1; live.carnation.tip *= 1.1;
  live.platypus.ring *= 1.1; live.platypus.button *= 1.1;
  live.gear.corner.mean *= 1.1; live.gear.edge.mean *= 1.1;
  const four = [1, 2, 3, 4];
  const round = { 'qiyi-duomo-cube': () => duomo(four), 'diansheng-carnation-tetrahedron': () => carnation(four), 'shengshou-q-platypus-3': () => platypus(four, four), 'heshu-gear-pyraminx': () => gearPyraminx(four) }[spec.id as string]!();
  Object.assign(live, c);
  return { ...spec, round };
}

/** The Vulcano with its inner faces at another depth. */
function recessed(spec: TetraSpec, to?: number): TetraSpec {
  if (to === undefined) return spec;
  const by = to - FIT.volcano.recess;
  const move = <P extends RawPlane>(p: P): P => (Math.abs(p.d - 1) < 1e-9 || Math.abs(p.d - 1 / 3) < 1e-9 ? p : { ...p, d: p.d + (p.d < 0 ? -by : by) });
  return { ...spec, cuts: spec.cuts.map(move), union: spec.union.map((u) => u.map(move)) };
}

it.each(TETRA_IDS.filter((x) => !process.env.ONLY || new RegExp(process.env.ONLY).test(x)))('export %s', async (id) => {
  mkdirSync('fit-out/tetra/mesh', { recursive: true });
  if (process.env.LOOK) {
    // Tries of the look, to compare: LOOK='{"name": {"border": 0.1}}'.
    for (const [name, look] of Object.entries(JSON.parse(process.env.LOOK))) await dump(buildModel({ ...recessed(TETRA_SPECS[id], (look as { recess?: number }).recess), look: { ...TETRA_SPECS[id].look, ...(look as object) } }), `fit-out/tetra/mesh/${id}.${name}`);
    return;
  }
  await dump(buildModel(TETRA_SPECS[id]), `fit-out/tetra/mesh/${id}.right`);
  await dump(buildModel(wrong(TETRA_SPECS[id])), `fit-out/tetra/mesh/${id}.wrong`);
});
