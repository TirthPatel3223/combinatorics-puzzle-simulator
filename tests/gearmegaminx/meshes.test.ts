import type { Manifold } from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { CUBE_GROUP, FACE_NORMAL, type Face, rotAxisAngle } from '../../src/gear3/geometry';
import { GEAR_SPIN_PER_HALF_RAD } from '../../src/gear3/moves';
import { mat4Of } from '../../src/gear3/render/pieces';
import { Gear3State } from '../../src/gear3/state';
import { DODECA_FACES } from '../../src/gearmegaminx/config';
import { GEAR_MEGAMINX_MODEL as MODEL } from '../../src/gearmegaminx/model';
import { buildGearMegaminxGeometry, buildSolids } from '../../src/gearmegaminx/render/pieces';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const T = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/** Largest pairwise overlap while `face` is `t` of the way through a half turn from `state`. */
function worstOverlap(state: Gear3State, face: Face, t: number): { worst: number; pair: string } {
  return scoped((keep) => {
    const { parts, cogs, core } = buildSolids(wasm, keep, MODEL);
    const { layer, slice } = state.movingParts(face);
    const n = FACE_NORMAL[face];
    const posed: { name: string; m: Manifold }[] = [{ name: 'core', m: core }];
    const place = (solid: Manifold, homeOri: number, world: Mat3) =>
      keep(solid.transform(mat4Of(mat3Mul(world, T(CUBE_GROUP.elements[homeOri])))));
    for (const p of MODEL.pieces) {
      const turn = layer.includes(p.id) ? rotAxisAngle(n, -Math.PI * t) : slice.includes(p.id) ? rotAxisAngle(n, (-Math.PI / 2) * t) : null;
      const go = (m: Mat3) => (turn ? mat3Mul(turn, m) : m);
      posed.push({ name: p.name, m: place(parts[p.id], p.homeOri, go(state.baseMatrix(p.id))) });
      if (p.edgeIndex >= 0) {
        let m = state.cogMatrix(p.edgeIndex);
        if (slice.includes(p.id)) m = mat3Mul(m, rotAxisAngle([0, 1, 1], GEAR_SPIN_PER_HALF_RAD * t));
        posed.push({ name: `cog ${p.name}`, m: place(cogs[p.edgeIndex], p.homeOri, go(m)) });
      }
    }
    let worst = 0;
    let pair = '';
    for (let i = 0; i < posed.length; i++) {
      for (let j = 0; j < i; j++) {
        const v = keep(posed[i].m.intersect(posed[j].m)).volume();
        if (v > worst) [worst, pair] = [v, `${posed[i].name} / ${posed[j].name}`];
      }
    }
    return { worst, pair };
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

  it('never overlaps, at rest or part way through a turn', { timeout: 120000 }, () => {
    const solved = Gear3State.solved(MODEL);
    const mixed = Gear3State.solved(MODEL).applyAll([
      { face: 'R', amount: 2 },
      { face: 'U', amount: -2 },
      { face: 'F', amount: 4 },
      { face: 'L', amount: 2 },
    ]);
    const log: string[] = [];
    for (const [name, s] of [['solved', solved], ['mixed', mixed]] as const) {
      for (const face of ['R', 'U'] as const) {
        for (const t of [0, 0.03, 0.05, 0.08, 0.1, 0.13, 0.16, 0.2, 0.25, 0.37, 0.5]) {
          const { worst, pair } = worstOverlap(s, face, t);
          if (worst > 1e-6) log.push(`${name} ${face} ${t}: ${worst.toExponential(2)} ${pair}`);
        }
      }
    }
    expect(log).toEqual([]);
  });
});
