import { describe, expect, it } from 'vitest';
import { type Move, formatMove, parseSequence } from '../../src/assorted/notation';
import { turnLayout } from '../../src/assorted/ui/turns';
import { MODEL, moveOf, scrambleText, turnOf } from '../../src/masterball/app';
import { COLORS, GEOMETRY, VIEWS } from '../../src/masterball/config';
import { pieceShape } from '../../src/masterball/geometry';
import { TurnAnimator } from '../../src/masterball/render/animator';
import { buildVisuals } from '../../src/masterball/render/meshes';
import { SCRAMBLE_TURNS, scramble } from '../../src/masterball/scramble';
import { GRIPS, PIECES, State, angleOf, carry, cycle, gripAt, gripNamed, holds, invertTurn, layerOf, onEquator, segmentOf, slotOf } from '../../src/masterball/state';
import { type Vec3, axisAngleMat3, dot, length, mat3Vec, sub } from '../../src/puzzle/vec';
import { mulberry32 } from '../../src/shapemods/scramble';

const play = (text: string, state = State.solved()): State => {
  for (const m of parseSequence(MODEL, text)) state.apply(turnOf(m));
  return state;
};
const at = (lat: number, az: number): Vec3 => {
  const [a, b] = [(lat * Math.PI) / 180, (az * Math.PI) / 180];
  return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
};
/** The middle of a slot, on the ball. */
const middle = (slot: number): Vec3 => at([65, 20, -20, -65][layerOf(slot)], 45 * segmentOf(slot) + 22.5);

describe('the turns', () => {
  it('has 32 pieces, four layers and eight halves', () => {
    expect(PIECES).toBe(32);
    expect(GRIPS.map((g) => g.name).join('')).toBe('NnsSABCDEFGH');
    GRIPS.forEach((g, i) => expect(State.solved().members(i), g.name).toHaveLength(g.degrees === 45 ? 8 : 16));
  });

  it('carries every piece where the rotation takes it, turned as the rotation turns it', () => {
    GRIPS.forEach((g, grip) => {
      for (const steps of [1, -1, 2, 3]) {
        const turn = { grip, steps };
        const m = axisAngleMat3(g.axis, angleOf(turn));
        // From a mixed ball, so that pieces lie both ways up.
        const state = play('A N B2 n3 C S2 F s');
        const before = Array.from({ length: PIECES }, (_, i) => state.pose(i));
        const moved = new Set(state.members(grip));
        state.apply(turn);
        for (let i = 0; i < PIECES; i++) {
          for (const p of [middle(i), at(3, 100)]) {
            const was = mat3Vec(before[i], p);
            expect(length(sub(mat3Vec(state.pose(i), p), moved.has(i) ? mat3Vec(m, was) : was))).toBeLessThan(1e-9);
          }
          expect(length(sub(mat3Vec(state.pose(i), middle(i)), middle(state.slot(i))))).toBeLessThan(1e-9);
        }
      }
    });
  });

  it('never cuts through a piece: each lies in a part as a whole, at every one of the eight seams and in every state', () => {
    const state = State.solved();
    for (const t of scramble(mulberry32(3), 200)) {
      state.apply(t);
      GRIPS.forEach((g, grip) => {
        if (g.from === undefined) return;
        for (let i = 0; i < PIECES; i++) {
          const corners = [[90, 0], [GEOMETRY.capLatitude, 0], [GEOMETRY.capLatitude, 45], [0, 0], [0, 45]] as const;
          const own = corners.slice(layerOf(i) % 3 ? 1 : 0, layerOf(i) % 3 ? 5 : 3).map(([lat, az]) => at(layerOf(i) < 2 ? lat : -lat, az + 45 * segmentOf(i)));
          const sides = own.map((p) => dot(mat3Vec(state.pose(i), p), g.axis));
          expect(holds(grip, state.slot(i)) ? sides.every((d) => d > -1e-9) : sides.every((d) => d < 1e-9)).toBe(true);
        }
      });
    }
  });

  it('comes back after 8 turns of a layer or 2 flips', () => {
    GRIPS.forEach((_, grip) => {
      const state = State.solved();
      for (let k = 1; k <= cycle(grip); k++) {
        state.apply({ grip, steps: 1 });
        expect(state.key() === State.solved().key()).toBe(k === cycle(grip));
      }
    });
  });
});

