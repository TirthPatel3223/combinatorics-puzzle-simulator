import { CLASSIFICATION, PLACEMENTS } from '../../src/ui/classification';
import { mainOf } from '../../src/ui/variants';
import { describe, expect, it } from 'vitest';
import { BANDAGED, type BandagedId } from '../../src/bandaged/ids';
import { Collider } from '../../src/bandaged/collide';
import { Model } from '../../src/bandaged/model';
import { cornersOf, middleOf, to3 } from '../../src/bandaged/geom';
import { formatTurn, parseTurns } from '../../src/bandaged/notation';
import { buildPieces } from '../../src/bandaged/render/build';
import { mulberry32, scramble, togetherness } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { KIT } from '../../src/bandaged/specs/tiled';
import { degreesOf, State, type Turn, move } from '../../src/bandaged/state';

const IDS = BANDAGED.map((p) => p.id);
const models = new Map<BandagedId, Model>();
const modelOf = (id: BandagedId) => {
  if (!models.has(id)) models.set(id, new Model(specOf(id)));
  return models.get(id)!;
};
const after = (id: BandagedId, moves: string) => {
  const model = modelOf(id);
  const s = State.solved(model);
  for (const t of parseTurns(model, moves)) if (!s.apply(t)) throw new Error(`blocked at ${formatTurn(model, t)}`);
  return s;
};
const freeNames = (s: State) => [...s.free()].map((g) => s.model.spec.grips[g]).filter((g) => !g.quiet).map((g) => g.name).join(' ');

/** Parts that can turn in the solved puzzle, from the photos and shop texts. */
const FREE: Partial<Record<BandagedId, string>> = {
  'tomz-constrained-cube-ultimate': 'R L U D B',
  'evgeniy-cross-road-cube': 'R U B',
  'evgeniy-edge-road-cube': 'R L U D B',
  'evgeniy-corner-road-cube': 'R L U D B',
  'evgeniy-belt-road-cube': 'R L U D B',
  'tim-button-cube': 'R L',
  'cubestyle-constrained-3x3x2': 'R L F B M S',
  'calvins-padlock-cube': 'R L U D M E',
  'calvins-bandaged-2x2-asymmetric': 'F B',
  'calvins-bandaged-2x2-latch': 'U D F B',
  'calvins-bandaged-2x2-symmetric': 'U D F B',
  'calvins-maze-300-cube': 'R D',
  'evgeniy-spiral-3x3': 'U',
  'z-bandaged-cube-a': 'R D B',
  'z-bandaged-cube-b': 'R U B',
  'z-bandaged-cube-c': 'R U F',
  'calvins-4x4-challenger': 'D 2D Rw Lw Uw Dw Fw Bw',
  'evgeniy-bricks-4x4': 'Uw Dw',
  'evgeniy-fence-4x4': 'F B',
  'evgeniy-spiral-4x4': 'F',
  'evgeniy-spiral-5x5': 'F',
  'witeden-ai-bandaged-cube': 'Rw Lw Uw Dw Fw Bw',
  'cubetwist-bandaged-pyraminx': 'U L B u l r b',
  'calvins-evil-twin-4x4': 'U D',
  'devil-twin-5x5': 'U Uw D',
  'witeden-camouflage-3x3x3': 'Rw Lw Uw Dw Fw Bw L D B',
  'witeden-roadblock-1': 'R L U D F B',
  'witeden-roadblock-2': 'R L F B 3u 4u 1d 2d 3d 4d',
  'cubetwist-4x4-wall-cube': 'U D 2U 2D Uw Dw',
  'cubetwist-4x4-b234': 'R L U D 2U 2D Uw Dw Fw Bw',
  'cubetwist-4x4-b334': 'R L U D F B 2U 2D Uw Dw',
  'cubetwist-4x4-b443a': 'R L U D F B 2R 2L 2F 2B Rw Lw Fw Bw',
  'cubetwist-4x4-b244': 'R L F B 2R 2L 2F 2B Rw Lw Uw Dw Fw Bw',
  'cubetwist-bandaged-revenge-3': 'R L Uw Dw',
  'calvins-dia-cube-4x4': 'L U F',
  'calvins-burr-cube-5': 'F B 2F 2B S Fw Bw',
  'calvins-master-6x6-ai-bandage': '3Rw 3Lw 3Uw 3Dw 3Fw 3Bw',
};

