import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import * as THREE from 'three';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { isLayerTurn } from './geometry';
import { type AppliedTurn, parseTurns, resolveAlgorithm, turnFor, invertTurn } from './notation';
import { buildModel } from './pieces';
import { DreidelAnimator } from './render/animator';
import { TurnLabels } from './render/labels';
import { type DreidelAssets, buildPieceVisuals, loadDreidelShapes } from './render/meshes';
import { type ClickMode, DreidelPicker } from './render/picking';
import { generateScramble } from './scramble';
import { DreidelState } from './state';
import { bindDreidelKeyboard } from './ui/keyboard';
import { type CornerAngle, type DreidelView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const VIEWS: Readonly<Record<DreidelView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Interactive 3D LimCube 3x3 Dreidel simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = buildModel();
  let state = DreidelState.solved(model);
  const history = new MoveHistory<AppliedTurn>(invertTurn);

  let mode: ClickMode = 'face';
  let angle: CornerAngle = 60;
  let scrambleList: readonly string[] | null = null;
  let speedFactor = 1;
  let hoverTurn: string | null = null;
  let lit: string | null = '';
  let dirtyLight = true;
  let loading = true;
  let assets: DreidelAssets | null = null;
  let animator: DreidelAnimator | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const picker = new DreidelPicker(stage);
  const labels = new TurnLabels(stage.root);

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      cube: state.isCubeShape(),
      outOfShape: state.askew().length,
      moves: history.listed.map((t) => ({ name: t.label })),
      redoable: history.redoableListed.map((t) => ({ name: t.label })),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const enqueue = (t: AppliedTurn, record = true) => {
    if (record) history.push(t);
    state.apply(t);
    animator?.enqueue(t, duration());
    report();
  };

  const playTurn = (turn: string, alternate: boolean) => {
    if (loading) return;
    const dir: 1 | -1 = alternate ? -1 : 1;
    enqueue(turnFor(turn, dir, isLayerTurn(turn) ? 90 : angle));
  };

  const step = (t: AppliedTurn | null) => {
    if (t) enqueue(t, false);
  };
  const undo = () => {
    if (!loading) step(history.undo());
  };
  const redo = () => {
    if (!loading) step(history.redo());
  };

  const restart = () => {
    history.clear();
    scrambleList = null;
    state = DreidelState.solved(model);
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, {
    onMode: (m) => {
      mode = m;
    },
    onAngle: (a) => {
      angle = a;
    },
    onTurn: playTurn,
    onHoverTurn: (t) => {
      hoverTurn = t;
    },
    onScramble: () => {
      if (loading) return;
      const s = scrambleNow('dreidel', () => generateScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0)));
      restart();
      scrambleList = s.turns.map((t) => t.label);
      for (const t of s.turns) {
        history.push(t);
        state.apply(t);
        animator?.enqueue(t, TIMING.scrambleMoveMs / speedFactor);
      }
      report();
    },
    onReset: () => {
      if (loading) return;
      restart();
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      if (!text.trim()) return 'Type some moves first, e.g. ufr ufl F B.';
      const parsed = parseTurns(text);
      if (!parsed.ok) return parsed.error;
      const r = resolveAlgorithm(state, parsed.turns);
      if (!r.ok) return r.error;
      for (const t of r.turns) enqueue(t);
      return null;
    }),
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speedFactor = f;
    },
  });

  panel.setMode(mode);
  panel.setAngle(angle);
  panel.setView('corner');
  report();

  bindDreidelKeyboard({
    onTurn: playTurn,
    onToggleMode: () => {
      mode = mode === 'face' ? 'corner' : 'face';
      panel.setMode(mode);
    },
    onUndo: undo,
    onRedo: redo,
  });

  const turnUnder = (x: number, y: number) => picker.turnAt(x, y, mode)?.turn ?? null;

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading) return;
      const t = turnUnder(x, y);
      if (t) playTurn(t, alt);
    },
    onGestureStart: () => {
      hoverTurn = null;
    },
  });
  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy || e.buttons !== 0) return;
    hoverTurn = turnUnder(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hoverTurn = null;
  });

  void loadDreidelShapes(model).then((shapes) => {
    assets = buildPieceVisuals(model, shapes);
    stage.root.add(assets.root);
    picker.setVisuals(assets.visuals);
    animator = new DreidelAnimator(assets.visuals, state.clone());
    animator.onApplied = () => {
      panel.scrambleStep();
      dirtyLight = true;
    };
    loading = false;
    report();
  });

  const updateHighlights = () => {
    if (!assets || !animator) return;
    const active = animator.busy ? null : hoverTurn;
    if (active === lit && !dirtyLight) return;
    lit = active;
    dirtyLight = animator.busy;
    const members = new Set(active === null ? [] : animator.visualState.turnCheck(active).moving);
    labels.setActive(active);
    const em = new THREE.Color(0x162436);
    for (const v of assets.visuals) {
      const on = members.has(v.id);
      v.bodyMaterial.emissive.set(on ? em : 0x000000);
      for (const sm of v.stickerMaterials) {
        sm.emissive.set(on ? em : 0x000000);
        sm.emissiveIntensity = on ? 0.35 : 0;
      }
    }
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  Object.assign(window as unknown as Record<string, unknown>, {
    dreidel: {
      model,
      stage,
      get state() {
        return state;
      },
      get busy() {
        return animator?.busy ?? true;
      },
      play(text: string) {
        const parsed = parseTurns(text);
        if (!parsed.ok) return parsed.error;
        const r = resolveAlgorithm(state, parsed.turns);
        if (!r.ok) return r.error;
        for (const t of r.turns) enqueue(t);
        return 'ok';
      },
    },
  });
}