describe('what Jaap says about the real ball', () => {
  /** The segments that stand at positions 1 to 8 when only flips were made. */
  const segments = (text: string): number[] => play(text).colors().slice(0, 8).map((c) => c + 1);

  // "Find the segment that belongs in position 1 and note its position. Do the appropriate sequence below."
  it.each([
    [1, { 2: 'ABA', 3: 'BA', 4: 'A', 5: 'CA', 6: 'DCA', 7: 'DA' }],
    [2, { 3: 'BCB', 4: 'CB', 5: 'B', 6: 'DB', 7: 'DCB' }],
    [3, { 4: 'CDC', 5: 'DC', 6: 'C', 7: 'DCDC' }],
  ] as const)('his sequences bring the right segment to position %i', (to, table) => {
    for (const [from, seq] of Object.entries(table)) {
      const now = segments([...seq].join(' '));
      expect(now[to - 1], seq).toBe(Number(from));
      // What stood right before stays: the eighth and those before `to`.
      for (const p of [8, 1, 2].filter((p) => p === 8 || p < to)) expect(now[p - 1], seq).toBe(p);
    }
  });

  it('his last table puts segments 4 to 7 in order', () => {
    const table = { '4,6': 'CBCBDCDB', '4,7': 'BDCDBCBC', '5,4': 'BCDBDCB', '5,6': 'BABACBCA', '5,7': 'BCDCDCBC', '6,4': 'ACBCABAB', '6,5': 'BCBCBDBC', '6,7': 'BCBDBCBD', '7,4': 'CBCDCDCB', '7,5': 'CBDBCBCB', '7,6': 'D' };
    let right = 0;
    for (const [where, seq] of Object.entries(table)) {
      const [four, five] = where.split(',').map(Number);
      const now = segments([...seq].join(' '));
      if (now[3] === four && now[4] === five && [1, 2, 3].every((p) => now[p - 1] === p) && now[7] === 8) right++;
    }
    expect(right).toBe(11);
  });

  it('his sequence to pair two pieces works on a band and leaves the caps alone', () => {
    // The layer to the right, the right half over, the layer back.
    const state = play("n' A n");
    const now = state.colors();
    const pairs = Array.from({ length: 8 }, (_, s) => now[slotOf(1, s)] === now[slotOf(2, s)]);
    expect(pairs.filter(Boolean)).toHaveLength(6);
    expect(Array.from({ length: 8 }, (_, s) => now[slotOf(0, s)] === now[slotOf(3, s)]).every(Boolean)).toBe(true);
  });
});

describe('solved', () => {
  it('is any way of holding the ball, and nothing else', () => {
    expect(State.solved().isSolved()).toBe(true);
    // Both halves over, or all layers round: the ball as a whole has turned.
    for (const text of ['A E', 'C G', "N n s' S'", "(N n s' S') x 3 B F"]) expect(play(text).isSolved(), text).toBe(true);
    for (const text of ['A', 'N', 'N S', 'A B', 'A B A', "N n s S"]) expect(play(text).isSolved(), text).toBe(false);
  });

});