/** Fused cubes that turn as one puzzle, with blocked layers: in the library among the joined ones, here among the bandaged. */
const GROWN: readonly BandagedId[] = ['calvins-evil-twin-4x4', 'devil-twin-5x5', 'eitans-tricube', 'muscle-man'];
/** One puzzle each, of parts of several: tests/bandaged/overlapping.test.ts. */
const MIXED: readonly BandagedId[] = ['tony-v-dome-cube', 'tony-v-robot-cube', 'tony-trophy-infinity-cube'];
/** Joined ones that are in the library among the mirror cubes. */
const MIRRORS: readonly BandagedId[] = ['siamese-mirror-cube-1', 'siamese-mirror-cube-2'];
const JOINED = BANDAGED.map((p) => p.id).filter((id) => (PLACEMENTS.get(mainOf(id))?.category === 'joined' || MIRRORS.includes(id)) && !GROWN.includes(id) && !MIXED.includes(id));

describe('bandaged puzzles', () => {
  it('has 60 bandaged, 23 joined, 7 hidden-layer and 3 mixed ones, each with its own id', () => {
    expect(new Set(IDS).size).toBe(93);
    expect(JOINED).toHaveLength(23);
  });

  it.each(Object.entries(FREE) as [BandagedId, string][])('%s starts with the right parts free', (id, names) => {
    expect(freeNames(State.solved(modelOf(id)))).toBe(names);
  });

  it.each([
    'cubetwist-4x4-wall-cube', 'cubetwist-4x4-b234', 'cubetwist-4x4-b334', 'cubetwist-4x4-b443a', 'cubetwist-4x4-b244',
    'cubetwist-bandaged-revenge-3', 'calvins-dia-cube-4x4', 'calvins-burr-cube-5', 'calvins-master-6x6-ai-bandage',
  ] as const)('%s: the example algorithm can be played from solved', (id) => {
    expect(() => after(id, modelOf(id).spec.example!)).not.toThrow();
  });

  it.each(IDS)('%s: every part turns round to where it began, and one step back undoes one step', (id) => {
    const model = modelOf(id);
    const s = State.solved(model);
    expect(s.isSolved()).toBe(true);
    for (const grip of s.free()) for (const steps of s.stops(grip)) {
      const t = s.clone();
      expect(t.apply({ grip, steps })).toBe(true);
      const back = t.inverse({ grip, steps });
      expect(t.apply(back)).toBe(true);
      expect(t.key()).toBe(s.key());
    }
  });

  it.each(IDS)('%s: scrambles are legal, listed in full, mix the puzzle and undo to solved', (id) => {
    const model = modelOf(id);
    for (const seed of [1, 2, 3]) {
      const turns = scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThan(20);
      const s = State.solved(model);
      const done: Turn[] = [];
      for (const t of turns) {
        expect(s.apply(t), formatTurn(model, t)).toBe(true);
        done.push(t);
      }
      expect(s.isSolved()).toBe(false);
      expect(togetherness(s)).toBeLessThan(id === 'cubestyle-constrained-3x3x2' ? 0.7 : 0.5);
      // The list in the panel says the same moves.
      const read = parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' '));
      const again = State.solved(model);
      for (const t of read) again.apply(t);
      expect(again.key()).toBe(s.key());
      for (const t of done.reverse()) expect(s.apply(s.inverse(t))).toBe(true);
      expect(s.key()).toBe(State.solved(model).key());
    }
  });

  it.each(IDS.filter((id) => specOf(id).scramble.algorithms))('%s: its algorithms can follow each other in any order', (id) => {
    const model = modelOf(id);
    const algs = specOf(id).scramble.algorithms!;
    const names = freeNames(State.solved(model));
    const s = State.solved(model);
    for (const k of [...algs.keys(), ...[...algs.keys()].reverse()]) {
      for (const t of parseTurns(model, algs[k])) expect(s.apply(t)).toBe(true);
      expect(freeNames(s)).toBe(names);
    }
  });

  it.each(IDS)('%s draws whole meshes with colours of its own', (id) => {
    const model = modelOf(id);
    const built = buildPieces(model);
    expect(built).toHaveLength(model.pieces.length);
    for (const b of built) {
      expect(b.positions.every(Number.isFinite)).toBe(true);
      expect(b.normals.every(Number.isFinite)).toBe(true);
      expect(Math.max(-1, ...b.paint)).toBeLessThan(model.spec.colors.length);
      // Stickerless: coloured all the way through. Below -1 it is print.
      if (model.spec.look.paint) expect(b.paint.includes(-1)).toBe(false);
    }
  });
});

