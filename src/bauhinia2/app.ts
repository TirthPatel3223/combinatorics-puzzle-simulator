import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { AXIS_COUNT, AXIS_NAMES } from './geometry';
import { type Move, formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { BauhiniaAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildPieceVisuals, loadBauhiniaShapes } from './render/meshes';
import { BauhiniaPicker } from './render/picking';
import { BauhiniaScrambler, createScrambleWorker } from './scrambler';
import { BauhiniaModel, BauhiniaState, type Turn, type TurnDir, invertTurn } from './state';
import { bindBauhiniaKeyboard } from './ui/keyboard';
import { type BauhiniaView, type Step, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
/** The same three views of the dodecahedron as the Megaminx. */
const VIEWS: Readonly<Record<BauhiniaView, ViewPreset>> = {
  // Looking at the corner where U, F and R meet.
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
  // Straight at the F face.
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(Math.atan(0.5)) },
  // Looking at the edge between F and R.
  edge: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(0.8944 / 1.7013)) },
};

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D AJ Bauhinia Dodecahedron II simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new BauhiniaModel();
  let state = BauhiniaState.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => {
    const turn = invertTurn(model, m.turn);
    return { turn, name: formatMove(nameTurn(state, turn)) };
  });

  let scrambleList: readonly string[] | null = null;
  let speedFactor = 1;
  let hoverAxis: number | null = null;
  let flashAxis: number | null = null;
  let flashUntil = 0;
  /** Bumped by every scramble and reset, so a scramble that arrives late is dropped. */
  let generation = 0;
  /** Set when the highlighted pieces may have changed. */
  let dirtyLight = true;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const labels = new AxisLabels(stage.root);
  const scrambler = new BauhiniaScrambler(model, createScrambleWorker);

  let assets: ReturnType<typeof buildPieceVisuals> | null = null;
  let animator: BauhiniaAnimator | null = null;
  let picker: BauhiniaPicker | null = null;
  /** What a click or a corner button does: a 120° turn, or a turn to the next jumbling stop. */
  let step: Step = 'third';
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      inShape: state.isDodecahedron(),
      outOfShape: state.outOfShapeCount(),
      free: new Set(state.freeAxes()),
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const play = (t: Turn, name: string) => {
    history.push({ turn: t, name });
    state.apply(t, false);
    animator?.enqueue(t, duration());
    report();
  };

  const turnCorner = (axis: number, anticlockwise: boolean) => {
    if (loading) return;
    if (!state.canTurn(axis)) {
      flashAxis = axis;
      flashUntil = performance.now() + TIMING.blockMs;
      dirtyLight = true;
      panel.flash(`${AXIS_NAMES[axis]} is blocked by pieces crossing its cut`);
      return;
    }
    const dir: TurnDir = anticlockwise ? 1 : -1;
    const move: Move = { axis, index: step === 'third' ? 0 : 1, dir };
    const turn = resolveMove(state, move);
    if (turn) play(turn, formatMove(move));
    else panel.flash(`${AXIS_NAMES[axis]} has nowhere to stop that frees a neighbour`);
  };

  const replay = (move: RecordedMove | null) => {
    if (!move) return;
    state.apply(move.turn, false);
    animator?.enqueue(move.turn, duration());
    report();
  };
  const undo = () => {
    if (!loading) replay(history.undo());
  };
  const redo = () => {
    if (!loading) replay(history.redo());
  };

  const panel = createPanel(ctx.panelEl, {
    onAxis: (axis, alternate) => turnCorner(axis, alternate),
    onHoverAxis: (axis) => {
      hoverAxis = axis;
    },
    onScramble: () => {
      if (loading) return;
      hoverAxis = null;
      flashAxis = null;
      const wanted = ++generation;
      scrambler.request((scram) => {
        if (wanted !== generation) return;
        history.clear();
        state = BauhiniaState.solved(model);
        animator?.reset(state.clone());
        scrambleList = scram.turns.map((t) => t.name);
        for (const t of scram.turns) {
          history.push({ turn: t, name: t.name });
          state.apply(t, false);
          animator?.enqueue(t, TIMING.scrambleMoveMs / speedFactor);
        }
        report();
      });
    },
    onReset: () => {
      if (loading) return;
      generation++;
      history.clear();
      scrambleList = null;
      state = BauhiniaState.solved(model);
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
        turns.push({ turn: t, name: formatMove(move) });
        test.apply(t, false);
      }
      for (const item of turns) play(item.turn, item.name);
      return null;
    }),
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onStep: (s) => {
      step = s;
    },
    onSpeed: (f) => {
      speedFactor = f;
    },
  });

  report();

  bindBauhiniaKeyboard({ onUndo: undo, onRedo: redo });

  const cornerUnder = (x: number, y: number) => (animator && picker ? picker.axisUnder(x, y, animator.visualState) : null);

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading) return;
      const axis = cornerUnder(x, y);
      if (axis !== null) turnCorner(axis, alt);
    },
    onGestureStart: () => {
      hoverAxis = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy) return;
    hoverAxis = cornerUnder(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hoverAxis = null;
  });

  void loadBauhiniaShapes().then((shapes) => {
    assets = buildPieceVisuals(shapes);
    stage.root.add(assets.root);
    animator = new BauhiniaAnimator(assets.visuals, state.clone());
    picker = new BauhiniaPicker(stage, assets);
    animator.onApplied = () => panel.scrambleStep();
    loading = false;
    report();
  });

  let lit: number | null = null;
  const updateHighlights = (now: number) => {
    if (!assets || !animator) return;
    const flashing = flashAxis !== null && now < flashUntil;
    if (!flashing) flashAxis = null;
    const active = flashing ? flashAxis : animator.busy ? null : hoverAxis;
    const key = active === null ? null : flashing ? active + AXIS_COUNT : active;
    if (key === lit && !dirtyLight) return;
    lit = key;
    dirtyLight = animator.busy;

    const st = animator.visualState;
    const free = active !== null && st.canTurn(active);
    const members = new Set(active === null ? [] : st.members(active));
    if (active === null) labels.setActive(null);
    else labels.setActive(active, !free);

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
