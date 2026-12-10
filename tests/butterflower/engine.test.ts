import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AXIS_COUNT, AXIS_NAMES, type AxisName, CORNER_STEP } from '../../src/butterflower/geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from '../../src/butterflower/notation';
import { axisAt, hitPiece } from '../../src/butterflower/pick';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/butterflower/pieces';
import { ButterflowerAnimator } from '../../src/butterflower/render/animator';
import type { PieceVisual } from '../../src/butterflower/render/meshes';
import {
  CUBE_ALGORITHMS,
  JUMBLE_ALGORITHMS,
  MIN_FREE_AXES,
  invertTurns,
  playSequence,
  scramble,
  seededRng,
} from '../../src/butterflower/scramble';
import { ButterflowerModel, ButterflowerState, type Turn, invertTurn } from '../../src/butterflower/state';
import { MoveHistory } from '../../src/puzzle/history';

describe('LanLan Butterflower Cube engine', () => {
  it('partitions into 100 moving pieces (84 stickered) and 120 stickers (20 per face)', () => {
    expect(PIECE_COUNT).toBe(100);
    const byShape = new Map<string, number>();
    let stickers = 0;
    let stickeredPieces = 0;
    for (const p of PIECES) {
      const name = SHAPES[p.shape].name;
      byShape.set(name, (byShape.get(name) ?? 0) + 1);
      stickers += p.colors.length;
      if (p.colors.length > 0) stickeredPieces++;
    }
    expect(stickeredPieces).toBe(84);
    expect(stickers).toBe(120);
    expect(byShape.get('inner-edge')).toBe(12);
    expect(byShape.get('half-edge')).toBe(24);
    expect(byShape.get('petal')).toBe(24);
    expect(byShape.get('inner-diamond')).toBe(24);
    expect(byShape.get('internal-4')).toBe(8);
    expect(byShape.get('corner-hub')).toBe(8);
  });

  it('starts solved with 20 free axes and enforces exact 120° corners and 180°/jumble edges', () => {
    const model = new ButterflowerModel();
    const st = ButterflowerState.solved(model);
    expect(st.isSolved()).toBe(true);
    expect(st.isCubeShape()).toBe(true);
    expect(st.freeAxes().size).toBe(AXIS_COUNT);

    // Corner UFR (index 12) has 120° and 240° stops, order 3
    const ufrIdx = AXIS_NAMES.indexOf('UFR');
    const cStops = st.stops(ufrIdx, -1);
    expect(cStops.map((s) => Math.round((s.angle * 180) / Math.PI))).toEqual([120, 240]);
    for (let k = 0; k < 3; k++) {
      st.apply(cStops[0].turn);
      expect(st.isCubeShape()).toBe(true);
    }
    expect(st.isSolved()).toBe(true);

    // Edge UF (index 0) has ~70.53°, ~109.47°, 180°, ~250.53°, ~289.47° stops, and 180°^2 = id
    const eStops = st.stops(0, -1);
    const degs = eStops.map((s) => Math.round(s.angle * (180 / Math.PI) * 100) / 100);
    expect(degs).toEqual([70.53, 109.47, 180, 250.53, 289.47]);
    const half = eStops.find((s) => s.isFull)!;
    expect(Math.abs(half.angle - Math.PI)).toBeLessThan(1e-9);
    expect(Math.abs(cStops[0].angle - CORNER_STEP)).toBeLessThan(1e-9);
    st.apply(half.turn);
    expect(st.isSolved()).toBe(false);
    st.apply(half.turn);
    expect(st.isSolved()).toBe(true);
  });

  it('unlocks UL & FR after UF+ (and UR & FL after UF-) while bandaging UFR & UFL', () => {
    const model = new ButterflowerModel();
    const checkUnlock = (moveStr: string, unlocked: AxisName[], blocked: AxisName[]) => {
      const st = ButterflowerState.solved(model);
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

    checkUnlock('UF+', ['UL', 'FR'], ['UR', 'FL', 'UFR', 'UFL']);
    checkUnlock('UF-', ['UR', 'FL'], ['UL', 'FR', 'UFR', 'UFL']);
  });

  it('executes all verified cube-preserving and jumbling algorithms cleanly', () => {
    const model = new ButterflowerModel();

    for (const alg of CUBE_ALGORITHMS) {
      const st = ButterflowerState.solved(model);
      const turns = playSequence(model, alg);
      expect(turns.length).toBeGreaterThan(0);
      for (const t of turns) expect(st.apply(t)).toBe(true);
      expect(st.isCubeShape(), alg).toBe(true);
      expect(st.isSolved(), alg).toBe(false);
    }

    // Pure petal 5-cycle only moves petal pieces
    const stPetal = ButterflowerState.solved(model);
    for (const t of playSequence(model, "(UFR UF UFR' UF) X 3")) stPetal.apply(t);
    const movedPetalShapes = new Set(
      PIECES.filter((_, i) => !stPetal.deltaMatrix(i).every((v, k) => Math.abs(v - (k % 4 === 0 ? 1 : 0)) < 1e-6))
        .map((p) => SHAPES[p.shape].name),
    );
    expect([...movedPetalShapes]).toEqual(['petal']);

    // Pure half-edge 3-cycle moves half-edges (plus hidden internal-4)
    const stHalf = ButterflowerState.solved(model);
    for (const t of playSequence(model, "(UFR UF UFR' UF) X 5")) stHalf.apply(t);
    const movedHalfShapes = new Set(
      PIECES.filter((_, i) => !stHalf.deltaMatrix(i).every((v, k) => Math.abs(v - (k % 4 === 0 ? 1 : 0)) < 1e-6))
        .filter((p) => p.colors.length > 0)
        .map((p) => SHAPES[p.shape].name),
    );
    expect([...movedHalfShapes]).toEqual(['half-edge']);

    // Jumbling algorithms break cube shape genuinely
    for (const alg of JUMBLE_ALGORITHMS) {
      const st = ButterflowerState.solved(model);
      for (const t of playSequence(model, alg)) expect(st.apply(t)).toBe(true);
      expect(st.isCubeShape(), alg).toBe(false);
      expect(st.outOfShapeCount(), alg).toBeGreaterThan(0);
    }
  });

  it('round-trips notation and generates invertible, shape-shifting scrambles', () => {
    const model = new ButterflowerModel();
    const moves = parseSequence("UL- FR- UF FR+ UL+ (UFR' UF UFR2) X 2");
    expect(moves.map(formatMove).join(' ')).toBe("UL- FR- UF FR+ UL+ UFR' UF UFR2 UFR' UF UFR2");

    const refSolved = ButterflowerState.solved(model);
    for (const seed of [1, 42, 1337]) {
      const scram = scramble(model, seededRng(seed));
      expect(scram.turns.length).toBeGreaterThanOrEqual(28);
      const st = ButterflowerState.solved(model);
      for (const t of scram.turns) {
        expect(st.apply(t)).toBe(true);
        const named = nameTurn(refSolved, t);
        expect(formatMove(named).length).toBeGreaterThan(0);
      }
      expect(st.isSolved()).toBe(false);
      expect(st.isCubeShape()).toBe(false);
      expect(st.freeAxes().size).toBeGreaterThanOrEqual(MIN_FREE_AXES);

      for (const inv of invertTurns(model, scram.turns)) {
        expect(st.apply(inv)).toBe(true);
      }
      expect(st.isSolved()).toBe(true);
    }
  }, 15_000);

  it('picks stickered pieces and resolves nearest axis cleanly', () => {
    const model = new ButterflowerModel();
    const st = ButterflowerState.solved(model);
    const hit = hitPiece(st, [0.45, 0.45, 3], [0, 0, -1]);
    expect(hit).not.toBeNull();
    const ax = axisAt(st, hit!);
    expect(ax).not.toBeNull();
    expect(st.canTurn(ax!)).toBe(true);
  });

  it('animates scrambled sequences smoothly and supports undo/redo history', () => {
    const model = new ButterflowerModel();
    const scram = scramble(model, seededRng(7), 6, 2, 4);
    const bodyMat = new THREE.MeshPhysicalMaterial();
    const visuals: PieceVisual[] = PIECES.map((p, id) => {
      const group = new THREE.Group();
      return { id, shape: p.shape, group, stickers: [], bodyMaterial: bodyMat, stickerMaterials: [] };
    });
    const animator = new ButterflowerAnimator(visuals, ButterflowerState.solved(model));
    let appliedCount = 0;
    animator.onApplied = () => {
      appliedCount++;
    };

    const st = ButterflowerState.solved(model);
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