describe('bandaged cubes drawn as solid pieces', () => {
  const WHOLE = IDS.filter((id) => modelOf(id).pieces.some((p) => p.body));
  /** Box that holds some points. */
  const spanOf = (points: readonly (readonly number[])[]) => [0, 1, 2].map((a) => [Math.min(...points.map((p) => p[a])), Math.max(...points.map((p) => p[a]))]);
  const holds = (span: readonly number[][], p: readonly number[], by = 1e-6) => span.every(([lo, hi], a) => p[a] > lo - by && p[a] < hi + by);

  it('are all of the two sections but the padlock, which is made of single cubies', () => {
    const { sections } = CLASSIFICATION.find((c) => c.id === 'bandaged')!;
    const own = sections.filter((s) => s.name.startsWith('Bandaged ')).flatMap((s) => s.puzzles).filter((id) => id !== 'calvins-padlock-cube');
    expect([...WHOLE].sort()).toEqual([...own].sort());
  });

  it.each(WHOLE)('%s: solids fill the cubies of their pieces and nothing else, also when it is scrambled', (id) => {
    const { pieces } = modelOf(id);
    const mids = pieces.map((p) => p.cells.map(middleOf));
    const solids = pieces.map((p) => p.body!.map((b) => spanOf(cornersOf(b))));
    /** Which piece's solid each piece is drawn by. */
    const host = pieces.map((_, i) => (solids[i].length ? i : solids.findIndex((s) => mids[i].every((m) => s.some((b) => holds(b, m))))));
    mids.forEach((own, i) => own.forEach((m) => expect(solids.flatMap((s, k) => (s.some((b) => holds(b, m)) ? [k] : []))).toEqual([host[i]])));
    // A hidden cubie that is drawn as a part of another piece never leaves it.
    const s = scramble(modelOf(id), mulberry32(7)).reduce((state, t) => (state.apply(t, false), state), State.solved(modelOf(id)));
    host.forEach((k, i) => expect(s.at[i]).toBe(s.at[k]));
  });

  it.each(WHOLE)('%s: a piece has one sticker on each side', (id) => {
    for (const { tiles } of modelOf(id).pieces) {
      const spans = tiles.map((t) => spanOf([t.outline, ...(t.more ?? [])].flat().map((q) => to3(t.plane, q))));
      spans.forEach((a, i) => spans.slice(0, i).forEach((b, k) => {
        if (tiles[i].plane.o.join() !== tiles[k].plane.o.join()) return;
        const shared = [0, 1, 2].filter((x) => Math.min(a[x][1], b[x][1]) - Math.max(a[x][0], b[x][0]) > 1e-6);
        const apart = [0, 1, 2].some((x) => Math.min(a[x][1], b[x][1]) - Math.max(a[x][0], b[x][0]) < -1e-6);
        expect(!apart && shared.length > 0).toBe(false);
      }));
    }
  });
});

