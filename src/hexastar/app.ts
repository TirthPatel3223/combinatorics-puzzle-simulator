import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { createStage, type ViewPreset } from '../render/scene';
import { TIMING } from './config';
import { AXIS_ORDER, type AxisId, type SliceId } from './geometry';
import { formatMove, resolveAlgorithm } from './notation';
import { HEX_PIECES } from './pieces';
import { HexAnimator } from './render/animator';
import { buildHexVisuals, type HexSceneVisuals } from './render/meshes';
import { HexPicker } from './render/picking';
import { generateHexScramble } from './scramble';
import { HexState, type HexMove, invertMove } from './state';
import { bindHexKeyboard } from './ui/keyboard';
import { createHexPanel, type HexView } from './ui/panel';

/** Model z is the prism axis; the stage's up is y, so the view rotation maps (x, y, z) to (x, z, -y). */
const UP_Z_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 0, 1],
  [0, -1, 0],
];

const VIEWS: Record<HexView, ViewPreset> = {
  corner: { rows: UP_Z_ROWS, azimuth: -32, elevation: 24 },
  face: { rows: UP_Z_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: UP_Z_ROWS, azimuth: 0, elevation: 90 },
};

const RAD_TO_DEG = 180 / Math.PI;

export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const stage = createStage(stageEl, VIEWS, 'corner');

  let state = new HexState(HEX_PIECES);
  const history = new MoveHistory<HexMove>(invertMove);
  const sceneVisuals: HexSceneVisuals = buildHexVisuals(HEX_PIECES);
  for (const v of sceneVisuals.visuals) stage.root.add(v.group);
  stage.root.add(sceneVisuals.core);

  const animator = new HexAnimator(stage.root, sceneVisuals.visuals, state.clone());
  const picker = new HexPicker(stageEl, stage.camera, stage.root, sceneVisuals.visuals);

  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let lastPointer = { x: -1, y: -1, shift: false };
  let animatingScramble = false;
  let flashUntil = 0;

  const clearTipAndHover = (): void => {
    lastPointer = { x: -1, y: -1, shift: false };
    picker.clearHover();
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

  const panel = createHexPanel(panelEl, {
    onAxisButton(axis, alternate) {
      attemptTurn(axis, alternate);
    },
    onHoverAxis(axis) {
      // The end of a hover counts also while something turns.
      if (axis && animator.busy) return;
      if (axis) picker.highlightAxis(axis, animator.visualState);
      else picker.clearHover();
    },
    onScramble() {
      animator.clearQueue();
      state = new HexState(HEX_PIECES);
      history.clear();
      animator.reset(sceneVisuals.visuals, state.clone());
      const moves = scrambleNow('hexastar', () => generateHexScramble((Math.random() * 0xffffffff) >>> 0));
      scrambleList = moves.map(formatMove);
      animatingScramble = true;
      for (const m of moves) {
        const chk = state.applyMut(m);
        if (!chk.ok) break;
        history.mix(m);
        animator.enqueue(m, chk.moving, TIMING.scrambleMoveMs / speed);
      }
      refreshReport();
    },
    onReset() {
      animator.clearQueue();
      animatingScramble = false;
      state = new HexState(HEX_PIECES);
      history.clear();
      scrambleList = null;
      animator.reset(sceneVisuals.visuals, state.clone());
      refreshReport();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (animator.busy) return 'Wait for the current turn animation to finish';
      if (text.trim().length === 0) return "Enter at least one move (e.g. M1' M5 M1 M5' or B1 B2')";
      const res = resolveAlgorithm(text, state);
      if (res.error) return res.error;
      if (res.moves.length === 0) return "Enter at least one move (e.g. M1' M5 M1 M5')";
      scrambleList = null;
      for (const m of res.moves) {
        const chk = state.applyMut(m);
        if (!chk.ok) return `Move (${formatMove(m)}) is blocked`;
        history.push(m);
        animator.enqueue(m, chk.moving, (res.moves.length > 6 ? TIMING.fastMoveMs : TIMING.moveMs) / speed);
      }
      refreshReport();
      return null;
    },
    onView(view) {
      panel.setView(view);
      stage.setView(view);
    },
    onSpeed(factor) {
      speed = factor;
    },
  });

  function refreshReport(): void {
    const shown = animator.busy ? animator.visualState : state;
    const blocked = shown.blockedAxes();
    const stuck = (way: 1 | -1) => new Set(AXIS_ORDER.filter((a) => blocked.has(a) || !shown.nextStop(a, way)));
    panel.update({
      solved: shown.isSolved(),
      isPrism: shown.isPrismShape(),
      unlockedHalves: shown.unlockedHalves().length,
      unlockedSlices: shown.unlockedSlices().length,
      blockedAxes: stuck(1),
      blockedBack: stuck(-1),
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
    const chk = state.checkTurn(axis);
    if (!chk.ok) {
      flashUntil = performance.now() + 420;
      picker.flashBlocked(chk.straddlers);
      panel.flashNote(`Blocked! ${chk.straddlers.length} piece${chk.straddlers.length === 1 ? '' : 's'} straddle the ${axis} cut`);
      return;
    }
    const stop = state.nextStop(axis, alternate ? -1 : 1);
    if (!stop) {
      panel.flashNote(`No cut alignment stop available for ${axis} in that direction`);
      return;
    }
    const move: HexMove = { axis, angleRad: stop.angleRad };
    state.applyMut(move);
    history.push(move);
    animator.enqueue(move, chk.moving, TIMING.moveMs / speed);
    picker.clearHover();
    tipEl.hidden = true;
    refreshReport();
  }

  function updateHoverTip(): void {
    if (!picker.hoveredAxis) {
      tipEl.hidden = true;
      return;
    }
    const r = stageEl.getBoundingClientRect();
    if (picker.hoveredBlocked) {
      tipEl.textContent = `${picker.hoveredAxis} blocked`;
    } else {
      const stop = animator.visualState.nextStop(picker.hoveredAxis, lastPointer.shift ? -1 : 1);
      if (!stop) {
        tipEl.textContent = `${picker.hoveredAxis} (no stop)`;
      } else {
        const deg = (stop.angleRad * RAD_TO_DEG).toFixed(1);
        const signed = stop.angleRad >= 0 ? `+${deg}°` : `${deg}°`;
        tipEl.textContent = `${picker.hoveredAxis} ${signed} (${stop.freeHalves}/12 free)`;
      }
    }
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

  bindHexKeyboard({
    onSlice(slice: SliceId, alternate) {
      attemptTurn(slice, alternate);
    },
    onUndo: undo,
    onRedo: redo,
  });

  (window as unknown as { __HEXASTAR__?: unknown }).__HEXASTAR__ = {
    get state() {
      return state;
    },
    get animator() {
      return animator;
    },
    get stage() {
      return stage;
    },
  };

  refreshReport();
  const tick = (now: number) => {
    pace.run(animator, now);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
