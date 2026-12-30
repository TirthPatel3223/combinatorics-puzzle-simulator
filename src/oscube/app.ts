import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { formatMove, mergeMoves, parseSequence } from './notation';
import { OsCubeAnimator } from './render/animator';
import { type Visuals, buildVisuals, setHighlight } from './render/meshes';
import { OsCubePicker } from './render/picking';
import { generateScramble } from './scramble';
import { FACE_LETTERS, type Face, type Move, OsCubeState, invertMove, turn } from './state';
import { type OsCubeView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<OsCubeView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 34, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Interactive 3D simulator of the OS Cube. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = OsCubeState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scramble: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  /** What a panel button is about to move. */
  let hover: Move | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: Visuals | null = null;
  let poles = false;
  let animator: OsCubeAnimator | null = null;
  let picker: OsCubePicker | null = null;
  let loading = true;

  const report = () => {
    panel.update({
      loading,
      raised: state.raisedCount(),
      coloursMatch: state.coloursMatch(),
      moves: mergeMoves(history.listed).map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });
  };

  const play = (move: Move, ms: number = TIMING.turnMs) => {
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
    state = OsCubeState.solved();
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
      const moves = generateScramble();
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
    onPoles: (on) => {
      poles = on;
      visuals?.showPoles(on);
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
    if (face < 0) return;
    make(turn(face as Face, e.shiftKey ? 3 : 1));
    e.preventDefault();
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (blocked() || !picker || animator!.busy) return;
      const face = picker.pick(x, y);
      if (face !== null) make(turn(face, alt ? 3 : 1));
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  // Built after a frame, so the panel and the stage are on screen first.
  requestAnimationFrame(() => {
    visuals = buildVisuals(state.poles);
    visuals.showPoles(poles);
    visuals.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(visuals.root);
    animator = new OsCubeAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new OsCubePicker(stage, visuals.root);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      osCube: {
        get solved() {
          return state.isFlat();
        },
        get raised() {
          return state.raisedCount();
        },
        get shownRaised() {
          return animator!.visualState.raisedCount();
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
    if (!animator || !visuals) return;
    const on = !animator.busy && hover !== null ? animator.visualState.layer(hover.face) : [];
    const key = on.join();
    if (key === lit) return;
    lit = key;
    visuals.corners.forEach((c, i) => setHighlight(c, on.includes(i)));
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