describe('notation and scramble', () => {
  it('reads what it writes', () => {
    const text = "N n' s2 S4 A H n3 s3'";
    expect(parseSequence(MODEL, text).map((m) => formatMove(MODEL, m)).join(' ')).toBe(text);
    const all: Move[] = GRIPS.flatMap((_, grip) => (cycle(grip) === 2 ? [1] : [1, 2, 3, 4, -1, -2, -3]).map((steps) => moveOf({ grip, steps })));
    for (const m of all) {
      const [back] = parseSequence(MODEL, formatMove(MODEL, m));
      const [a, b] = [State.solved(), State.solved()];
      a.apply(turnOf(m));
      b.apply(turnOf(back));
      expect(a.key()).toBe(b.key());
    }
    expect(parseSequence(MODEL, MODEL.spec.example)).toHaveLength(6);
    expect(() => parseSequence(MODEL, 'N x')).toThrow();
  });

  it('is the same for a seed, replays from its text and undoes to solved', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const text = scrambleText(mulberry32(seed));
      expect(text).toHaveLength(SCRAMBLE_TURNS);
      expect(scrambleText(mulberry32(seed))).toEqual(text);
      const state = play(text.join(' '));
      expect(state.isSolved()).toBe(false);
      for (const m of parseSequence(MODEL, text.join(' ')).reverse()) state.apply(invertTurn(turnOf(m)));
      expect(state.key()).toBe(State.solved().key());
    }
  });

  it('wastes no turn', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const turns = scramble(mulberry32(seed));
      turns.forEach((t, i) => {
        if (!i) return;
        const [a, b] = [GRIPS[turns[i - 1].grip], GRIPS[t.grip]];
        expect(a).not.toBe(b);
        if (a.from !== undefined && b.from !== undefined) expect((a.from - b.from) % 4).not.toBe(0);
      });
    }
  });

  it('mixes: pieces are anywhere, and neighbours have parted as often as chance has it', () => {
    let [apart, crossed, cases] = [0, 0, 0];
    const visits = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const state = State.solved();
      for (const t of scramble(mulberry32(seed))) state.apply(t);
      const now = state.colors();
      for (const l of [0, 1]) {
        for (let s = 0; s < 8; s++) {
          cases++;
          if (now[slotOf(l, s)] !== now[slotOf(3 - l, s)]) apart++;
          if (now[slotOf(0, s)] !== now[slotOf(1, s)]) crossed++;
        }
      }
      for (let i = 0; i < PIECES; i++) visits.add(`${i} ${state.slot(i)}`);
    }
    // By chance the partner of a piece is one of the 15 others in its pair of layers; caps and bands agree in 1 of 8.
    expect(apart / cases).toBeCloseTo(14 / 15, 1);
    expect(crossed / cases).toBeCloseTo(7 / 8, 1);
    expect(visits.size).toBe(PIECES * 16);
  });
});