describe('the rules of the constrained cubes', () => {
  it('stops the TomZ faces at their limits, both ways', () => {
    expect(() => after('tomz-constrained-cube-90', 'R2')).toThrow();
    expect(() => after('tomz-constrained-cube-90', "R'")).toThrow();
    expect(after('tomz-constrained-cube-90', "R R'").isSolved()).toBe(true);
    expect(() => after('tomz-constrained-cube-180', 'R3')).toThrow();
    expect(() => after('tomz-constrained-cube-270', "R'")).toThrow();
    expect(() => after('tomz-constrained-cube-270', 'R3 R')).toThrow();
    expect(() => after('tomz-constrained-cube-ultimate', 'F')).toThrow();
    expect(() => after('tomz-constrained-cube-ultimate', 'U2')).toThrow();
    after('tomz-constrained-cube-ultimate', 'R2 U');
    // Red, green and yellow, the faces across: a quarter, half a turn, and no stop at all.
    expect(() => after('tomz-constrained-cube-ultimate', 'D2')).toThrow();
    expect(() => after('tomz-constrained-cube-ultimate', 'L3')).toThrow();
    expect(after('tomz-constrained-cube-ultimate', "B B B B B' B").isSolved()).toBe(true);
  });

  it('lets latched faces turn one way only, and undoes a turn by going on round', () => {
    const m = modelOf('okamoto-latch-cube');
    const s = State.solved(m);
    const F = m.gripNamed('F');
    expect(s.canStep(F, 1)).toBe(true);
    expect(s.canStep(F, -1)).toBe(false);
    s.apply({ grip: F, steps: 1 });
    expect(s.inverse({ grip: F, steps: 1 })).toEqual({ grip: F, steps: 3 });
    expect(State.solved(m).canStep(m.gripNamed('U'), 1)).toBe(false);
    const two = modelOf('okamoto-latch-cube-2');
    expect(State.solved(two).canStep(two.gripNamed('L'), -1)).toBe(true);
    // U brings the upper arrow of the front face round to the left.
    const up = after('okamoto-latch-cube-2', 'U');
    expect([up.canStep(two.gripNamed('L'), 1), up.canStep(two.gripNamed('L'), -1)]).toEqual([true, false]);
  });

  it('locks a face that shows a no-entry sign, wherever the sign goes', () => {
    const m = modelOf('evgeniy-cross-road-cube');
    expect(freeNames(after('evgeniy-cross-road-cube', 'U'))).not.toContain('L');
    expect(State.solved(m).obstacle(m.gripNamed('F'), 1)).toContain('no-entry');
  });

  it('twists a whole button and lets half a one block', () => {
    const m = modelOf('tim-button-cube');
    const s = after('tim-button-cube', 'fur');
    expect(freeNames(s)).not.toBe(freeNames(State.solved(m)));
    expect(() => after('tim-button-cube', 'R fur')).toThrow();
  });
});

