import { describe, expect, it } from 'vitest';
import { BERMUDA_MINX, BERMUDA_MINXES, cutDepth } from '../../src/assorted/families/bermudaminx';
import { DODECA } from '../../src/assorted/families/hollow';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { State } from '../../src/assorted/state';
import { type Vec3, axisAngleMat3, length, mat3Vec, scale, sub } from '../../src/puzzle/vec';
import { modelOf } from './checks';

const id = (planet: string) => `dayan-bermuda-megaminx-${planet}` as AssortedId;
const names = (st: State) => st.free().map((g) => st.model.spec.grips[g].name).join(' ');
const after = (planet: string, text: string) => {
  const st = State.solved(modelOf(id(planet)));
  for (const m of parseSequence(st.model, text)) expect(st.apply(resolveMove(st, m)!), `${planet} ${text}`).toBe(true);
  return st;
};
/** How many sides have a middle other than a Megaminx's, and which sides turn when solved: worked out from mf8's nets (tools/bermudaminx). */
const PLANETS: Record<string, readonly [number, string]> = {
  mercury: [6, 'F D'], venus: [4, 'U DBR DBL'], earth: [4, 'U BR BL D'], mars: [6, 'U D'],
  jupiter: [6, 'R D'], saturn: [3, 'U R DR B DL'], uranus: [4, 'U BR BL D'], neptune: [6, 'U D'],
};

describe('Bermuda Megaminxes', () => {
  it.each(Object.entries(PLANETS))('%s has 12 middles, 30 edges and 20 corners, and only these sides are free', (planet, [odd, free]) => {
    const model = modelOf(id(planet));
    expect([1, 2, 3].map((k) => model.pieces.filter((p) => p.faces.length === k).length)).toEqual([12, 30, 20]);
    expect(model.spec.grips.filter((g) => g.degrees === 36)).toHaveLength(odd);
    expect(names(State.solved(model))).toBe(free);
  });

  it('lines of either kind cross an edge in the same two points', () => {
    const [u, f, l] = ['U', 'F', 'L'].map((n) => DODECA.find((x) => x.name === n)!.n);
    const r = 1 / BERMUDA_MINX.bend;
    // The next side's line, and the line towards the corner beyond the other end of the edge.
    const off = (n: Vec3, p: Vec3) => length(sub(p, scale(n, cutDepth() + r))) - r;
    const turned = [1, -1].map((s) => mat3Vec(axisAngleMat3(u, (s * 3 * 36 * Math.PI) / 180), l));
    const mid = scale([u[0] + f[0], u[1] + f[1], u[2] + f[2]], 1 / (1 + 1 / Math.sqrt(5)));
    const along: Vec3 = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const zero = (n: Vec3) => {
      const at = (t: number) => off(n, [mid[0] + t * along[0], mid[1] + t * along[1], mid[2] + t * along[2]]);
      const roots: number[] = [];
      for (let t = -0.45; t < 0.45; t += 1e-4) if (at(t) * at(t + 1e-4) < 0) roots.push(t + 5e-5);
      return roots.map(Math.abs);
    };
    const straight = zero(l);
    expect(straight).toHaveLength(1);
    const across = turned.flatMap(zero);
    expect(across.some((t) => Math.abs(t - straight[0]) < 2e-4)).toBe(true);
  });

  it('a turned pentagon blocks its neighbours until it stands 36° off', () => {
    // Mars's white side holds up all five neighbours; the yellow one has nothing else in its way.
    expect(names(State.solved(modelOf(id('mars'))))).toBe('U D');
    expect(names(after('mars', 'U'))).toContain('BL');
    expect(names(after('mars', 'U2'))).toBe('U D');
    expect(after('mars', 'U').inShape()).toBe(false);
    expect(after('mars', 'U2').inShape()).toBe(true);
  });

  it('a rhombus frees the same sides after half a turn', () => {
    // Venus's cream side cannot turn at first: the pink one has to make way.
    const st = after('venus', 'U5');
    expect(st.isSolved()).toBe(false);
    expect(st.free().length).toBeGreaterThan(0);
    for (let k = 0; k < 10; k++) st.apply(st.step(0, 1));
    expect(names(st)).toBe(names(after('venus', 'U5')));
  });

  it('every planet is in the library', () => {
    expect(Object.keys(BERMUDA_MINXES).sort()).toEqual(Object.keys(PLANETS).map(id).sort());
  });
});
