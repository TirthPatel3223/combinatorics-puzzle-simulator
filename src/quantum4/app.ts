import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { createStage, type ViewPreset } from '../render/scene';
import { type AxisId, EDGE_ORDER, FACE_ORDER, type QuantumVariant, TIMING } from './config';
import { isEdgeId } from './geometry';
import { formatAlgorithm, formatMove, parseAlgorithm } from './notation';
import { getPieceSet } from './pieces';
import { QuantumAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { buildQuantumVisuals, type QuantumSceneVisuals } from './render/meshes';
import { buildAllPieceMeshSpecs } from './render/pieces';
import { QuantumPicker } from './render/picking';
import { generateQuantumScramble } from './scramble';
import { requestQuantumScramble, scrambleNeedsWorker } from './scrambler';
import { type QuantumMove, QuantumState, invertMove } from './state';
import { bindQuantumKeyboard } from './ui/keyboard';
import {
  createQuantumPanel,
  edgeStopForMode,
  faceStepsForMode,
  type QuantumStepMode,
  type QuantumView,
} from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const VIEWS: Record<QuantumView, ViewPreset> = {
  corner: { rows: IDENTITY_ROWS, azimuth: -35, elevation: 26 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const MODES: readonly QuantumStepMode[] = ['step', 'quarter', 'jumble', 'half'];

export async function start(ctx: AppContext, variant: QuantumVariant = 'v4'): Promise<void> {
  const pieces = getPieceSet(variant).pieces;
  const { stageEl, panelEl, tipEl } = ctx;
  const stage = createStage(stageEl, VIEWS, 'corner');
  const specs = await baked('quantum4', `mf8-quantum-cube-${variant}`, async () => buildAllPieceMeshSpecs(pieces, await loadManifoldKernel(wasmUrl)));

  let state = new QuantumState(pieces);
  const history = new MoveHistory<QuantumMove>(invertMove);
  const sceneVisuals: QuantumSceneVisuals = buildQuantumVisuals(pieces, specs);

  for (const v of sceneVisuals.visuals) stage.root.add(v.group);
  stage.root.add(sceneVisuals.core);

  const animator = new QuantumAnimator(stage.root, sceneVisuals.visuals, state.clone());
  const picker = new QuantumPicker(stageEl, stage.camera, stage.root, sceneVisuals.visuals);
  const labels = new FaceLabels(stage.root);

  let stepMode: QuantumStepMode = 'quarter';
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let lastPointer = { x: -1, y: -1, shift: false };
  let animatingScramble = false;
  let flashUntil = 0;

  const currentMoveFor = (axis: AxisId, alternate: boolean): QuantumMove =>
    isEdgeId(axis)
      ? { kind: 'edge', axis, stop: edgeStopForMode(stepMode, alternate) }
      : { kind: 'face', axis, steps: faceStepsForMode(stepMode, alternate) };

  const clearTipAndHover = (): void => {
    lastPointer = { x: -1, y: -1, shift: false };
    picker.clearHover();
    labels.setActive(null);
    tipEl.hidden = true;
  };

  const undo = (): void => {
    if (animator.busy) return;
    const inv = history.undo();
    if (!inv) return;
    const chk = state.checkTurn(inv.axis);
    if (!chk.ok) return;
    state.applyMut(inv);
    animator.enqueue(inv, chk.moving, TIMING.moveMs / speed);
    refreshReport();
  };

  const redo = (): void => {
    if (animator.busy) return;
    const m = history.redo();
    if (!m) return;
    const chk = state.checkTurn(m.axis);
    if (!chk.ok) return;
    state.applyMut(m);
    animator.enqueue(m, chk.moving, TIMING.moveMs / speed);
    refreshReport();
  };

  const panel = createQuantumPanel(panelEl, {
    onMode(mode) {
      stepMode = mode;
      refreshHover();
    },
    onAxisButton(axis, alternate) {
      attemptTurn(axis, alternate);
    },
    onHoverAxis(axis) {
      // The end of a hover counts also while something turns.
      if (axis && animator.busy) return;
      if (axis) {
        picker.highlightAxis(axis, animator.visualState);
        labels.setActive(axis, picker.hoveredBlocked);
      } else {
        picker.clearHover();
        labels.setActive(null);
      }
    },
    onScramble() {
      // Clear any queued/in-flight scramble first, reset cleanly to solved, then animate EVERY move!
      animator.clearQueue();
      state = new QuantumState(pieces);
      history.clear();
      animator.reset(sceneVisuals.visuals, state.clone());

      const seed = (Math.random() * 0xffffffff) >>> 0;
      const play = (moves: readonly QuantumMove[]): void => {
        scrambleList = moves.map(formatMove);
        animatingScramble = true;
        for (const m of moves) {
          const chk = state.applyMut(m);
          if (!chk.ok) break;
          history.mix(m);
          animator.enqueue(m, chk.moving, TIMING.scrambleMoveMs / speed);
        }
        refreshReport();
      };
      if (scrambleNeedsWorker(variant)) {
        // built in a Web Worker; played only if the puzzle is still the untouched solved one
        const forState = state;
        scrambleList = null;
        refreshReport();
        panel.flashNote('Building scramble\u2026');
        void requestQuantumScramble(variant, seed).then((moves) => {
          if (state !== forState || history.moves.length > 0 || !state.isSolved()) return;
          play(moves);
        });
        return;
      }
      play(scrambleNow('quantum4', () => generateQuantumScramble((Math.random() * 2 ** 32) >>> 0, variant)));
    },
    onReset() {
      animator.clearQueue();
      animatingScramble = false;
      state = new QuantumState(pieces);
      history.clear();
      scrambleList = null;
      animator.reset(sceneVisuals.visuals, state.clone());
      refreshReport();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (animator.busy) return 'Wait for the current turn animation to finish';
      let moves: QuantumMove[];
      try {
        moves = parseAlgorithm(text);
      } catch (err) {
        return err instanceof Error ? err.message : 'Invalid algorithm';
      }
      if (moves.length === 0) return 'Enter at least one move (e.g. R L UR)';

      const dry = state.clone();
      const plans: { move: QuantumMove; moving: readonly number[] }[] = [];
      for (let i = 0; i < moves.length; i++) {
        const chk = dry.applyMut(moves[i]);
        if (!chk.ok) {
          return `Move #${i + 1} (${formatAlgorithm([moves[i]])}) is bandaged by ${chk.straddlers.length} piece(s)`;
        }
        plans.push({ move: moves[i], moving: chk.moving });
      }
      scrambleList = null;
      for (const p of plans) {
        state.applyMut(p.move);
        history.push(p.move);
        animator.enqueue(p.move, p.moving, (moves.length > 6 ? TIMING.fastMoveMs : TIMING.moveMs) / speed);
      }
      refreshReport();
      return null;
    },
    onView(view) {
      panel.setView(view);
      stage.setView(view);
    },
    onLabels(on) {
      labels.setVisible(on);
    },
    onSpeed(factor) {
      speed = factor;
    },
  }, variant);

  function refreshReport(): void {
    const shown = animator.busy ? animator.visualState : state;
    panel.update({
      solved: shown.isSolved(),
      isCube: shown.isCubeShape(),
      unlockedFaceCount: shown.unlockedFaces().length,
      unlockedEdgeCount: shown.unlockedEdges().length,
      blockedAxes: shown.blockedAxes(),
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: !animator.busy && history.canUndo,
      canRedo: !animator.busy && history.canRedo,
      scramble: scrambleList,
    });
  }

  function attemptTurn(axis: AxisId, alternate: boolean): void {
    if (animatingScramble) return;
    if (animator.queueLength >= 4) return;
    const move = currentMoveFor(axis, alternate);
    const chk = state.checkTurn(axis);
    if (!chk.ok) {
      flashUntil = performance.now() + 420;
      picker.flashBlocked(chk.straddlers);
      labels.setActive(axis, true);
      panel.flashNote(
        `Bandaged! ${chk.straddlers.length} piece${chk.straddlers.length === 1 ? '' : 's'} straddle the ${axis} cut`,
      );
      return;
    }
    state.applyMut(move);
    history.push(move);
    animator.enqueue(move, chk.moving, TIMING.moveMs / speed);
    picker.clearHover();
    tipEl.hidden = true;
    refreshReport();
  }

  function updateHoverTip(): void {
    if (!picker.hoveredAxis) {
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    labels.setActive(picker.hoveredAxis, picker.hoveredBlocked);
    const r = stageEl.getBoundingClientRect();
    tipEl.textContent = picker.hoveredBlocked
      ? `${picker.hoveredAxis} blocked`
      : formatMove(currentMoveFor(picker.hoveredAxis, lastPointer.shift));
    tipEl.classList.toggle('is-blocked', picker.hoveredBlocked);
    tipEl.style.transform = `translate(${lastPointer.x - r.left + 14}px, ${lastPointer.y - r.top + 16}px)`;
    tipEl.hidden = false;
  }

  function refreshHover(): void {
    if (lastPointer.x < 0 || animator.busy) return;
    picker.hover(lastPointer.x, lastPointer.y, animator.visualState);
    updateHoverTip();
  }

  animator.onApplied = () => {
    panel.scrambleStep();
    if (!animator.busy) {
      animatingScramble = false;
      refreshReport();
      refreshHover();
    } else if (animatingScramble) {
      refreshReport();
    }
  };

  new GestureControls(stageEl, stage, {
    onTap(cx, cy, alternate) {
      const hit = picker.pick(cx, cy, animator.visualState);
      if (hit) attemptTurn(hit.axis, alternate);
    },
    onGestureStart: clearTipAndHover,
  });

  stageEl.addEventListener('pointermove', (e) => {
    lastPointer = { x: e.clientX, y: e.clientY, shift: e.shiftKey };
    if (e.buttons !== 0 || animator.busy || performance.now() < flashUntil) return;
    picker.hover(e.clientX, e.clientY, animator.visualState);
    updateHoverTip();
  });
  stageEl.addEventListener('pointerleave', clearTipAndHover);

  bindQuantumKeyboard({
    onFace(face, alternate) {
      attemptTurn(face, alternate);
    },
    onCycleMode() {
      stepMode = MODES[(MODES.indexOf(stepMode) + 1) % MODES.length];
      panel.setMode(stepMode);
      refreshHover();
    },
    onUndo: undo,
    onRedo: redo,
  });

  (window as unknown as { __QUANTUM_V4__?: unknown }).__QUANTUM_V4__ = {
    get state() {
      return state;
    },
    get animator() {
      return animator;
    },
    FACE_ORDER,
    EDGE_ORDER,
  };

  refreshReport();

  const tick = (now: number) => {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
