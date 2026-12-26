import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { type AxisFaceId, PUZZLE_INFO, SCRAMBLE_LENGTH, TIMING } from './config';
import { type AppliedTurn, formatTurn, invertTurn, parseTurns, resolveTurn } from './notation';
import { INSANITY_PIECES } from './pieces';
import { InsanityAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildInsanityVisuals, setHighlighted } from './render/meshes';
import { InsanityPicker } from './render/picking';
import { ScramblePrefetcher, createScrambleWorker } from './scrambler';
import { InsanityState } from './state';
import { bindInsanityKeyboard } from './ui/keyboard';
import {
  type InsanityStopMode,
  type InsanityView,
  createInsanityPanel,
} from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// Pole 1 (-1, +1, +1): Green (-X) front-left, Orange (+Y) top, White (+Z) front-right.
const POLE1_CORNER_ROWS: ViewPreset['rows'] = [
  [0, 0, 1],
  [0, 1, 0],
  [-1, 0, 0],
];

export const INSANITY_VIEWS: Readonly<Record<InsanityView, ViewPreset>> = {
  corner: { rows: POLE1_CORNER_ROWS, azimuth: 42, elevation: 26 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 18 },
};

/** Interactive 3D David Pitcher Insanity Cube simulator. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const history = new MoveHistory<AppliedTurn>(invertTurn);
  let mode: InsanityStopMode = 1;
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let logical = InsanityState.solved();

  const stage = createStage(stageEl, INSANITY_VIEWS, 'corner');
  const labels = new AxisLabels(stage.root);
  const { visuals, core } = buildInsanityVisuals(INSANITY_PIECES);
  stage.root.add(core);
  for (const v of visuals) stage.root.add(v.group);

  // Scrambles are prepared in a worker ahead of time, so the Scramble button never has to wait for one.
  const scrambler = new ScramblePrefetcher(SCRAMBLE_LENGTH, createScrambleWorker);
  let scrambleToken = 0;

  const animator = new InsanityAnimator(stage.root, visuals, InsanityState.solved());
  const picker = new InsanityPicker(stage.renderer.domElement, stage.camera, stage.root, visuals);

  function refreshPanel(): void {
    const blockedAxes = new Set<AxisFaceId>(logical.blockedAxes());

    panel.update({
      solved: logical.isSolved(),
      isCubic: logical.isCubic(),
      protruding: logical.protrudingCount(),
      blockedAxes,
      // Only the button tooltips need these, and working them out is the slow part of a refresh, so the
      // panel asks for an axis's counts when that button is hovered rather than on every move.
      stopCounts: (ax) =>
        blockedAxes.has(ax) ? [0, 0] : [logical.stops(ax, 1).length, logical.stops(ax, -1).length],
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  }

  function clearTipAndHover(): void {
    picker.clearHover();
    labels.setActive(null);
    tipEl.hidden = true;
  }

  let flashUntil = 0;
  function flashBlocked(axis: AxisFaceId, blockers: readonly number[], reason: string): void {
    clearTipAndHover();
    for (const id of blockers) setHighlighted(visuals[id], true, true);
    labels.setActive(axis, true);
    panel.flashNote(reason);
    flashUntil = performance.now() + 1200;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) {
        for (const id of blockers) setHighlighted(visuals[id], false, false);
        labels.setActive(null);
      }
    }, 1250);
  }

  function performTurn(axis: AxisFaceId, alternate: boolean): void {
    const dir: 1 | -1 = alternate ? -1 : 1;
    const res = resolveTurn(logical, { axis, dir, stopIndex: mode });
    if (!res.ok) {
      flashBlocked(axis, res.blockers, res.reason);
      return;
    }
    logical.apply(res.turn, false);
    history.push(res.turn);
    animator.enqueue(res.turn, TIMING.turnMs / speed);
    refreshPanel();
  }

  function showTip(clientX: number, clientY: number): void {
    if (!picker.hoveredAxis) {
      tipEl.hidden = true;
      return;
    }
    const ax = picker.hoveredAxis;
    tipEl.textContent = picker.hoveredBlocked
      ? `${ax} bandaged`
      : `${ax}${mode > 1 ? mode : ''} · Shift/right-click CCW`;
    const r = stageEl.getBoundingClientRect();
    tipEl.style.left = `${clientX - r.left}px`;
    tipEl.style.top = `${clientY - r.top}px`;
    tipEl.hidden = false;
  }

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (animator.busy) {
      clearTipAndHover();
      return;
    }
    picker.hover(e.clientX, e.clientY, logical);
    labels.setActive(picker.hoveredAxis, picker.hoveredBlocked);
    showTip(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', clearTipAndHover);

  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => {
      const hit = picker.pick(x, y, logical);
      if (hit) performTurn(hit.axis, alt);
    },
    onGestureStart: clearTipAndHover,
  });

  const panel = createInsanityPanel(panelEl, {
    onMode(m) {
      mode = m;
    },
    onAxisButton: (ax, alt) => performTurn(ax, alt),
    onHoverAxis: (ax) => {
      picker.highlightAxis(ax, logical);
      labels.setActive(ax, picker.hoveredBlocked);
    },
    onScramble() {
      const token = ++scrambleToken;
      scrambler.request(({ turns }) => {
        // Reset (or another Scramble) was pressed while this one was still being prepared.
        if (token !== scrambleToken) return;
        logical = InsanityState.solved();
        history.clear();
        scrambleList = turns.map(formatTurn);
        // Every turn is played, the mixing algorithms as well as the shape-shifting turns after them.
        animator.reset(visuals, InsanityState.solved());
        for (const t of turns) {
          logical.apply(t, false);
          animator.enqueue(t, TIMING.scrambleStepMs / speed);
        }
        refreshPanel();
      });
    },
    onReset() {
      scrambleToken++;
      logical = InsanityState.solved();
      animator.reset(visuals, InsanityState.solved());
      history.clear();
      scrambleList = null;
      refreshPanel();
    },
    onUndo() {
      const m = history.undo();
      if (!m) return;
      logical.apply(m, false);
      animator.enqueue(m, TIMING.undoStepMs / speed);
      refreshPanel();
    },
    onRedo() {
      const m = history.redo();
      if (!m) return;
      logical.apply(m, false);
      animator.enqueue(m, TIMING.undoStepMs / speed);
      refreshPanel();
    },
    onAlgorithm: (text) => history.apply(() => {
      const parsed = parseTurns(text);
      if (!parsed.ok) return parsed.error;
      if (parsed.turns.length === 0) return null;

      const dry = logical.clone();
      const resolved: AppliedTurn[] = [];
      for (const n of parsed.turns) {
        const r = resolveTurn(dry, n);
        if (!r.ok) return `${n.axis}: ${r.reason}`;
        dry.apply(r.turn, false);
        resolved.push(r.turn);
      }
      for (const t of resolved) {
        logical.apply(t, false);
        history.push(t);
        animator.enqueue(t, TIMING.undoStepMs / speed);
      }
      refreshPanel();
      return null;
    }),
    onView(v) {
      panel.setView(v);
      stage.setView(v, true);
    },
    onLabels(on) {
      labels.setVisible(on);
    },
    onSpeed(f) {
      speed = f;
    },
  });

  bindInsanityKeyboard({
    onAxis: (ax, alt) => performTurn(ax, alt),
    onStopMode(s) {
      mode = s;
      panel.setMode(s);
    },
    onCycleMode() {
      mode = ((mode % 4) + 1) as InsanityStopMode;
      panel.setMode(mode);
    },
    onUndo() {
      const m = history.undo();
      if (!m) return;
      logical.apply(m, false);
      animator.enqueue(m, TIMING.undoStepMs / speed);
      refreshPanel();
    },
    onRedo() {
      const m = history.redo();
      if (!m) return;
      logical.apply(m, false);
      animator.enqueue(m, TIMING.undoStepMs / speed);
      refreshPanel();
    },
  });

  // The panel shows where the queued turns lead, so only the scramble list follows each one.
  animator.onApplied = () => panel.scrambleStep();
  refreshPanel();

  let raf = 0;
  function frame(now: number): void {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(raf);
    scrambler.dispose();
  });
}
