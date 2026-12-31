import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  AXIS_COUNT,
  AXIS_NAMES,
  type AxisName,
  CORNER_MIDWAY,
  CORNER_STEP,
} from '../../src/flowercopter/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/flowercopter/notation';
import { axisAt, hitPiece } from '../../src/flowercopter/pick';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/flowercopter/pieces';
import { FlowerCopterAnimator } from '../../src/flowercopter/render/animator';
import type { PieceVisual } from '../../src/flowercopter/render/meshes';
import {
  CUBE_ALGORITHMS,
  JUMBLE_ALGORITHMS,
  MIN_FREE_AXES,
  hydrateScramble,
  invertTurns,
  playSequence,
  scramble,
  scramblePortable,
  seededRng,
} from '../../src/flowercopter/scramble';
import { FlowerCopterModel, FlowerCopterState, type Turn, invertTurn } from '../../src/flowercopter/state';
import { MoveHistory } from '../../src/puzzle/history';

describe('LanLan Flower Copter engine', () => {
  it('partitions into 92 stickered pieces (5 canonical shapes) and 120 stickers (20 per face)', () => {
    expect(PIECE_COUNT).toBe(92);
    const byShape = new Map<string, number>();
    let stickers = 0;
    let stickeredPieces = 0;
    for (const p of PIECES) {
      const name = SHAPES[p.shape].name;
      byShape.set(name, (byShape.get(name) ?? 0) + 1);
      stickers += p.colors.length;
      if (p.colors.length > 0) stickeredPieces++;
    }
    expect(stickeredPieces).toBe(92);
    expect(stickers).toBe(120);
    expect(byShape.get('corner')).toBe(8);
    expect(byShape.get('edge')).toBe(12);
    expect(byShape.get('tornado')).toBe(24);
    expect(byShape.get('petal-R')).toBe(24);
    expect(byShape.get('petal-L')).toBe(24);
  });

  it('starts solved with 20 free axes and enforces exact 60°/120° corners and 180°/jumble edges', () => {
    const model = new FlowerCopterModel();
    const st = FlowerCopterState.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.freeAxes().size).toBe(AXIS_COUNT);

    // Corner UFR (index 12) has 60°, 120°, 180°, 240°, 300° stops (cube-aligning at 120°/240°)
    const ufrIdx = AXIS_NAMES.indexOf('UFR');
    const cStops = st.stops(ufrIdx, -1);
    expect(cStops.map((s) => Math.round((s.angle * 180) / Math.PI))).toEqual([60, 120, 180, 240, 300]);
    expect(cStops.filter((s) => s.isFull).map((s) => Math.round((s.angle * 180) / Math.PI))).toEqual([120, 240]);

    const c60 = cStops.find((s) => !s.isFull)!;
    const c120 = cStops.find((s) => s.isFull)!;
    expect(Math.abs(c60.angle - CORNER_MIDWAY)).toBeLessThan(1e-9);
    expect(Math.abs(c120.angle - CORNER_STEP)).toBeLessThan(1e-9);

    for (let k = 0; k < 3; k++) {
      st.apply(c120.turn);
      expect(st.isCubeShape()).toBe(true);
    }
    expect(st.isSolved()).toBe(true);

    // Edge UF (index 0) has ~70.53°, ~109.47°, 180°, ~250.53°, ~289.47° stops, and 180°^2 = id
    const eStops = st.stops(0, -1);
    const degs = eStops.map((s) => Math.round(s.angle * (180 / Math.PI) * 100) / 100);
    expect(degs).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
    const half = eStops.find((s) => s.isFull)!;
    expect(Math.abs(half.angle - Math.PI)).toBeLessThan(1e-9);
    st.apply(half.turn);
    expect(st.isSolved()).toBe(false);
    st.apply(half.turn);
    expect(st.isSolved()).toBe(true);
  });

  it('unlocks edge jumble pairs after UF+/UF- and all 6 equatorial edges after vertex-midway UFR+/UFR-', () => {
    const model = new FlowerCopterModel();
    const checkUnlock = (moveStr: string, unlocked: AxisName[], blocked: AxisName[]) => {
      const st = FlowerCopterState.solved(model);
      const [mv] = parseSequence(moveStr);
      const t = resolveMove(st, mv)!;
      expect(t).not.toBeNull();
      st.apply(t);

      expect(st.isCubeShape()).toBe(false);
      expect(st.outOfShapeCount()).toBeGreaterThan(0);

      const free = new Set([...st.freeAxes()].map((a) => AXIS_NAMES[a]));
      for (const a of unlocked) expect(free.has(a), `${moveStr} should unlock ${a}`).toBe(true);
      for (const a of blocked) expect(free.has(a), `${moveStr} should bandage ${a}`).toBe(false);
    };

    checkUnlock('UF+', ['UL', 'FR', 'UBR', 'DFL'], ['UR', 'FL', 'UFR', 'UFL']);
    checkUnlock('UF-', ['UR', 'FL', 'UBL', 'DFR'], ['UL', 'FR', 'UFR', 'UFL']);
    checkUnlock('UFR+', ['UB', 'UL', 'DF', 'FL', 'DR', 'BR'], ['UF', 'UR', 'FR', 'UFL', 'UBR', 'DFR']);
    checkUnlock('UFR-', ['UB', 'UL', 'DF', 'FL', 'DR', 'BR'], ['UF', 'UR', 'FR', 'UFL', 'UBR', 'DFR']);
  });

  it('executes all verified cube-preserving and jumbling algorithms cleanly', () => {
    const model = new FlowerCopterModel();

    for (const alg of CUBE_ALGORITHMS) {
      const st = FlowerCopterState.solved(model);
      const turns = playSequence(model, alg);
      expect(turns.length).toBeGreaterThan(0);
      for (const t of turns) expect(st.apply(t)).toBe(true);
      expect(st.isCubeShape(), alg).toBe(true);
      expect(st.isSolved(), alg).toBe(false);
    }

    // Pure 8-petal + 5-tornado cycle moves 0 corners and 0 edges
    const stPetals = FlowerCopterState.solved(model);
    for (const t of playSequence(model, "(UFR UF UFR' UF) X 6")) stPetals.apply(t);
    const movedPetalShapes = new Set(
      PIECES.filter((_, i) => !stPetals.deltaMatrix(i).every((v, k) => Math.abs(v - (k % 4 === 0 ? 1 : 0)) < 1e-6))
        .map((p) => SHAPES[p.shape].name),
    );
    expect(movedPetalShapes.has('corner')).toBe(false);
    expect(movedPetalShapes.has('edge')).toBe(false);
    expect(movedPetalShapes.has('tornado')).toBe(true);

    // Pure 3-corner twist only moves corners
    const stCorners = FlowerCopterState.solved(model);
    for (const t of playSequence(model, '(UF UR UB UL) X 6')) stCorners.apply(t);
    const movedCornerShapes = new Set(
      PIECES.filter((_, i) => !stCorners.deltaMatrix(i).every((v, k) => Math.abs(v - (k % 4 === 0 ? 1 : 0)) < 1e-6))
        .map((p) => SHAPES[p.shape].name),
    );
    expect([...movedCornerShapes]).toEqual(['corner']);

    // Vertex-midway petal thorn cycle UFR- DF UFR+ DF has order 3 and only affects petals
    const stThorn = FlowerCopterState.solved(model);
    for (const t of playSequence(model, 'UFR- DF UFR+ DF')) expect(stThorn.apply(t)).toBe(true);
    expect(stThorn.isCubeShape()).toBe(false);
    for (const t of playSequence(model, '(UFR- DF UFR+ DF) X 2')) expect(stThorn.apply(t)).toBe(true);
    expect(stThorn.isSolved()).toBe(true);

    // Jumbling algorithms break cube shape genuinely
    for (const alg of JUMBLE_ALGORITHMS) {
      const st = FlowerCopterState.solved(model);
      for (const t of playSequence(model, alg)) expect(st.apply(t)).toBe(true);
      expect(st.isCubeShape(), alg).toBe(false);
      expect(st.outOfShapeCount(), alg).toBeGreaterThan(0);
    }
  }, 60_000);

  it('round-trips notation (including UFR+/UFR-)', () => {
    const moves = parseSequence("UL- FR- UF FR+ UL+ UFR- DF UFR+ (UFR' UF UFR2) X 2");
    expect(moves.map(formatMove).join(' ')).toBe(
      "UL- FR- UF FR+ UL+ UFR- DF UFR+ UFR' UF UFR2 UFR' UF UFR2",
    );
  });

  it.each([1, 42, 1337])('generates invertible, shape-shifting scrambles (seed %i)', (seed) => {
    const model = new FlowerCopterModel();
    const refSolved = FlowerCopterState.solved(model);
    {
      const scram = scramble(model, seededRng(seed));
      expect(scram.turns.length).toBeGreaterThanOrEqual(24);
      const st = FlowerCopterState.solved(model);
      for (const t of scram.turns) {
        expect(st.apply(t)).toBe(true);
        const named = nameTurn(refSolved, t);
        expect(formatMove(named).length).toBeGreaterThan(0);
      }
      expect(st.isSolved()).toBe(false);
      expect(st.isCubeShape()).toBe(false);
      expect(st.freeAxes().size).toBeGreaterThanOrEqual(MIN_FREE_AXES);

      // Replay via .text and verify exact state match + portable serialization parity
      const replayed = FlowerCopterState.solved(model);
      for (const t of playSequence(model, scram.text)) expect(replayed.apply(t)).toBe(true);
      for (let i = 0; i < PIECE_COUNT; i++) {
        const a = st.matrix(i);
        const b = replayed.matrix(i);
        for (let k = 0; k < 9; k++) expect(Math.abs(a[k] - b[k])).toBeLessThan(1e-7);
      }

      const portable = scramblePortable(seed);
      const hydrated = hydrateScramble(model, portable);
      expect(hydrated.text).toBe(scram.text);

      for (const inv of invertTurns(model, scram.turns)) {
        expect(st.apply(inv)).toBe(true);
      }
      expect(st.isSolved()).toBe(true);
    }
  }, 120_000);

  it('picks stickered pieces and resolves nearest axis cleanly', () => {
    const model = new FlowerCopterModel();
    const st = FlowerCopterState.solved(model);
    const hit = hitPiece(st, [0.45, 0.45, 3], [0, 0, -1]);
    expect(hit).not.toBeNull();
    const ax = axisAt(st, hit!);
    expect(ax).not.toBeNull();
    expect(st.canTurn(ax!)).toBe(true);
  });

  it('animates scrambled sequences smoothly and supports undo/redo history', () => {
    const model = new FlowerCopterModel();
    const scram = scramble(model, seededRng(7), 6, 2, 2);
    const bodyMat = new THREE.MeshPhysicalMaterial();
    const visuals: PieceVisual[] = PIECES.map((_, id) => {
      const group = new THREE.Group();
      return { id, group, bodyMaterial: bodyMat, stickerMaterials: [] };
    });
    const animator = new FlowerCopterAnimator(visuals, FlowerCopterState.solved(model));
    let appliedCount = 0;
    animator.onApplied = () => {
      appliedCount++;
    };

    const st = FlowerCopterState.solved(model);
    const history = new MoveHistory<{ turn: Turn; name: string }>((m) => ({
      turn: invertTurn(model, m.turn),
      name: formatMove(nameTurn(st, invertTurn(model, m.turn))),
    }));

    for (const t of scram.turns) {
      history.push({ turn: t, name: t.name });
      st.apply(t, false);
      animator.enqueue(t, 240);
    }

    expect(animator.busy).toBe(true);
    let now = 0;
    animator.update(now);
    const midQuats = visuals.map((v) => v.group.quaternion.clone());
    now += 40;
    animator.update(now);
    const movedDuringFrame = visuals.some((v, i) => 1 - Math.abs(v.group.quaternion.dot(midQuats[i])) > 1e-5);
    expect(movedDuringFrame).toBe(true);

    while (animator.busy) {
      now += 80;
      animator.update(now);
    }
    expect(appliedCount).toBe(scram.turns.length);
    expect(animator.visualState.isCubeShape()).toBe(false);
    expect(animator.visualState.isSolved()).toBe(false);

    while (history.canUndo) {
      const inv = history.undo()!;
      expect(st.apply(inv.turn)).toBe(true);
    }
    expect(st.isSolved()).toBe(true);
  });
});
