import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { type Move, VERTEX_NAMES, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import { PyraminxAnimator } from './render/animator';
import { VertexLabels } from './render/labels';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { PyraminxPicker } from './render/picking';
import type { Part } from './pick';
import { Scrambler, createScrambleWorker } from './scrambler';
import { PyraminxState } from './state';
import { type PyraminxView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
/** Camera presets in the puzzle frame: U is up and the F face is towards +z. */
const VIEWS: Readonly<Record<PyraminxView, ViewPreset>> = {
  // Straight at the front-right corner: the F, right and bottom faces.
  corner: { rows: IDENTITY_ROWS, azimuth: 60, elevation: -deg(Math.asin(1 / 3)) },
  // Straight at the F face.
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(Math.asin(1 / 3)) },
  // At the middle of the edge between F and the right face.
  edge: { rows: IDENTITY_ROWS, azimuth: 60, elevation: deg(Math.asin(1 / Math.sqrt(3))) },
};

/** U L R B turn the layers, 1-4 the tips, in that order. */
const LAYER_KEYS = ['KeyU', 'KeyL', 'KeyR', 'KeyB'];
const TIP_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

/** Interactive 3D simulator of the Pyraminx. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = PyraminxState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: Part | null = null;
  /** A scramble has been asked for and is not ready yet. */
  let preparing = false;
  const scrambler = new Scrambler(createScrambleWorker);

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: PyraminxAnimator | null = null;
  let picker: PyraminxPicker | null = null;
  let labels: VertexLabels | null = null;
  let showLabels = false;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(),
      wrongStickers: state.wrongStickers(),
      moves: history.listed.map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      preparing,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });

  const play = (move: Move) => {
    state.apply(move);
    animator?.enqueue(move, duration());
  };

  // Turns wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || preparing || scrambling > 0;

  const turn = (move: Move) => {
    if (blocked()) return;
    history.push(move);
    play(move);
    report();
  };

  const undo = () => {
    if (blocked()) return;
    const m = history.undo();
    if (!m) return;
    play(m);
    report();
  };
  const redo = () => {
    if (blocked()) return;
    const m = history.redo();
    if (!m) return;
    play(m);
    report();
  };

  const panel = createPanel(ctx.panelEl, {
    onTurn: turn,
    onHover: (part) => {
      hover = part;
    },
    onScramble: () => {
      if (loading || preparing) return;
      hover = null;
      // From solved, so that the listed turns alone make the position.
      history.clear();
      state = PyraminxState.solved();
      animator?.reset(state.clone());
      scrambleList = null;
      scrambling = 0;
      preparing = true;
      report();
      scrambler.request((moves) => {
        preparing = false;
        scrambleList = moves.map(formatMove);
        scrambling = moves.length;
        for (const m of moves) {
          state.apply(m);
          animator?.enqueue(m, TIMING.scrambleMoveMs / speedFactor, true);
        }
        report();
      });
    },
    onReset: () => {
      if (loading) return;
      scrambler.cancel();
      preparing = false;
      history.clear();
      scrambleList = null;
      scrambling = 0;
      state = PyraminxState.solved();
      animator?.reset(state.clone());
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      if (preparing || scrambling) return 'Wait for the scramble to finish.';
      let moves: Move[];
      try {
        moves = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      for (const m of moves) {
        history.push(m);
        play(m);
      }
      report();
      return null;
    }),
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => {
      showLabels = on;
      labels?.setVisible(on);
    },
    onSpeed: (f) => {
      speedFactor = f;
    },
  });

  report();

  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
      return;
    }
    if (e.altKey || e.repeat) return;
    const layer = LAYER_KEYS.indexOf(e.code);
    const v = layer >= 0 ? layer : TIP_KEYS.indexOf(e.code);
    if (v < 0) return;
    e.preventDefault();
    turn({ v, tip: layer < 0, k: e.shiftKey ? -1 : 1 });
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const part = picker.partUnder(x, y);
      if (part) turn({ ...part, k: alt ? -1 : 1 });
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || !picker || animator.busy || e.pointerType === 'touch') return;
    hover = picker.partUnder(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  // Built after a frame, so the panel and the stage are on screen first.
  requestAnimationFrame(() => {
    const built = buildVisuals();
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new PyraminxAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new PyraminxPicker(stage, built.root);
    labels = new VertexLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      pyraminx: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        vertices: VERTEX_NAMES,
        stage,
        visuals,
      },
    });
  });

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const active = animator.busy ? null : hover;
    const members = active === null ? [] : animator.visualState.members(active);
    labels?.setActive(active?.v ?? null);
    const key = members.join();
    if (key === lit) return;
    lit = key;
    const on = new Set(members);
    for (const v of visuals) setHighlight(v, on.has(v.piece) ? 'moving' : 'none');
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    labels?.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
