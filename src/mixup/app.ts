import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { createStage, type ViewPreset } from '../render/scene';
import {
  DEFAULT_MIXUP_ID,
  getMixupSpec,
  MIXUP_CATALOG,
  type MixupId,
  type MixupSpec,
} from './catalog';
import { type SliceId } from './geometry';
import { OCTA_VIEWS, octaRadius, octaScale } from './octaPieces';
import { formatMove, invertMove, type MixupMove, parseMoves } from './notation';
import { MixupAnimator } from './render/animator';
import { MixupFaceLabels } from './render/labels';
import { buildMixupVisuals, mixupMeshSpecs, type MixupSceneVisuals, setHighlighted } from './render/meshes';
import { type ClickLayerMode, MixupPicker } from './render/picking';
import { scrambleMixup } from './scramble';
import { requestMixupScramble, scrambleNeedsWorker } from './scrambler';
import { MixupState } from './state';
import { bindMixupKeyboard } from './ui/keyboard';
import { createMixupPanel, type MixupView } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const MIXUP_VIEWS: Readonly<Record<MixupView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

/** The three views of a puzzle; the octahedral Mixups have their own angles. */
export function viewsForSpec(spec: MixupSpec): Record<MixupView, ViewPreset> {
  const views = { ...MIXUP_VIEWS };
  if (spec.octa) for (const v of ['corner', 'face', 'edge'] as const) {
    const [azimuth, elevation] = OCTA_VIEWS[spec.octa.solid][v];
    views[v] = { rows: IDENTITY_ROWS, azimuth, elevation };
  }
  return views;
}

