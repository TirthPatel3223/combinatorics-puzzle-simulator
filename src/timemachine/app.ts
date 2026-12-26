import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { FACE_LETTERS, type Face } from './geometry';
import { formatMove, mergeMoves, parseSequence } from './notation';
import { TimeMachineAnimator, movingVisuals } from './render/animator';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { TimeMachinePicker } from './render/picking';
import { generateScramble } from './scramble';
import { type Move, TimeMachineState, dial, invertMove, turn } from './state';
import { type TimeMachineView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<TimeMachineView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 34, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

const durationOf = (m: Move) => (m.kind === 'dial' ? TIMING.dialMs : TIMING.turnMs);

/** Interactive 3D simulator of the stickered 2x2 Time Machine. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = TimeMachineState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scramble: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  /** What a panel button is about to move. */
  let hover: Move | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: TimeMachineAnimator | null = null;
  let picker: TimeMachinePicker | null = null;
  let loading = true;

  const report = () => {
    const g = state.corners[0];
    panel.update({
      loading,
      solved: state.isSolved(),
      bodySolved: state.bodySolved(),
      wrongWheel: state.wrongWheel(g),
      outOfOrder: state.misplaced(g),
      moves: mergeMoves(history.listed).map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });
  };

  const play = (move: Move, ms: number = durationOf(move)) => {
    state.apply(move);
    animator?.enqueue(move, ms / speedFactor);
  };

  // Moves wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || scrambling > 0;

  /** Make a move of the player's own. */
  const make = (move: Move) => {
    if (blocked()) return false;
    history.push(move);
    play(move);
    report();
    return true;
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

  /** Back to solved, dropping any scramble. */
  const clear = () => {
    history.clear();
    scramble = null;
    scrambling = 0;
    state = TimeMachineState.solved();
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, {
    onMove: make,
    onHover: (m) => {
      hover = m;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      // From solved, so that the listed moves alone make the position. Every one of them is played.
      clear();
      const { moves } = generateScramble();
      scramble = moves.map(formatMove);
      scrambling = moves.length;
      for (const m of moves) play(m, TIMING.scrambleMoveMs);
      report();
    },
    onReset: () => {
      if (loading) return;
      clear();
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      if (blocked()) return 'Wait for the scramble to finish.';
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
    const face = FACE_LETTERS.findIndex((l) => l.toLowerCase() === key);
    const digit = '123456'.indexOf(e.code.startsWith('Digit') ? e.code.slice(5) : key);
    if (face >= 0) make(turn(face as Face, e.shiftKey ? 3 : 1));
    else if (digit >= 0) make(dial(digit as Face, e.shiftKey ? -1 : 1));
    else return;
    e.preventDefault();
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (blocked() || !picker || animator!.busy) return;
      const hit = picker.pick(x, y);
      if (!hit) return;
      if (hit.kind === 'ring') {
        // A number: turn its dial.
        make(dial(animator!.visualState.faceOf(hit.id), alt ? -1 : 1));
        return;
      }
      // The plastic: turn the layer of the face that was clicked, the one the point is furthest out along.
      const p = hit.point;
      const ax = [Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)];
      const k = ax.indexOf(Math.max(...ax));
      const sign = [p.x, p.y, p.z][k] >= 0 ? 0 : 1;
      const face = ([[4, 5], [0, 1], [2, 3]][k][sign]) as Face;
      make(turn(face, alt ? 3 : 1));
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  // Built after a frame, so the panel and the stage are on screen first.
  requestAnimationFrame(() => {
    const built = buildVisuals();
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new TimeMachineAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new TimeMachinePicker(stage, built.root);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      timeMachine: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        get key() {
          return state.key();
        },
        get shownKey() {
          return animator!.visualState.key();
        },
        get moves() {
          return history.moves.map(formatMove);
        },
        get scramble() {
          return scramble?.join(' ') ?? null;
        },
        stage,
        visuals,
      },
    });
  });

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const shown = animator.visualState;
    const on = !animator.busy && hover !== null ? movingVisuals(shown, hover) : [];
    const key = on.join();
    if (key === lit) return;
    lit = key;
    const members = new Set(on);
    visuals.forEach((v, i) => setHighlight(v, members.has(i)));
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
