import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { MM } from '../../src/timurgearskewb/config';
import { CORNERS, type Move, moveRotation } from '../../src/timurgearskewb/geometry';
import { parseSequence } from '../../src/timurgearskewb/notation';
import { PIECES } from '../../src/timurgearskewb/pieces';
import { loadManifoldKernel } from '../../src/render/manifold';
import { type MeshData, type PieceMesh, buildPieceMeshes } from '../../src/timurgearskewb/render/solids';
import { TimurGearSkewbState, gearRotation } from '../../src/timurgearskewb/state';
import { axisAngleMat3, mat3Mul } from '../../src/puzzle/vec';
import type { Mat3 } from '../../src/puzzle/vec';

let wasm: ManifoldToplevel;
let meshes: PieceMesh[];
const solids = new Map<string, Manifold>();

const solid = (m: MeshData, key: string): Manifold => {
  let s = solids.get(key);
  if (!s) {
    s = new wasm.Manifold(
      new wasm.Mesh({ numProp: 3, vertProperties: m.positions, triVerts: m.indices }),
    );
    solids.set(key, s);
  }
  return s;
};

const mat4 = (r: Mat3) => [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, 0, 0, 0, 1] as Parameters<Manifold['transform']>[0];

/** 0.01 mm³ in model units. */
const LIMIT = 0.01 * MM ** 3;

/** The bodies of the whole puzzle: each cell, and each gear, as placed by the pose (and a partial turn). */
function bodies(state: TimurGearSkewbState, turn?: { move: Move; frac: number }): Manifold[] {
  const out: Manifold[] = [];
  const members = turn ? new Set(state.members(turn.move)) : new Set<number>();
  const gearPiece = turn ? state.gearPiece(turn.move) : -1;
  const spin = turn ? axisAngleMat3(CORNERS[turn.move.corner].vertex, ((-turn.move.dir * 2 * Math.PI) / 3) * turn.frac) : null;
  PIECES.forEach((p, i) => {
    let pose = state.pose(i);
    if (spin && members.has(i)) pose = mat3Mul(spin, pose);
    out.push(solid(meshes[i].body, `b${i}`).transform(mat4(pose)));
    if (meshes[i].gear) {
      const steps = state.gearSteps(p.gear) + (i === gearPiece && turn ? turn.move.dir * turn.frac : 0);
      const g = mat3Mul(pose, gearRotation(p.corner, steps));
      out.push(solid(meshes[i].gear!.body, `g${i}`).transform(mat4(g)));
    }
  });
  return out;
}

function worst(list: Manifold[]): { volume: number; pair: [number, number] } {
  let best = { volume: 0, pair: [-1, -1] as [number, number] };
  for (let a = 0; a < list.length; a++) {
    for (let b = a + 1; b < list.length; b++) {
      const v = list[a].intersect(list[b]).volume();
      if (v > best.volume) best = { volume: v, pair: [a, b] };
    }
  }
  return best;
}

beforeAll(async () => {
  wasm = await loadManifoldKernel();
  meshes = buildPieceMeshes(wasm);
}, 120000);

describe('the overlap check', () => {
  it('sees a piece that is turned a little out of its place', () => {
    const list = bodies(TimurGearSkewbState.solved());
    // piece 0 (a sun) nudged by 12 degrees about its own axis, and the three pieces around it: it must hit something
    const turned = list[0].transform(mat4(axisAngleMat3([1, 0, 0], (12 * Math.PI) / 180)));
    const vols = list.slice(1).map((m) => turned.intersect(m).volume());
    expect(Math.max(...vols)).toBeGreaterThan(100 * LIMIT);
  });
  it('sees the gear overlap its carrier when it is shifted along the diagonal', () => {
    const state = TimurGearSkewbState.solved();
    const geared = PIECES.findIndex((p) => p.gear >= 0);
    const gear = solid(meshes[geared].gear!.body, `g${geared}`);
    const carrier = solid(meshes[geared].body, `b${geared}`);
    const down = gear.translate([-0.12 * Math.sign(CORNERS[PIECES[geared].corner].vertex[0]), -0.12 * Math.sign(CORNERS[PIECES[geared].corner].vertex[1]), -0.12 * Math.sign(CORNERS[PIECES[geared].corner].vertex[2])]);
    expect(down.intersect(carrier).volume()).toBeGreaterThan(100 * LIMIT);
    void state;
  });
});

describe('pieces never overlap', () => {
  it('at rest, solved', () => {
    const w = worst(bodies(TimurGearSkewbState.solved()));
    expect(w.volume, `bodies ${w.pair}`).toBeLessThan(LIMIT);
  });

  it('at rest, with every gear at every step', () => {
    const s = TimurGearSkewbState.solved();
    for (const text of ['UFL', 'UFL', 'UFL', 'UFL', 'UFL', 'UBR UFL', 'DBL DFR DFR']) {
      for (const m of parseSequence(text)) s.apply(m);
      const w = worst(bodies(s));
      expect(w.volume, `after ${text}: bodies ${w.pair}`).toBeLessThan(LIMIT);
    }
  });

  it('part way through every turn, from solved and from a scramble', { timeout: 60000 }, () => {
    const states = [TimurGearSkewbState.solved(), (() => {
      const s = TimurGearSkewbState.solved();
      for (const m of parseSequence("UFL DFR' UBR UBL' DBL DFL' UFR")) s.apply(m);
      return s;
    })()];
    for (const state of states) {
      for (let c = 0; c < 8; c++) {
        for (const frac of [0.25, 0.5, 0.75]) {
          const move: Move = { corner: c, dir: 1 };
          void moveRotation(move);
          const w = worst(bodies(state, { move, frac }));
          expect(w.volume, `${CORNERS[c].name} at ${frac}: bodies ${w.pair}`).toBeLessThan(LIMIT);
        }
      }
    }
  });
});
