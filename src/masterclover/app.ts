import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { CUT_COUNT, cutAxis, cutIndex, cutLayer } from './geometry';
import { cutName, formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { MasterCloverAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildPieceVisuals, loadMasterCloverShapes } from './render/meshes';
import { MasterCloverPicker } from './render/picking';
import { MasterCloverScrambler, createScrambleWorker } from './scrambler';
import { MasterCloverModel, MasterCloverState, type Turn, type TurnDir, invertTurn } from './state';
import { type LayerMode, type TurnMode, bindMasterCloverKeyboard } from './ui/keyboard';
import { type MasterCloverView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<MasterCloverView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D LanLan Master Clover Cube simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new MasterCloverModel();
  let state = MasterCloverState.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => {
    const turn = invertTurn(model, m.turn);
    return { turn, name: formatMove(nameTurn(state, turn)) };
  });

  let mode: TurnMode = 'half';
  let layer: LayerMode = 'outer';
  let scrambleList: readonly string[] | null = null;
  let speedFactor = 1;
  let hoverCut: number | null = null;
  let flashCut: number | null = null;
  let flashUntil = 0;
  /** Bumped by every scramble and reset, so a scramble that arrives late is dropped. */
  let generation = 0;
  /** Set when the highlighted pieces may have changed. */
  let dirtyLight = true;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const picker = new MasterCloverPicker(stage);
  const labels = new AxisLabels(stage.root);
  const scrambler = new MasterCloverScrambler(model, createScrambleWorker);

  let assets: ReturnType<typeof buildPieceVisuals> | null = null;
  let animator: MasterCloverAnimator | null = null;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      cube: state.isCubeShape(),
      outOfShape: state.outOfShapeCount(),
      freeCuts: new Set(state.freeCuts()),
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const enqueue = (t: Turn, name: string) => {
    history.push({ turn: t, name });
    state.apply(t, false);
    animator?.enqueue(t, duration());
    report();
  };

  const turnCut = (cut: number, alternate: boolean) => {
    if (loading) return;
    if (!state.canTurn(cut)) {
      flashCut = cut;
      flashUntil = performance.now() + TIMING.blockMs;
      dirtyLight = true;
      panel.flash(`${cutName(cut)} is blocked by a piece crossing its cut`);
      return;
    }
    const dir: TurnDir = alternate ? 1 : -1;
    const stops = state.stops(cut, dir);
    const stop = stops.find((s) => (mode === 'half' ? s.isHalf : !s.isHalf)) ?? stops[0];
    if (stop) enqueue(stop.turn, formatMove(nameTurn(state, stop.turn, dir)));
  };

  const cutForAxis = (axis: number) => cutIndex(axis, layer === 'wide' ? 1 : 0);

  const step = (move: RecordedMove | null) => {
    if (!move) return;
    state.apply(move.turn, false);
    animator?.enqueue(move.turn, duration());
    report();
  };
  const undo = () => {
    if (!loading) step(history.undo());
  };
  const redo = () => {
    if (!loading) step(history.redo());
  };

  const panel = createPanel(ctx.panelEl, {
    onMode: (m) => {
      mode = m;
    },
    onLayer: (l) => {
      layer = l;
      hoverCut = null;
    },
    onAxis: (axis, alternate) => turnCut(cutForAxis(axis), alternate),
    onHoverAxis: (axis) => {
      hoverCut = axis === null ? null : cutForAxis(axis);
    },
    onScramble: () => {
      if (loading) return;
      hoverCut = null;
      flashCut = null;
      const wanted = ++generation;
      scrambler.request((scram) => {
        if (wanted !== generation) return;
        history.clear();
        state = MasterCloverState.solved(model);
        animator?.reset(state.clone());
        scrambleList = scram.turns.map((t) => t.name);
        for (const t of scram.turns) {
          history.push({ turn: t, name: t.name });
          state.apply(t, false);
          animator?.enqueue(t, duration());
        }
        report();
      });
    },
    onReset: () => {
      if (loading) return;
      generation++;
      history.clear();
      scrambleList = null;
      state = MasterCloverState.solved(model);
      animator?.reset(state.clone());
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      let seq;
      try {
        seq = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      const test = state.clone();
      const turns: RecordedMove[] = [];
      for (const move of seq) {
        const t = resolveMove(test, move);
        if (!t) return `Blocked at "${formatMove(move)}"`;
        const dir: TurnDir = move.kind === 'half' ? -1 : move.dir;
        turns.push({ turn: t, name: formatMove(nameTurn(test, t, dir)) });
        test.apply(t, false);
      }
      for (const item of turns) enqueue(item.turn, item.name);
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
  panel.setLayer(layer);
  report();

  bindMasterCloverKeyboard({
    onToggleMode: () => {
      mode = mode === 'half' ? 'jumble' : 'half';
      panel.setMode(mode);
    },
    onToggleLayer: () => {
      layer = layer === 'outer' ? 'wide' : 'outer';
      hoverCut = null;
      panel.setLayer(layer);
    },
    onUndo: undo,
    onRedo: redo,
  });

  const cutUnder = (x: number, y: number) =>
    animator ? picker.cutUnder(x, y, animator.visualState, layer === 'wide') : null;

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading) return;
      const cut = cutUnder(x, y);
      if (cut !== null) turnCut(cut, alt);
    },
    onGestureStart: () => {
      hoverCut = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy) return;
    hoverCut = cutUnder(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hoverCut = null;
  });

  void loadMasterCloverShapes().then((shapes) => {
    assets = buildPieceVisuals(shapes);
    stage.root.add(assets.root);
    animator = new MasterCloverAnimator(assets.visuals, state.clone());
    animator.onApplied = () => panel.scrambleStep();
    loading = false;
    report();
  });

  let lit: number | null = null;
  const updateHighlights = (now: number) => {
    if (!assets || !animator) return;
    const flashing = flashCut !== null && now < flashUntil;
    if (!flashing) flashCut = null;
    const active = flashing ? flashCut : animator.busy ? null : hoverCut;
    const key = active === null ? null : flashing ? active + CUT_COUNT : active;
    if (key === lit && !dirtyLight) return;
    lit = key;
    dirtyLight = animator.busy;

    const st = animator.visualState;
    const free = active !== null && st.canTurn(active);
    const members = new Set(active === null ? [] : st.members(active));
    if (active === null) labels.setActive(null);
    else labels.setActive(cutAxis(active), !free, cutLayer(active) === 1);

    for (const v of assets.visuals) {
      const on = members.has(v.id);
      const em = !on ? 0x000000 : flashing ? 0x6b1111 : free ? 0x162436 : 0x421414;
      v.bodyMaterial.emissive.setHex(em);
      for (const sm of v.stickerMaterials) {
        sm.emissive.setHex(em);
        sm.emissiveIntensity = on ? 0.35 : 0;
      }
    }
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights(now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