describe('fused cubes and odd stops', () => {
  it('turns the Evil Twin as in its photos: a step after U, then the left cube turns', () => {
    const s = after('calvins-evil-twin-4x4', "U'");
    const far = Math.max(...s.model.hulls.flatMap((h, i) => h.map((p) => Math.abs(move(s.motion(i), p)[0] - 2))));
    expect(far).toBeCloseTo(3, 5);
    expect([...s.free()].length).toBeGreaterThan(0);
  });

  it('carries a whole small cube of the Muscle Man along, and turns its layers about its own frame', () => {
    const s = after('muscle-man', "U aU U' aU'");
    expect(s.isSolved()).toBe(true);
    expect(after('muscle-man', 'aU').isSolved()).toBe(false);
  });

  it('jumbles the TriCube: a stop of an edge part-way frees other parts', () => {
    const m = modelOf('eitans-tricube');
    const s = after('eitans-tricube', 'UF2');
    const others = [...s.free()].filter((g) => g !== m.gripNamed('UF') && g !== m.gripNamed('DB'));
    expect(others.length).toBeGreaterThan(0);
    expect(m.radius).toBeLessThan(2);
  });

  it.each(['eitans-tricube', 'witeden-camouflage-2x2x3-2'] as const)('%s: "Next stop" clicked again and again leads round to where the part began', (id) => {
    const m = modelOf(id);
    for (const seed of [1, 2, 3, 4]) {
      const s = State.solved(m);
      for (const [n, t] of [null, ...scramble(m, mulberry32(seed))].entries()) {
        if (t) s.apply(t);
        if (n > 0 && n % 5) continue;
        for (const grip of s.free()) for (const way of m.spec.grips[grip].angles ? ([1, -1] as const) : []) {
          const round = s.clone();
          let clicks = 0;
          do round.apply({ grip, steps: round.nextStop(grip, way)! });
          while (++clicks < 30 && round.key() !== s.key());
          expect(clicks, `${m.spec.grips[grip].name} after ${n} turns`).toBeLessThan(30);
        }
      }
    }
  });

  it('stops an edge of the TriCube where cuts line up, wherever it stands', () => {
    const m = modelOf('eitans-tricube');
    const s = State.solved(m);
    const grip = m.gripNamed('UF');
    const at: number[] = [];
    for (let sum = 0; at.length < 6; ) {
      const steps = s.nextStop(grip, 1)!;
      at.push(Math.round((sum += degreesOf(m.spec.grips[grip], steps))));
      s.apply({ grip, steps });
    }
    expect(at).toEqual([71, 109, 180, 251, 289, 360]);
    expect(s.isSolved()).toBe(true);
  });

  it('keeps every ready pattern of the kit playable', () => {
    for (const key of Object.keys(KIT)) {
      const model = new Model(specOf('cubetwist-bandaged-kit', key));
      expect(State.solved(model).free().size, key).toBeGreaterThan(0);
      const turns = scramble(model, mulberry32(4));
      const s = State.solved(model);
      for (const t of turns) expect(s.apply(t)).toBe(true);
    }
  });
});

