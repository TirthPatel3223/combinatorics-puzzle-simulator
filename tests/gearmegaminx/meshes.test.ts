import type { Manifold } from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { CUBE_GROUP, FACE_NORMAL, type Face, rotAxisAngle } from '../../src/gear3/geometry';
import { GEAR_SPIN_PER_HALF_RAD } from '../../src/gear3/moves';
import { mat4Of } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { DODECA_FACES } from '../../src/gearmegaminx/config';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { buildGearMegaminxGeometry, buildSolids } from '../../src/gearmegaminx/render/pieces';
import { type Mat3, type Vec3, dot, mat3Mul, mat3Vec, normalize } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const T = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Largest pairwise overlap for each of the times, while `face` does a half turn from `state`. */
function overlaps(state: Gear3State, face: Face, times: readonly number[], spinPerHalf = GEAR_SPIN_PER_HALF_RAD): string[] {
  return scoped((keepAll) => {
    const { parts, cogs, core } = buildSolids(wasm, keepAll, MODEL);
    const { layer, slice } = state.movingParts(face);
    const n = FACE_NORMAL[face];
    const log: string[] = [];
    for (const t of times) {
      scoped((keep) => {
        const posed: { name: string; m: Manifold; dir: Vec3 | null }[] = [{ name: 'core', m: core, dir: null }];
        const place = (name: string, solid: Manifold, homeOri: number, home: Vec3, world: Mat3) => {
          const d = mat3Mul(world, T(CUBE_GROUP.elements[homeOri]));
          posed.push({ name, m: keep(solid.transform(mat4Of(d))), dir: normalize(mat3Vec(d, home)) });
        };
        for (const p of MODEL.pieces) {
          const angle = layer.includes(p.id) ? -Math.PI * t : slice.includes(p.id) ? (-Math.PI / 2) * t : 0;
          const go = (m: Mat3) => (angle ? mat3Mul(rotAxisAngle(n, angle), m) : m);
          place(p.name, parts[p.id], p.homeOri, p.homePos, go(state.baseMatrix(p.id)));
          if (p.edgeIndex < 0) continue;
          let m = state.cogMatrix(p.edgeIndex);
          if (slice.includes(p.id)) m = mat3Mul(m, rotAxisAngle([0, 1, 1], spinPerHalf * t));
          place(`cog ${p.name}`, cogs[p.edgeIndex], p.homeOri, p.homePos, go(m));
        }
        for (let i = 0; i < posed.length; i++) {
          for (let j = 0; j < i; j++) {
            const [a, b] = [posed[i], posed[j]];
            // Every piece lies within 45° of its own axis, so far-apart axes cannot meet.
            if (a.dir && b.dir && dot(a.dir, b.dir) < 0) continue;
            const v = keep(a.m.intersect(b.m)).volume();
            if (v > 1e-6) log.push(`${face} ${t}: ${v.toExponential(2)} ${a.name} / ${b.name}`);
          }
        }
      });
    }
    return log;
  });
}

describe('Gear Megaminx solids', () => {
  const geo = buildGearMegaminxGeometry(wasm, MODEL);

  it('has 26 pieces, 12 cogs and 7 stickers of each of the 12 colours', () => {
    expect(geo.parts.length).toBe(26);
    expect(geo.cogs.length).toBe(12);
    const by = { corner: new Set<number>(), centre: new Set<number>(), edge: new Set<number>() };
    MODEL.pieces.forEach((p) => by[p.kind].add(geo.parts[p.id].stickers.length));
    expect([...by.corner]).toEqual([3]);
    expect([...by.centre]).toEqual([2]);
    expect([...by.edge]).toEqual([3]);
    geo.cogs.forEach((c) => expect(c!.stickers.length).toBe(1));
    const colours = [...geo.parts, ...geo.cogs].flatMap((p) => p!.stickers.map((x) => x.color));
    expect(colours.length).toBe(84);
    for (const f of DODECA_FACES) expect(colours.filter((c) => c === f.color).length).toBe(7);
  });

  it('is made of single solids', () => {
    scoped((keep) => {
      const { parts, cogs } = buildSolids(wasm, keep, MODEL);
      for (const s of [...parts, ...cogs]) expect(s.decompose().map(keep).length).toBe(1);
    });
  });

  it('never overlaps, at rest or part way through a turn', { timeout: 400000 }, () => {
    const solved = Gear3State.solved(MODEL);
    const mixed = Gear3State.solved(MODEL).applyAll([
      { face: 'R', amount: 2 },
      { face: 'U', amount: -2 },
      { face: 'F', amount: 4 },
      { face: 'L', amount: 2 },
    ]);
    expect(overlaps(solved, 'R', [0, 0.03, 0.07, 0.1, 0.14, 0.2, 0.5])).toEqual([]);
    expect(overlaps(mixed, 'U', [0, 0.05, 0.12, 0.25, 0.37])).toEqual([]);
  });

  it('meshes only with the real ratio and direction: other spins drive teeth through teeth', { timeout: 400000 }, () => {
    const solved = Gear3State.solved(MODEL);
    const deg = Math.PI / 180;
    for (const spin of [-300, 0, 180, 240, 360]) expect(overlaps(solved, 'R', [0.1, 0.25], spin * deg), `${spin}`).not.toEqual([]);
  });
});
