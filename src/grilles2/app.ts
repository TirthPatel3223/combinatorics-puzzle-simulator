import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { CORNERS, type Move, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import { GrillesAnimator } from './render/animator';
import { CornerLabels } from './render/labels';
import { type PieceVisual, buildVisuals, loadShapes, setHighlight } from './render/meshes';
import { GrillesPicker } from './render/picking';
import { scrambleSteps } from './scramble';
import { GrillesState } from './state';
import { type GrillesView, type ScrambleRun, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<GrillesView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: 30 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Keys for the six face turns (Shift turns the other way). */
const FACE_KEYS: Readonly<Record<string, 'U' | 'D' | 'F' | 'B' | 'R' | 'L'>> = {
  u: 'U',
  d: 'D',
  f: 'F',
  b: 'B',
  r: 'R',
  l: 'L',
};

/** Interactive 3D simulator of MF8 Grilles 2. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = GrillesState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scramble: ScrambleRun[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: Move | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: GrillesAnimator | null = null;
  let picker: GrillesPicker | null = null;
  let labels: CornerLabels | null = null;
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
      scramble,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });

  const play = (move: Move) => {
    state.apply(move);
    animator?.enqueue(move, duration());
  };

  // Turns wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || scrambling > 0;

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
    onHover: (move) => {
      hover = move;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      // From solved, so that the listed turns alone make the position.
      const steps = scrambleSteps();
      const moves = steps.flatMap((s) => s.moves);
      history.clear();
      state = GrillesState.solved();
      animator?.reset(state.clone());
      scramble = steps.map((s) => ({ algorithm: s.algorithm, moves: s.moves.map(formatMove) }));
      scrambling = moves.length;
      for (const m of moves) {
        state.apply(m);
        animator?.enqueue(m, TIMING.scrambleMoveMs / speedFactor, true);
      }
      report();
    },
    onReset: () => {
      if (loading) return;
      history.clear();
      scramble = null;
      scrambling = 0;
      state = GrillesState.solved();
      animator?.reset(state.clone());
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      if (scrambling) return 'Wait for the scramble to finish.';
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
    // U D F B R L turn a face; 1–8 turn a corner deep. Shift turns the other way.
    const face = FACE_KEYS[key];
    if (face) {
      e.preventDefault();
      turn({ kind: 'face', face, dir: e.shiftKey ? -1 : 1 });
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    if (digit) {
      e.preventDefault();
      turn({ kind: 'corner', corner: Number(digit[1]) - 1, depth: 'deep', dir: e.shiftKey ? -1 : 1 });
    }
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const move = picker.partUnder(x, y, animator.visualState);
      if (move) turn({ ...move, dir: alt ? -1 : 1 } as Move);
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || !picker || animator.busy || e.pointerType === 'touch') return;
    hover = picker.partUnder(e.clientX, e.clientY, animator.visualState);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  void loadShapes().then((shapes) => {
    const built = buildVisuals(shapes);
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new GrillesAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new GrillesPicker(stage, built.root);
    labels = new CornerLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      grilles2: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        corners: CORNERS.map((c) => c.name),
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
    labels?.setActive(active?.kind === 'corner' ? active.corner : null);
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