/** Interactive 3D WitEden Mixup Cubes simulator (all 13 cubic Mixup puzzles). */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;

  const params = new URLSearchParams(window.location.search);
  const initialId = getMixupSpec(params.get('mixup') ?? params.get('model') ?? DEFAULT_MIXUP_ID).id;

  const load = async (s: MixupSpec, solved: MixupState): Promise<MixupSceneVisuals> =>
    buildMixupVisuals(s, solved.pieces, await baked('mixup', `mixup-${s.id}`, async () => mixupMeshSpecs(s, solved.pieces, await loadManifoldKernel(wasmUrl))));

  let spec = getMixupSpec(initialId);
  let logical = MixupState.solved(spec);
  let sceneVisuals = await load(spec, logical);
  /** The model asked for last, while its pieces are on their way. */
  let wanted = spec;
  const history = new MoveHistory<MixupMove>(invertMove);
  let clickMode: ClickLayerMode = 'auto';
  let speed = 1;
  let scrambleList: readonly string[] | null = null;

  const views = viewsForSpec(spec);
  const stage = createStage(stageEl, views, 'corner');
  const labels = new MixupFaceLabels(stage.root);
  let lastView: MixupView = 'corner';
  /** The octahedral Mixups reach further out than a cube, so they are drawn a little smaller. */
  function fitShape(): void {
    stage.root.scale.setScalar(spec.octa ? octaScale(spec.octa.solid) : 1);
    labels.setReach(spec.octa ? Math.max(1.24, octaRadius(spec.octa.solid) + 0.1) : 1.24);
    Object.assign(views, viewsForSpec(spec));
  }
  fitShape();
  stage.root.add(sceneVisuals.core);
  for (const v of sceneVisuals.visuals) stage.root.add(v.group);

  const animator = new MixupAnimator(stage.root, sceneVisuals.visuals, MixupState.solved(spec));
  const picker = new MixupPicker(
    stage.renderer.domElement,
    stage.camera,
    stage.root,
    sceneVisuals.visuals,
  );

  function syncUrlAndTitle(): void {
    document.title = `${spec.name} · 3D simulator`;
    const url = new URL(window.location.href);
    if (url.searchParams.get('puzzle') !== 'mixup' || url.searchParams.get('mixup') !== spec.id) {
      url.searchParams.set('puzzle', 'mixup');
      url.searchParams.set('mixup', spec.id);
      url.searchParams.delete('model');
      window.history.replaceState(null, '', url.toString());
    }
    const base = import.meta.env.BASE_URL;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) icon.href = `${base}favicons/mixup/${spec.id}.svg`;
    window.dispatchEvent(new CustomEvent('mixup-model-changed', { detail: { id: spec.id } }));
  }

  /** The slices that a click cannot turn now, one way or the other. */
  const blockedSet = (steps: 1 | -1): Set<SliceId> => new Set(logical.slices.filter((s) => !logical.checkTurn(s.id, steps).ok).map((s) => s.id));

  const placeLabels = () => labels.setHeight(spec.family === 'icosahedral' ? 1.6 : 1.24);
  placeLabels();

  function refreshPanel(): void {
    panel.update({
      spec,
      slices: logical.slices,
      blockedSlices: blockedSet(1),
      blockedBack: blockedSet(-1),
      clickMode,
      solved: logical.isSolved().solved,
      moves: history.listed,
      redoable: history.redoableListed,
      sliceMap: logical.sliceMap,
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
  function flashBlocked(slice: SliceId, blockers: readonly number[]): void {
    clearTipAndHover();
    for (const id of blockers) {
      if (sceneVisuals.visuals[id]) setHighlighted(sceneVisuals.visuals[id], true, true);
    }
    labels.setActive(slice, true);
    panel.flash(`${slice} is blocked by intersecting pieces`);
    flashUntil = performance.now() + 1200;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) {
        for (const id of blockers) {
          if (sceneVisuals.visuals[id]) setHighlighted(sceneVisuals.visuals[id], false, false);
        }
        labels.setActive(null);
      }
    }, 1220);
  }

  function baseDurationMs(slice: SliceId): number {
    const s = logical.sliceMap.get(slice);
    const ms = s && s.stepOrder === 4 ? 220 : 185;
    return ms / speed;
  }

  function performTurn(slice: SliceId, steps: number, record = true): boolean {
    if (!logical.sliceMap.has(slice)) return false;
    const check = logical.checkTurn(slice, steps);
    if (!check.ok) {
      flashBlocked(slice, check.blockers);
      return false;
    }
    logical.turn(slice, steps);
    if (record) history.push({ slice, steps });
    animator.enqueue({ slice, steps }, baseDurationMs(slice));
    refreshPanel();
    return true;
  }

  async function selectModel(nextId: MixupId): Promise<void> {
    const nextSpec = getMixupSpec(nextId);
    if (nextSpec.id === wanted.id) return;
    wanted = nextSpec;
    const solved = MixupState.solved(nextSpec);
    const visuals = await load(nextSpec, solved);
    if (wanted !== nextSpec) {
      visuals.dispose();
      return;
    }

    clearTipAndHover();
    animator.clearQueue();

    for (const v of sceneVisuals.visuals) v.group.removeFromParent();
    sceneVisuals.core.removeFromParent();
    sceneVisuals.dispose();

    const reshaped = spec.octa?.solid !== nextSpec.octa?.solid;
    spec = nextSpec;
    fitShape();
    if (reshaped) stage.setView(lastView, true);
    logical = solved;
    sceneVisuals = visuals;
    stage.root.add(sceneVisuals.core);
    for (const v of sceneVisuals.visuals) stage.root.add(v.group);

    animator.reset(sceneVisuals.visuals, MixupState.solved(spec));
    picker.reset(sceneVisuals.visuals);
    placeLabels();
    history.clear();
    scrambleList = null;

    panel.setModel(spec, logical.slices);
    refreshPanel();
    syncUrlAndTitle();
  }

  function stepModel(delta: -1 | 1): void {
    const idx = MIXUP_CATALOG.findIndex((s) => s.id === spec.id);
    const next = MIXUP_CATALOG[(idx + delta + MIXUP_CATALOG.length) % MIXUP_CATALOG.length];
    void selectModel(next.id);
  }

  const panel = createMixupPanel(panelEl, {
    onClickMode(nextMode) {
      clickMode = nextMode;
      refreshPanel();
    },
    onSliceButton(slice, alternate) {
      clearTipAndHover();
      performTurn(slice, alternate ? -1 : 1);
    },
    onHoverSlice(slice) {
      // The end of a hover counts also while something turns.
      if (slice && (animator.busy || performance.now() < flashUntil)) return;
      if (slice) picker.highlightSlice(slice, animator.visualState);
      else picker.clearHover();
      labels.setActive(slice, picker.hoveredBlocked);
    },
    onScramble() {
      clearTipAndHover();
      animator.clearQueue();
      logical = MixupState.solved(spec);
      animator.reset(sceneVisuals.visuals, MixupState.solved(spec));
      const seed = ((Math.random() * 0xffffffff) ^ Date.now() ^ 0x517ed) >>> 0;
      history.clear();
      scrambleList = null;
      const play = (moves: readonly MixupMove[]): void => {
        const stepMs = Math.max(30, Math.min(80, 2800 / Math.max(moves.length, 1)));
        for (const m of moves) {
          history.mix(m);
          animator.enqueue(m, stepMs / speed);
        }
        scrambleList = moves.map((m) => formatMove(m, logical.sliceMap.get(m.slice)?.stepOrder));
        refreshPanel();
      };
      if (scrambleNeedsWorker(spec.id)) {
        // a long scramble is built in a Web Worker; apply it only if the puzzle is still the untouched solved one
        const forSpec = spec;
        const forLogical = logical;
        panel.flash('Building scramble…');
        void requestMixupScramble(spec.id, seed).then((moves) => {
          if (spec !== forSpec || logical !== forLogical || history.moves.length > 0 || !logical.isSolved().solved) return;
          for (const m of moves) logical.turn(m.slice, m.steps);
          play(moves);
        });
        refreshPanel();
        return;
      }
      const moves = scrambleNow('mixup', () => scrambleMixup(MixupState.solved(spec), undefined, (Math.random() * 2 ** 32) >>> 0));
      for (const m of moves) logical.turn(m.slice, m.steps);
      play(moves);
    },
    onReset() {
      clearTipAndHover();
      animator.clearQueue();
      logical = MixupState.solved(spec);
      history.clear();
      scrambleList = null;
      animator.reset(sceneVisuals.visuals, logical.clone());
      refreshPanel();
    },
    onUndo() {
      const m = history.undo();
      if (!m) return;
      clearTipAndHover();
      performTurn(m.slice, m.steps, false);
    },
    onRedo() {
      const m = history.redo();
      if (!m) return;
      clearTipAndHover();
      performTurn(m.slice, m.steps, false);
    },
    onAlgorithm: (text) => {
      try {
        const moves = parseMoves(text, logical.sliceMap);
        if (moves.length === 0) return 'Enter one or more moves';
        const preview = logical.clone();
        for (let i = 0; i < moves.length; i++) {
          const check = preview.checkTurn(moves[i].slice, moves[i].steps);
          if (!check.ok) {
            return `Blocked at move ${i + 1} (${moves[i].slice}): ${check.reason}`;
          }
          preview.turn(moves[i].slice, moves[i].steps);
        }
        clearTipAndHover();
        for (const m of moves) {
          performTurn(m.slice, m.steps, true);
        }
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    onView(view) {
      lastView = view;
      panel.setView(view);
      stage.setView(view, true);
    },
    onLabels(on) {
      labels.setVisible(on);
    },
    onSpeed(factor) {
      speed = factor;
    },
  });

  panel.setModel(spec, logical.slices);
  refreshPanel();
  syncUrlAndTitle();

  const win = window as unknown as { mixup?: { select: (id: MixupId) => void } };
  win.mixup = { select: selectModel };

  const onMixupSelected = (e: Event) => {
    const detail = (e as CustomEvent<{ id?: MixupId }>).detail;
    if (detail?.id) void selectModel(detail.id);
  };
  window.addEventListener('mixup-selected', onMixupSelected);

  bindMixupKeyboard({
    onSlice(slice, alternate) {
      if (!logical.sliceMap.has(slice)) return;
      clearTipAndHover();
      performTurn(slice, alternate ? -1 : 1);
    },
    onCycleClickMode() {
      clickMode = clickMode === 'auto' ? 'middle' : clickMode === 'middle' ? 'outer' : 'auto';
      refreshPanel();
    },
    onPrevNext: stepModel,
    onUndo() {
      const m = history.undo();
      if (m) performTurn(m.slice, m.steps, false);
    },
    onRedo() {
      const m = history.redo();
      if (m) performTurn(m.slice, m.steps, false);
    },
  });

  const canvas = stage.renderer.domElement;
  new GestureControls(canvas, stage, {
    onTap(clientX, clientY, alternate) {
      if (animator.busy) return;
      const hit = picker.pick(clientX, clientY, logical, clickMode);
      if (!hit) return;
      performTurn(hit.sliceId, alternate ? -1 : 1);
    },
    onGestureStart() {
      clearTipAndHover();
    },
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0 || animator.busy || performance.now() < flashUntil) return;
    picker.hover(e.clientX, e.clientY, animator.visualState, clickMode, e.shiftKey ? -1 : 1);
    if (picker.hoveredSlice) {
      labels.setActive(picker.hoveredSlice, picker.hoveredBlocked);
      const r = stageEl.getBoundingClientRect();
      tipEl.textContent = picker.hoveredBlocked
        ? `${picker.hoveredSlice} (blocked)`
        : `${picker.hoveredSlice} · click CW / Shift CCW`;
      tipEl.classList.toggle('is-blocked', picker.hoveredBlocked);
      tipEl.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      labels.setActive(null);
      tipEl.hidden = true;
    }
  });
  canvas.addEventListener('pointerleave', clearTipAndHover);

  animator.onApplied = () => {
    panel.scrambleStep();
    if (!animator.busy) refreshPanel();
  };

  let rafId = 0;
  const loop = (nowMs: number) => {
    pace.run(animator, nowMs);
    labels.update(stage.camera);
    stage.frame(nowMs);
    rafId = window.requestAnimationFrame(loop);
  };
  rafId = window.requestAnimationFrame(loop);

  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('mixup-selected', onMixupSelected);
  });
}
