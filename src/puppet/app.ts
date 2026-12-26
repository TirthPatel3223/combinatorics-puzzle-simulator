import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import {
  ALL_TURN_AXES,
  type LayerMode,
  type PuppetMove,
  PuppetState,
  invertMove,
  isSliceAxis,
} from './state';
import { PUPPET_VARIANTS, type PuppetVariantId, TIMING, type TurnAxisId } from './config';
import { formatMove, parseAlgorithm } from './notation';
import { generatePuppetScramble } from './scramble';
import { PuppetAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { buildPuppetVisuals, setHighlighted } from './render/meshes';
import { buildPuppetGeometry } from './render/pieces';
import { PuppetPicker } from './render/picking';
import { bindPuppetKeyboard } from './ui/keyboard';
import { type PuppetStepMode, type PuppetView, createPuppetPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// Rotate cube 180° around Y so (-X Orange, -Z Yellow, +Y Blue) faces the corner camera for V2.
const V2_CORNER_ROWS: ViewPreset['rows'] = [
  [-1, 0, 0],
  [0, 1, 0],
  [0, 0, -1],
];

// Face-on rows showing Red (+X) for V1 and Orange (-X) for V2.
const V1_FACE_ROWS: ViewPreset['rows'] = [
  [0, 0, -1],
  [0, 1, 0],
  [1, 0, 0],
];
const V2_FACE_ROWS: ViewPreset['rows'] = [
  [0, 0, 1],
  [0, 1, 0],
  [-1, 0, 0],
];

export function viewsForVariant(variant: PuppetVariantId): Readonly<Record<PuppetView, ViewPreset>> {
  return variant === 'v1'
    ? {
        corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 },
        face: { rows: V1_FACE_ROWS, azimuth: 0, elevation: 0 },
        edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
      }
    : {
        corner: { rows: V2_CORNER_ROWS, azimuth: 38, elevation: 25 },
        face: { rows: V2_FACE_ROWS, azimuth: 0, elevation: 0 },
        edge: { rows: V2_CORNER_ROWS, azimuth: 45, elevation: 0 },
      };
}

/** Interactive 3D MoYu Puppet Cube I & II simulator. */
export async function start(ctx: AppContext, variant: PuppetVariantId = 'v1'): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const def = PUPPET_VARIANTS[variant];
  document.title = `${def.name} · 3D simulator`;

  const history = new MoveHistory<PuppetMove>(invertMove);
  let layerMode: LayerMode = 'auto';
  let stepMode: PuppetStepMode = 1;
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let logical = PuppetState.solved(variant);

  const stage = createStage(stageEl, viewsForVariant(variant), 'corner');
  const labels = new FaceLabels(stage.root, def.coreCenter);

  const geom = await baked('puppet', variant === 'v2' ? 'moyu-puppet-cube-2' : 'moyu-puppet-cube-1', async () => buildPuppetGeometry(await loadManifoldKernel(wasmUrl), variant, true));
  const { visuals, core } = buildPuppetVisuals(variant, geom);
  stage.root.add(core);
  for (const v of visuals) stage.root.add(v.group);

  const animator = new PuppetAnimator(stage.root, visuals, PuppetState.solved(variant));
  const picker = new PuppetPicker(stage.renderer.domElement, stage.camera, stage.root, visuals);

  function refreshPanel(): void {
    const blockedAxes = new Set<TurnAxisId>();
    for (const ax of ALL_TURN_AXES) {
      const mode: LayerMode = isSliceAxis(ax) ? 'slice' : layerMode;
      if (!logical.checkTurn(ax, stepMode, mode).ok) blockedAxes.add(ax);
    }
    const protruding = logical.protrudingCount();
    panel.update({
      solved: logical.isSolved(false),
      isCube: protruding === 0,
      protruding,
      blockedAxes,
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
  function flashBlocked(axis: TurnAxisId, blockers: readonly number[], reason: string): void {
    clearTipAndHover();
    for (const id of blockers) setHighlighted(visuals[id], true, true);
    labels.setActive(axis, true);
    panel.flashNote(
      reason === 'straddle'
        ? `${axis} is bandaged across layers`
        : `${axis} collides with extended corner blocks`,
    );
    flashUntil = performance.now() + 1200;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) {
        for (const id of blockers) setHighlighted(visuals[id], false, false);
        labels.setActive(null);
      }
    }, 1250);
  }

  function tryTurn(axis: TurnAxisId, alternate: boolean): void {
    const turns: -2 | -1 | 1 | 2 = stepMode === 2 ? 2 : alternate ? -1 : 1;
    const mode: LayerMode = isSliceAxis(axis) ? 'slice' : layerMode;
    const check = logical.checkTurn(axis, turns, mode);
    if (!check.ok) {
      flashBlocked(axis, check.blockers, check.reason);
      return;
    }
    logical.apply(check.move, false);
    history.push(check.move);
    animator.enqueue(check.move, check.moving, TIMING.turnMs / speed);
    refreshPanel();
  }

  function runScramble(): void {
    const scramble = scrambleNow('puppet', () => generatePuppetScramble(variant, (Math.random() * 2 ** 32) >>> 0));
    logical = PuppetState.solved(variant);
    animator.reset(visuals, PuppetState.solved(variant));
    history.clear();
    clearTipAndHover();
    for (const mv of scramble.moves) {
      const check = logical.checkTurn(mv.axis, mv.turns, 'auto', mv.layers);
      logical.apply(mv, false);
      animator.enqueue(mv, check.moving, TIMING.scrambleStepMs / speed);
    }
    scrambleList = scramble.moves.map(formatMove);
    refreshPanel();
  }

  function resetPuzzle(): void {
    logical = PuppetState.solved(variant);
    animator.reset(visuals, PuppetState.solved(variant));
    history.clear();
    scrambleList = null;
    clearTipAndHover();
    refreshPanel();
  }

  function undo(): void {
    const mv = history.undo();
    if (!mv) return;
    const check = logical.checkTurn(mv.axis, mv.turns, 'auto', mv.layers);
    if (!check.ok) {
      flashBlocked(mv.axis, check.blockers, check.reason);
      return;
    }
    logical.apply(mv, false);
    animator.enqueue(mv, check.moving, TIMING.undoStepMs / speed);
    refreshPanel();
  }

  function redo(): void {
    const mv = history.redo();
    if (!mv) return;
    const check = logical.checkTurn(mv.axis, mv.turns, 'auto', mv.layers);
    if (!check.ok) {
      flashBlocked(mv.axis, check.blockers, check.reason);
      return;
    }
    logical.apply(mv, false);
    animator.enqueue(mv, check.moving, TIMING.undoStepMs / speed);
    refreshPanel();
  }

  function applyAlgorithmText(text: string): string | null {
    const parsed = parseAlgorithm(text);
    if (!parsed.ok) return parsed.error;
    if (parsed.tokens.length === 0) return 'Enter one or more moves';

    const trial = logical.clone();
    const planned: Array<{ move: PuppetMove; moving: readonly number[] }> = [];
    for (let i = 0; i < parsed.tokens.length; i++) {
      const tok = parsed.tokens[i];
      const chk = trial.checkTurn(tok.axis, tok.turns, tok.layerMode);
      if (!chk.ok) {
        return `Move #${i + 1} (${tok.axis}) is ${chk.reason === 'straddle' ? 'bandaged' : 'blocked'}`;
      }
      trial.apply(chk.move, false);
      planned.push({ move: chk.move, moving: chk.moving });
    }

    clearTipAndHover();
    for (const p of planned) {
      logical.apply(p.move, false);
      history.push(p.move);
      animator.enqueue(p.move, p.moving, TIMING.turnMs / speed);
    }
    refreshPanel();
    return null;
  }

  const panel = createPuppetPanel(panelEl, variant, {
    onLayerMode(m) {
      layerMode = m;
      refreshPanel();
    },
    onStepMode(s) {
      stepMode = s;
      refreshPanel();
    },
    onAxisButton(ax, alternate) {
      tryTurn(ax, alternate);
    },
    onHoverAxis(ax) {
      if (ax) {
        const mode: LayerMode = isSliceAxis(ax) ? 'slice' : layerMode;
        picker.highlightAxis(ax, animator.visualState, mode);
        labels.setActive(ax, picker.hoveredBlocked);
      } else {
        picker.clearHover();
        labels.setActive(null);
      }
    },
    onScramble: runScramble,
    onReset: resetPuzzle,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => applyAlgorithmText(text)),
    onView(v) {
      stage.setView(v);
      panel.setView(v);
    },
    onLabels(on) {
      labels.setVisible(on);
    },
    onSpeed(f) {
      speed = f;
    },
  });

  new GestureControls(stageEl, stage, {
    onTap(cx, cy, alt) {
      const hit = picker.pick(cx, cy, animator.visualState, layerMode);
      if (hit) tryTurn(hit.axis, alt);
    },
    onGestureStart: clearTipAndHover,
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0 || animator.busy) return;
    picker.hover(e.clientX, e.clientY, animator.visualState, layerMode);
    labels.setActive(picker.hoveredAxis, picker.hoveredBlocked);
    if (picker.hoveredAxis) {
      const r = stageEl.getBoundingClientRect();
      tipEl.textContent = picker.hoveredBlocked
        ? `${picker.hoveredAxis} bandaged`
        : `${picker.hoveredAxis}${stepMode === 2 ? '2' : ''} · click CW, Shift-click CCW`;
      tipEl.classList.toggle('is-blocked', picker.hoveredBlocked);
      tipEl.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      tipEl.hidden = true;
    }
  });
  stageEl.addEventListener('pointerleave', clearTipAndHover);

  bindPuppetKeyboard({
    onAxis: tryTurn,
    onStepMode(s) {
      stepMode = s;
      panel.setStepMode(s);
      refreshPanel();
    },
    onToggleWide() {
      layerMode = layerMode === 'wide' ? 'auto' : 'wide';
      panel.setLayerMode(layerMode);
      refreshPanel();
    },
    onUndo: undo,
    onRedo: redo,
  });

  animator.onApplied = () => {
    panel.scrambleStep();
    refreshPanel();
  };

  refreshPanel();

  let raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
  };
  raf = requestAnimationFrame(loop);
  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(raf);
  });
}