describe('joined puzzles', () => {
  /** The Overlapping Cube is one puzzle; it has no bodies of its own. */
  const bodiesOf = (m: Model) => (m.spec.bodies ?? []).length;

  it('joins as many puzzles as the names say', () => {
    for (const id of JOINED) {
      const n = id === 'tony-overlapping-cube' ? 0 : /triple|cube-octagon-cube|octagon-cube-octagon/.test(id) ? 3 : 2;
      expect(bodiesOf(modelOf(id)), id).toBe(n);
    }
  });

  it.each(JOINED)('%s: pieces of different puzzles never lie in one place, nor run into each other on the way', (id) => {
    const model = modelOf(id);
    const col = new Collider(model);
    const s = State.solved(model);
    expect(col.crowded(s)).toBeNull();
    for (const t of scramble(model, mulberry32(9)).slice(0, 40)) {
      expect(col.meet(s, t, s.members(t.grip)!), formatTurn(model, t)).toBeNull();
      expect(s.apply(t)).toBe(true);
    }
    expect(col.crowded(s)).toBeNull();
  });

  it('carries the partner along: the whole second cube swings when a face holds the shared column', () => {
    const m = modelOf('3x3-double-cube-1');
    const second = m.bodies[1].own.filter((i) => !m.bodies[0].own.includes(i));
    const carriers = m.spec.grips.flatMap((g, i) => (g.body === 0 && State.solved(m).members(i)?.some((k) => second.includes(k)) ? [i] : []));
    expect(carriers.length).toBeGreaterThan(0);
    for (const g of carriers) expect(second.every((k) => State.solved(m).members(g)!.includes(k))).toBe(true);
  });

  it('stops a layer that would cut the shared column, until a turn lays it flat', () => {
    const m = modelOf('3x3-double-cube-1');
    const s = State.solved(m);
    const stuck = m.spec.grips.flatMap((g, i) => (g.body === 0 && !s.canTurn(i) ? [i] : []));
    expect(stuck.length).toBe(3);
    const opens = [...s.free()].some((g) => {
      const t = s.clone();
      t.apply({ grip: g, steps: 1 });
      return stuck.some((k) => t.canTurn(k));
    });
    expect(opens).toBe(true);
  });

  it('keeps six faces between the fused cubes, none of which moves the other cube', () => {
    const m = modelOf('3x3-double-cube-3');
    const s = State.solved(m);
    expect(s.free().size).toBe(6);
    for (const g of s.free()) {
      const own = m.bodies[m.spec.grips[g].body!].own;
      expect(s.members(g)!.every((i) => own.includes(i))).toBe(true);
    }
  });

  it('says why a turn that hits the partner is refused', () => {
    const m = modelOf('double-pyraminx-v2');
    expect(State.solved(m).obstacle(m.gripNamed('bB'), 1)).toMatch(/would run into the first pyraminx/);
  });

  it('turns the layers across the mirror cubes at once, the sides not before', () => {
    for (const id of ['siamese-mirror-cube-1', 'siamese-mirror-cube-2'] as const) expect(freeNames(State.solved(modelOf(id)))).toBe('aU aD aE bU bD bE');
  });

  it('gives the Overlapping Cube 8 corners, 24 edges and 54 centres, and no middle edges', () => {
    const m = modelOf('tony-overlapping-cube');
    const count = (k: string) => m.pieces.filter((p) => !p.hidden && p.kind === k).length;
    expect([count('corner'), count('edge'), count('centre')]).toEqual([8, 24, 54]);
    expect(State.solved(m).free().size).toBe(m.spec.grips.length);
    // No turns of two layers at once.
    expect(m.spec.grips.some((g) => g.name.endsWith('w'))).toBe(false);
  });

  it('never leaves an end piece of the X-Cube Master over a gap', () => {
    const m = modelOf('x-cube-master');
    const home = m.pieces.map((p) => middleOf(p.cells[0]));
    const turned = after('x-cube-master', 'U');
    expect(turned.obstacle(m.gripNamed('Ro'), 1)).toMatch(/has a gap/);
    expect(turned.canStep(m.gripNamed('Ra'), 1)).toBe(true);
    for (let seed = 1; seed <= 4; seed++) {
      const s = State.solved(m);
      for (const t of scramble(m, mulberry32(seed))) {
        s.apply(t);
        const at = new Set(home.map((p, i) => move(s.motion(i), p).map((x) => Math.round(x) + 0).join()));
        for (const place of at) {
          const below = place.split(',').map(Number).map((x) => (Math.abs(x) === 3 ? (x * 2) / 3 : x) + 0);
          expect(at.has(below.join())).toBe(true);
        }
      }
    }
  });

  it('stays exact over a thousand turns, though the puzzle wanders off', () => {
    const m = new Model(specOf('double-pyraminx-v2'));
    const rng = mulberry32(5);
    const s = State.solved(m);
    const done: Turn[] = [];
    for (let i = 0; i < 1000; i++) {
      const f = [...s.free()];
      expect(f.length).toBeGreaterThan(0);
      const grip = f[Math.floor(rng() * f.length)];
      const st = s.stops(grip);
      const t = { grip, steps: st[Math.floor(rng() * st.length)] };
      s.apply(t);
      done.push(t);
    }
    for (const t of done.reverse()) if (!s.apply(s.inverse(t))) throw new Error('no way back');
    expect(s.isSolved()).toBe(true);
  });
});
