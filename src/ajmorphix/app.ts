import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { AXIS_COUNT, AXIS_NAMES } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { AjMorphixAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildPieceVisuals, loadAjMorphixShapes } from './render/meshes';
import { AjMorphixPicker } from './render/picking';
import { AjMorphixScrambler, createScrambleWorker } from './scrambler';
import { AjMorphixModel, AjMorphixState, type Turn, type TurnDir, invertTurn } from './state';
import { bindAjMorphixKeyboard } from './ui/keyboard';
import { type AjMorphixView, createPanel } from './ui/panel';

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);

/**
 * Corner: the red, green and yellow corner towards the viewer. Face-on: the green face straight on, one
 * corner at the top. Edge: the edge between green and blue towards the viewer, upright and turned a
 * little, as on the shop photos.
 */
const VIEWS: Readonly<Record<AjMorphixView, ViewPreset>> = {
  corner: {
    rows: [
      [0, S2, -S2],
      [2 * S6, S6, S6],
      [S3, -S3, -S3],
    ],
    azimuth: 0,
    elevation: 0,
  },
  face: {
    rows: [
      [S2, S2, 0],
      [-S6, S6, 2 * S6],
      [S3, -S3, S3],
    ],
    azimuth: 0,
    elevation: 0,
  },
  edge: {
    rows: [
      [S2, -S2, 0],
      [S2, S2, 0],
      [0, 0, 1],
    ],
    azimuth: 0,
    elevation: 0,
  },
};

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D AJ Clover Mastermorphix Plus simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new AjMorphixModel();
  let state = AjMorphixState.solved(model);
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
  const picker = new AjMorphixPicker(stage);
  const labels = new AxisLabels(stage.root);
  const scrambler = new AjMorphixScrambler(model, createScrambleWorker);

  let assets: ReturnType<typeof buildPieceVisuals> | null = null;
  let animator: AjMorphixAnimator | null = null;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      inShape: state.isTetraShape(),
      outOfShape: state.outOfShapeCount(),
      free: new Set(state.freeAxes()),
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

  const turnDisc = (axis: number, anticlockwise: boolean) => {
    if (loading) return;
    if (!state.canTurn(axis)) {
      flashAxis = axis;
      flashUntil = performance.now() + TIMING.blockMs;
      dirtyLight = true;
      panel.flash(`${AXIS_NAMES[axis]} is blocked by a piece crossing its cut`);
      return;
    }
    const dir: TurnDir = anticlockwise ? 1 : -1;
    const stop = state.stops(axis, dir)[0];
    if (stop) enqueue(stop.turn, formatMove({ axis, index: 1, dir }));
    else panel.flash(`${AXIS_NAMES[axis]} has nowhere to stop that frees a neighbour`);
  };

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
    onAxis: (axis, alternate) => turnDisc(axis, alternate),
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
        state = AjMorphixState.solved(model);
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
      state = AjMorphixState.solved(model);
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

  report();

  bindAjMorphixKeyboard({ onUndo: undo, onRedo: redo });

  const discUnder = (x: number, y: number) => (animator ? picker.discUnder(x, y, animator.visualState) : null);

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading) return;
      const axis = discUnder(x, y);
      if (axis !== null) turnDisc(axis, alt);
    },
    onGestureStart: () => {
      hoverAxis = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy) return;
    hoverAxis = discUnder(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hoverAxis = null;
  });

  void loadAjMorphixShapes().then((shapes) => {
    assets = buildPieceVisuals(shapes);
    stage.root.add(assets.root);
    animator = new AjMorphixAnimator(assets.visuals, state.clone());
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