describe('the ball', () => {
  it('has pieces that are closed and stay clear of their neighbours', () => {
    for (const cap of [true, false]) {
      const { positions, normals, indices, shade } = pieceShape(cap);
      expect(shade.length).toBe(positions.length / 3);
      const key = (i: number) => [0, 1, 2].map((k) => Math.round(positions[3 * i + k] * 1e6)).join();
      const edges = new Map<string, number>();
      let volume = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const c = [0, 1, 2].map((k) => indices[t + k]);
        const [p, q, r] = c.map((i): Vec3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]]);
        const [u, v] = [sub(q, p), sub(r, p)];
        const n: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        volume += dot(p, n) / 6;
        // The normals for the light point out of the piece as well.
        if (length(n) > 1e-9) for (const i of c) expect(dot(n, [normals[3 * i], normals[3 * i + 1], normals[3 * i + 2]])).toBeGreaterThan(0);
        for (let k = 0; k < 3; k++) {
          const [a, b] = [key(c[k]), key(c[(k + 1) % 3])];
          if (a !== b) edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
        }
      }
      for (const [e, n] of edges) expect(edges.get(e.split('|').reverse().join('|')), e).toBe(n);
      // The share of the shell between the cuts, less the gaps and rounded edges.
      const top = Math.sin((GEOMETRY.capLatitude * Math.PI) / 180);
      const whole = ((cap ? 1 - top : top) * (Math.PI / 4) * (1 - GEOMETRY.inner ** 3)) / 3;
      expect(volume).toBeGreaterThan(0.93 * whole);
      expect(volume).toBeLessThan(whole);
      for (let i = 0; i < positions.length; i += 3) {
        const p: Vec3 = [positions[i], positions[i + 1], positions[i + 2]];
        expect(length(p)).toBeLessThan(1 + 1e-6);
        expect(p[0]).toBeGreaterThan(GEOMETRY.gap - 1e-6);
        expect(dot(p, [-Math.SQRT1_2, 0, Math.SQRT1_2])).toBeGreaterThan(-1);
      }
    }
  });

  it('draws one mesh per piece in the colour of its segment, right through', () => {
    const { pieces } = buildVisuals();
    expect(pieces).toHaveLength(PIECES);
    expect(new Set(COLORS.map((c) => c.hex)).size).toBe(8);
    pieces.forEach((mesh, i) => {
      const { position, color } = mesh.geometry.attributes;
      const box = mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!);
      const c = box.getCenter(box.min.clone());
      expect(dot([c.x, c.y, c.z], middle(i))).toBeGreaterThan(0.75);
      const [r, g, b] = [color.getX(0), color.getY(0), color.getZ(0)];
      const sum = r + g + b;
      for (let v = 0; v < position.count; v += 37) {
        const k = color.getX(v) + color.getY(v) + color.getZ(v);
        expect(k).toBeGreaterThan(0.2 * sum);
        expect(color.getX(v) / k).toBeCloseTo(r / sum, 4);
        expect(color.getY(v) / k).toBeCloseTo(g / sum, 4);
      }
    });
  });

  it('plays turns to the very poses of the state, there and back', () => {
    const { pieces } = buildVisuals();
    const animator = new TurnAnimator(pieces, State.solved());
    const turns = scramble(mulberry32(9));
    let done = 0;
    animator.onApplied = () => void done++;
    for (const t of [...turns, ...[...turns].reverse().map(invertTurn)]) animator.enqueue(t, 100);
    for (let now = 0; animator.busy && now < 60000; now += 16) animator.update(now);
    expect(done).toBe(2 * turns.length);
    expect(animator.visualState.key()).toBe(State.solved().key());
    for (const m of pieces) expect(Math.abs(m.quaternion.w)).toBeCloseTo(1, 9);
  });
});

describe('the page', () => {
  it('turns what a click points at', () => {
    const name = (p: Vec3) => GRIPS[gripAt(p, GEOMETRY.capLatitude)].name;
    expect([70, 20, -20, -70].map((lat) => name(at(lat, 22.5)))).toEqual(['N', 'n', 's', 'S']);
    // To the right of the front seam: the right half. To its left: the left half.
    expect(name(at(10, 3))).toBe('A');
    expect(name(at(10, -3))).toBe('E');
    for (let az = 1; az < 360; az += 2) {
      const grip = gripAt(at(20, az), GEOMETRY.capLatitude);
      expect(holds(grip, slotOf(1, Math.floor(az / 45))), String(az)).toBe(true);
    }
  });

  it('lays the buttons out in three groups without a switch', () => {
    const { groups, switched } = turnLayout(MODEL);
    expect(switched).toBe(false);
    expect(groups.map((g) => [g.name, g.grips.length, g.degrees, g.half])).toEqual([['Layers', 4, 45, false], ['Half the ball', 4, 180, true], ['The other half', 4, 180, true]]);
    expect(Object.keys(VIEWS)).toEqual(['corner', 'face', 'edge']);
    expect(gripNamed('A')).toBe(4);
    expect(dot(GRIPS[4].axis, onEquator(Math.PI / 2))).toBeCloseTo(1, 12);
    expect(carry({ grip: gripNamed('A'), steps: 1 }, slotOf(0, 0))).toBe(slotOf(3, 3));
  });
});
