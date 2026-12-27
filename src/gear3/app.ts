import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { gear3FaviconHref } from '../ui/puzzleTabs';
import { GEAR3_RELEASED_CATALOG, getReleasedGear3Spec } from './catalog';
import { TIMING } from './config';
import { FACE_AXIS, type Face, SLICE_NAME } from './geometry';
import { type Gear3Model, buildGear3Model } from './model';
import type { Gear3Move } from './moves';
import { formatMove, invertMove, parseAlgorithm } from './notation';
import { Gear3Animator } from './render/animator';
import { Gear3FaceLabels } from './render/labels';
import { type Gear3SceneAssets, buildGear3SceneAssets, setHighlight } from './render/meshes';
import { type Gear3Geometry, buildGear3Geometry } from './render/pieces';
import { Gear3Picker } from './render/picking';
import { generateGear3Scramble } from './scramble';
import { Gear3State } from './state';
import { bindGear3Keyboard } from './ui/keyboard';
import { type Gear3Status, type Gear3View, createGear3Panel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const GEAR3_VIEWS: Readonly<Record<Gear3View, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 42, elevation: 27 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

/**
 * Interactive 3D Unified 3×3×3 Gear Family app (`?puzzle=gear-3x3&gear=<id>`).
 * Supports seamless in-place switching across all 17 Tier 1A 3×3 Gear puzzles with full GPU disposal.
 */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;

  const history = new MoveHistory<Gear3Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: Face | null = null;
  let ready = false;

  let model: Gear3Model = buildGear3Model(getReleasedGear3Spec(ctx.params.get('gear')));
  let logical: Gear3State = Gear3State.solved(model);
  let assets: Gear3SceneAssets | null = null;
  let animator!: Gear3Animator;
  let picker!: Gear3Picker;

  const stage = createStage(stageEl, GEAR3_VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, model.spec.labelRadius);

  const loadGeometry = (m: Gear3Model) => baked('gear3', `gear-${m.spec.id}`, async () => buildGear3Geometry(await loadManifoldKernel(wasmUrl), m));

  function mountModelAssets(m: Gear3Model, geo: Gear3Geometry): Gear3SceneAssets {
    const built = buildGear3SceneAssets(m, geo);
    for (const v of built.visuals) {
      stage.root.add(v.baseGroup);
      if (v.cogGroup) stage.root.add(v.cogGroup);
    }
    stage.root.add(built.coreMesh);
    return built;
  }

  function unmountAssets(old: Gear3SceneAssets | null): void {
    if (!old) return;
    for (const v of old.visuals) {
      stage.root.remove(v.baseGroup);
      if (v.cogGroup) stage.root.remove(v.cogGroup);
    }
    stage.root.remove(old.coreMesh);
    old.dispose();
  }

  function syncUrlAndTitle(id: string, name: string): void {
    document.title = `${name} · 3D Gear Cube simulator`;
    document
      .querySelector<HTMLLinkElement>('link[rel="icon"]')
      ?.setAttribute('href', gear3FaviconHref(id, import.meta.env.BASE_URL));
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('puzzle', 'gear-3x3');
      u.searchParams.set('gear', id);
      window.history.replaceState(null, '', u.toString());
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('gear3-selected', { detail: { id } }));
  }

  const panel = createGear3Panel(panelEl, {
    onFaceButton: (face, ccw) => turn(face, ccw),
    onHoverFace: (face) => hover(face, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building 3D gear meshes…';
      if (!text.trim()) return `Type some moves first, e.g. ${model.spec.exampleAlg}.`;
      const p = parseAlgorithm(text, model);
      if (!p.ok) return p.error;
      for (const m of p.moves) enqueue(m);
      return null;
    }),
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  panel.setModel(model);
  syncUrlAndTitle(model.spec.id, model.spec.name);
  refresh({ loading: true, solved: true, flat: true, report: logical.shapeReport() });

  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  assets = mountModelAssets(model, await loadGeometry(model));
  animator = new Gear3Animator(assets.visuals, Gear3State.solved(model));
  ready = true;

  picker = new Gear3Picker(stage, assets.visuals, () => animator.visualState, {
    onHover: (face, x, y) => hover(face, { x, y }),
    onTurn: (face, alt) => turn(face, alt),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindGear3Keyboard({
    onFace: (f, ccw) => turn(f, ccw),
    onUndo: undo,
    onRedo: redo,
    onStepPuzzle: (delta) => {
      const idx = GEAR3_RELEASED_CATALOG.findIndex((s) => s.id === model.spec.id);
      const next = GEAR3_RELEASED_CATALOG[(idx + delta + GEAR3_RELEASED_CATALOG.length) % GEAR3_RELEASED_CATALOG.length];
      void selectGear(next.id);
    },
  });

  animator.onApplied = () => {
    panel.scrambleStep();
    picker.invalidate();
    if (hovered) hover(hovered, null);
  };

  refreshStatus();

  // ---------------------------------------------------------------- puzzle switching

  /** The model asked for last, while its pieces are on their way. */
  let wanted = model.spec.id;

  async function selectGear(id: string): Promise<void> {
    if (!ready) return;
    const spec = getReleasedGear3Spec(id);
    wanted = spec.id;
    if (spec.id === model.spec.id && history.moves.length === 0) {
      syncUrlAndTitle(spec.id, spec.name);
      return;
    }
    const next = buildGear3Model(spec);
    const geo = await loadGeometry(next);
    if (wanted !== spec.id) return;
    unmountAssets(assets);
    model = next;
    logical = Gear3State.solved(model);
    assets = mountModelAssets(model, geo);
    animator.rebind(assets.visuals, Gear3State.solved(model));
    picker.setVisuals(assets.visuals);
    labels.setRadius(model.spec.labelRadius ?? 1.24);
    history.clear();
    scrambleList = null;
    hovered = null;
    tipEl.hidden = true;
    stage.setView('corner');
    panel.setView('corner');
    panel.setModel(model);
    syncUrlAndTitle(spec.id, spec.name);
    refreshStatus();
  }

  // ---------------------------------------------------------------- turning

  function makeStepMove(face: Face, ccw: boolean): Gear3Move {
    const step = model.faceAllowsQuarter[face] ? 1 : 2;
    return { face, amount: ccw ? -step : step };
  }

  function turn(face: Face, ccw: boolean): void {
    if (!ready) return;
    enqueue(makeStepMove(face, ccw));
  }

  function enqueue(m: Gear3Move, record = true): void {
    logical.apply(m);
    animator.enqueue(m, TIMING.moveMs / speed);
    if (record) history.push(m);
    hover(null, null);
    refreshStatus();
  }

  function undo(): void {
    if (!ready) return;
    const m = history.undo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function redo(): void {
    if (!ready) return;
    const m = history.redo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function reset(): void {
    if (!ready) return;
    logical = Gear3State.solved(model);
    animator.reset(Gear3State.solved(model));
    picker.invalidate();
    history.clear();
    scrambleList = null;
    hover(hovered, null);
    refreshStatus();
  }

  function scramble(): void {
    if (!ready) return;
    const moves = generateGear3Scramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = Gear3State.solved(model);
    animator.reset(Gear3State.solved(model));
    picker.invalidate();
    history.clear();
    for (const m of moves) {
      logical.apply(m);
      animator.enqueue(m, TIMING.fastMoveMs / speed);
    }
    scrambleList = moves.map((m) => formatMove(m, model.faceAllowsQuarter[m.face]));
    refreshStatus();
  }

  // ---------------------------------------------------------------- feedback

  function hover(face: Face | null, at: { x: number; y: number } | null): void {
    hovered = face;
    if (!ready || !assets) return;
    if (!face || animator.busy) {
      for (const v of assets.visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const { layer, slice, geared } = animator.visualState.movingParts(face);
    const inLayer = new Set(layer);
    const inSlice = new Set(slice);
    for (const v of assets.visuals) {
      setHighlight(v, inLayer.has(v.pieceId) ? 'layer' : inSlice.has(v.pieceId) ? 'slice' : 'none');
    }
    labels.setActive(face);
    if (at) {
      const m = makeStepMove(face, false);
      const label = formatMove(m, model.faceAllowsQuarter[face]);
      tipEl.textContent = geared
        ? `${label} · 180° (${SLICE_NAME[FACE_AXIS[face]]} slice 90°, cogs spin 300°)`
        : `${label} · 90° free turn`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function refreshStatus(): void {
    refresh({
      solved: logical.isSolved(),
      flat: logical.isFlatShape(),
      report: logical.shapeReport(),
    });
  }

  function refresh(status: Gear3Status): void {
    panel.update({
      model,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status,
    });
  }

  Object.assign(window as unknown as Record<string, unknown>, {
    gear3: {
      stage,
      catalog: GEAR3_RELEASED_CATALOG,
      get model() {
        return model;
      },
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      select(id: string) {
        void selectGear(id);
        return model.spec.id;
      },
      play(text: string) {
        const p = parseAlgorithm(text, model);
        if (!p.ok) return p.error;
        for (const m of p.moves) enqueue(m);
        return 'ok';
      },
      preview(text: string | null, t = 0.5) {
        if (text === null) return animator.previewAt(null);
        const p = parseAlgorithm(text, model);
        if (!p.ok || p.moves.length !== 1) return 'give one move';
        animator.previewAt(p.moves[0], t);
        return 'ok';
      },
    },
  });
}
