import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { cuboidFaviconHref } from '../ui/puzzleTabs';
import { CUBOID_CATALOG, getCuboidSpec } from './catalog';
import { TIMING } from './config';
import { type CuboidModel, buildCuboidModel } from './model';
import { type CuboidMoveCatalog, buildMoveCatalog } from './moves';
import { formatMove, invertMove, parseAlgorithm, validateAlgorithm } from './notation';
import { CuboidAnimator } from './render/animator';
import { CuboidFaceLabels } from './render/labels';
import { type CuboidSceneAssets, buildCuboidSceneAssets, setHighlight } from './render/meshes';
import { buildCuboidGeometry } from './render/pieces';
import { CuboidPicker } from './render/picking';
import { generateDetailedScramble } from './scramble';
import { type CuboidMove, CuboidState, type TurnAmount } from './state';
import { bindCuboidKeyboard } from './ui/keyboard';
import { type CuboidView, type TurnStepMode, createCuboidPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const CUBOID_VIEWS: Readonly<Record<CuboidView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 42, elevation: 26 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 42 },
};

/**
 * Interactive 3D Cuboids Gallery app (`?puzzle=cuboids&cuboid=<id>`).
 * Supports seamless instant switching across all 38 cuboid models with proper GPU asset disposal.
 */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const rounded = ctx.params.get('round') !== '0';

  const history = new MoveHistory<CuboidMove>(invertMove);
  let mode: TurnStepMode = 'quarter';
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let scrambleTag = 'algorithmic';
  let hovered: string | null = null;
  let flashUntil = 0;

  let model: CuboidModel = buildCuboidModel(getCuboidSpec(ctx.params.get('cuboid')));
  let catalog: CuboidMoveCatalog = buildMoveCatalog(model);
  let logical: CuboidState = CuboidState.solved(model, catalog);

  const stage = createStage(stageEl, CUBOID_VIEWS, 'corner');
  const labels = new CuboidFaceLabels(stage.root, model);

  let assets: CuboidSceneAssets = mountAssets(model);
  const animator = new CuboidAnimator(assets.visuals, logical);

  function mountAssets(m: CuboidModel): CuboidSceneAssets {
    const geo = buildCuboidGeometry(m, rounded);
    const built = buildCuboidSceneAssets(m, geo);
    for (const v of built.visuals) stage.root.add(v.group);
    if (built.coreMesh) stage.root.add(built.coreMesh);
    return built;
  }

  function unmountAssets(old: CuboidSceneAssets): void {
    for (const v of old.visuals) stage.root.remove(v.group);
    if (old.coreMesh) stage.root.remove(old.coreMesh);
    old.dispose();
  }

  function syncUrlAndTitle(id: string, name: string): void {
    document.title = `${name} · Cuboids 3D simulator`;
    document
      .querySelector<HTMLLinkElement>('link[rel="icon"]')
      ?.setAttribute('href', cuboidFaviconHref(id, import.meta.env.BASE_URL));
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('puzzle', 'cuboids');
      u.searchParams.set('cuboid', id);
      window.history.replaceState(null, '', u.toString());
    } catch {
      /* ignore in restricted contexts */
    }
    window.dispatchEvent(new CustomEvent('cuboid-selected', { detail: { id } }));
  }

  const panel = createCuboidPanel(panelEl, {
    onMode: (m) => setMode(m),
    onMoveButton: (token, alt) => turn(token, alt),
    onHoverMove: (token) => hover(token, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (!text.trim()) return `Type some moves first, e.g. ${model.spec.exampleAlg ?? 'R2 U'}.`;
      const p = parseAlgorithm(text, catalog);
      if (!p.ok) return p.error;
      const v = validateAlgorithm(logical, p.moves);
      if (!v.ok) {
        flashBlockers(v.blockers);
        return v.error;
      }
      for (const m of v.moves) enqueue(m);
      return null;
    },
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  const picker = new CuboidPicker(stage, assets.visuals, () => animator.visualState, {
    onHover: (token, x, y) => hover(token, { x, y }),
    onTurn: (token, alt) => turn(token, alt),
  });

  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });

  bindCuboidKeyboard({
    onMove: (t, alt) => {
      if (catalog.byToken.has(t)) turn(t, alt);
    },
    onToggleMode: () => setMode(mode === 'quarter' ? 'half' : 'quarter'),
    onUndo: undo,
    onRedo: redo,
    onStepCuboid: (delta) => {
      const idx = CUBOID_CATALOG.findIndex((c) => c.id === model.spec.id);
      const next = CUBOID_CATALOG[(idx + delta + CUBOID_CATALOG.length) % CUBOID_CATALOG.length];
      selectCuboid(next.id);
    },
  });

  animator.onApplied = () => {
    panel.scrambleStep();
    picker.invalidate();
    if (hovered) hover(hovered, null);
  };

  requestAnimationFrame(function loop(now) {
    animator.update(now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  // ---------------------------------------------------------------- cuboid switching

  function selectCuboid(id: string): void {
    const spec = getCuboidSpec(id);
    if (spec.id === model.spec.id && history.moves.length === 0) {
      syncUrlAndTitle(spec.id, spec.name);
      return;
    }

    unmountAssets(assets);
    model = buildCuboidModel(spec);
    catalog = buildMoveCatalog(model);
    logical = CuboidState.solved(model, catalog);
    assets = mountAssets(model);

    labels.rebuild(model);
    animator.rebind(assets.visuals, logical);
    picker.setVisuals(assets.visuals);
    history.clear();
    scrambleList = null;
    hovered = null;
    flashUntil = 0;
    tipEl.hidden = true;

    stage.setView('corner');
    panel.setView('corner');
    panel.setModel(model, catalog);
    syncUrlAndTitle(spec.id, spec.name);
    refresh();
  }

  // ---------------------------------------------------------------- turning

  function makeMove(token: string, alternate: boolean): CuboidMove {
    const slice = catalog.byToken.get(token);
    if (!slice || !slice.quarterAllowed) return { token, amount: 2 };
    const amount: TurnAmount = mode === 'half' ? 2 : alternate ? -1 : 1;
    return { token: slice.token, amount };
  }

  function turn(token: string, alternate: boolean): void {
    const m = makeMove(token, alternate);
    const check = logical.checkMove(m.token, m.amount);
    if (!check.ok) {
      panel.flash(`${formatMove(m)} is blocked: ${check.reason}.`);
      flashBlockers(check.blockers);
      return;
    }
    enqueue(m);
  }

  function enqueue(m: CuboidMove, record = true): void {
    logical.apply(m, true);
    animator.enqueue(m, TIMING.moveMs / speed);
    if (record) history.push(m);
    refresh();
  }

  function undo(): void {
    const m = history.undo();
    if (m) enqueue(m, false);
    else refresh();
  }

  function redo(): void {
    const m = history.redo();
    if (m) enqueue(m, false);
    else refresh();
  }

  function reset(): void {
    logical = CuboidState.solved(model, catalog);
    animator.reset(logical);
    picker.invalidate();
    history.clear();
    scrambleList = null;
    hover(hovered, null);
    refresh();
  }

  function scramble(): void {
    const res = generateDetailedScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = CuboidState.solved(model, catalog);
    animator.reset(logical);
    picker.invalidate();
    history.clear();
    // Scale per-move speed slightly on long algorithmic scrambles so full scrambles animate briskly (~2–3s).
    const stepMs = Math.max(24, Math.min(TIMING.fastMoveMs, 2600 / Math.max(1, res.moves.length))) / speed;
    res.moves.forEach((m, i) => {
      logical.apply(m, true);
      animator.enqueue(m, i >= (res.lastStage ?? Infinity) ? TIMING.jumbleMs / speed : stepMs);
    });
    scrambleList = res.moves.map(formatMove);
    scrambleTag = res.tag;
    refresh();
  }

  function setMode(m: TurnStepMode): void {
    mode = m;
    hover(hovered, null);
    refresh();
  }

  // ---------------------------------------------------------------- feedback

  function flashBlockers(blockers: readonly number[]): void {
    const set = new Set(blockers);
    for (const v of assets.visuals) setHighlight(v, set.has(v.pieceId) ? 'blocker' : 'none');
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(token: string | null, at: { x: number; y: number } | null): void {
    hovered = token;
    if (performance.now() < flashUntil) return;
    if (!token || animator.busy) {
      for (const v of assets.visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const slice = st.catalog.byToken.get(token);
    if (!slice) return;
    const m = makeMove(token, false);
    const check = st.checkMove(m.token, m.amount);
    if (!check.ok) {
      const blockers = new Set(check.blockers);
      for (const v of assets.visuals) setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : 'none');
      labels.setActive(slice.face, true);
      if (at) {
        tipEl.textContent = `${m.token} · blocked (${check.reason})`;
        tipEl.classList.add('is-blocked');
        const r = stageEl.getBoundingClientRect();
        tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
        tipEl.hidden = false;
      }
      return;
    }
    const moving = new Set(check.moving);
    for (const v of assets.visuals) setHighlight(v, moving.has(v.pieceId) ? 'moving' : 'none');
    labels.setActive(slice.face, false);
    if (at) {
      const deg = m.amount === 2 ? '180°' : '90° CW';
      tipEl.textContent = `${formatMove(m)} · ${deg} (${slice.label})`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function refresh(): void {
    panel.update({
      model,
      catalog,
      mode,
      moves: history.moves,
      redoable: history.redoable,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      scrambleTag,
      report: logical.report(),
    });
  }

  // Initial panel sync.
  panel.setModel(model, catalog);
  syncUrlAndTitle(model.spec.id, model.spec.name);
  refresh();

  Object.assign(window as unknown as Record<string, unknown>, {
    cuboids: {
      stage,
      catalog: CUBOID_CATALOG,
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
        selectCuboid(id);
        return model.spec.id;
      },
      play(text: string) {
        const p = parseAlgorithm(text, catalog);
        if (!p.ok) return p.error;
        const v = validateAlgorithm(logical, p.moves);
        if (!v.ok) return v.error;
        for (const m of v.moves) enqueue(m);
        return 'ok';
      },
      applyInstant(text: string) {
        const p = parseAlgorithm(text, catalog);
        if (!p.ok) return p.error;
        const v = validateAlgorithm(logical, p.moves);
        if (!v.ok) return v.error;
        for (const m of v.moves) {
          logical.apply(m, true);
          history.push(m);
        }
        animator.reset(logical);
        refresh();
        return 'ok';
      },
      preview(text: string | null, t = 0.5) {
        if (text === null) return animator.previewAt(null);
        const p = parseAlgorithm(text, catalog);
        if (!p.ok || p.moves.length !== 1) return 'give one move';
        const v = validateAlgorithm(animator.visualState, p.moves);
        if (!v.ok) return v.error;
        animator.previewAt(p.moves[0], t);
        return 'ok';
      },
      scrambleSeed(seed: number) {
        const res = generateDetailedScramble(model, mulberry32(seed));
        logical = CuboidState.solved(model, catalog);
        history.clear();
        for (const m of res.moves) logical.apply(m, true);
        animator.reset(logical);
        scrambleList = res.moves.map(formatMove);
        scrambleTag = res.tag;
        refresh();
        res.moves.forEach(() => panel.scrambleStep());
        return res.text;
      },
    },
  });
}
