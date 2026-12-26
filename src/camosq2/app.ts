import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { checkSequence, formatMove, mergeMoves, parseSequence } from './notation';
import { CamoAnimator, groupMoves, movingPieces } from './render/animator';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { CamoPicker, type Target } from './render/picking';
import { generateScramble } from './scramble';
import { CamoState, FACES, type FaceName, type Move, RINGS, half, invertMove, ringTurn } from './state';
import { type CamoView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<CamoView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 34, elevation: 30 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Interactive 3D simulator of the Ji Camouflage 2×2×6 SQ2. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = CamoState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scramble: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  /** What a panel button or the pointer is about to move. */
  let hover: Move | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: CamoAnimator | null = null;
  let picker: CamoPicker | null = null;
  let loading = true;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(),
      cuboid: state.isCuboid(),
      free: state.freeFaces(),
      moves: mergeMoves(history.listed).map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });

  /** Long ring turns take longer than short ones. */
  const duration = (moves: readonly Move[]) =>
    Math.max(...moves.map((m) => (m.kind === 'half' ? TIMING.turnMs : TIMING.ringMs + TIMING.ringStepMs * (Math.abs(m.steps) - 1)))) / speedFactor;
  const play = (move: Move) => {
    state.apply(move);
    animator?.enqueue([move], duration([move]));
  };

  // Moves wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || scrambling > 0;

  /** Make a move of the player's own, if the ring it needs is whole. */
  const make = (move: Move) => {
    if (blocked() || !state.canMove(move)) return;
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

  /** Back to solved, dropping any scramble. */
  const clear = () => {
    history.clear();
    scramble = null;
    scrambling = 0;
    state = CamoState.solved();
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
      // From solved, so that the listed moves alone make the position.
      clear();
      const made = generateScramble();
      scramble = made.moves.map(formatMove);
      scrambling = made.moves.length;
      const stages = [
        { moves: made.moves.slice(0, made.lastStage), pace: TIMING.scramble },
        { moves: made.moves.slice(made.lastStage), pace: TIMING.jumble },
      ];
      for (const { moves, pace } of stages) {
        for (const group of groupMoves(moves)) {
          for (const m of group) state.apply(m);
          animator?.enqueue(group, duration(group) * pace);
        }
      }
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
        checkSequence(state, moves);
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
    const dir = e.shiftKey ? -1 : 1;
    // Shift changes what the number keys type, so those go by their place on the keyboard.
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
    const face = FACES.find((f) => f.toLowerCase() === key);
    if (digit) {
      const rings = state.freeFaces().flatMap((f, i) => (i ? [...RINGS].reverse() : RINGS).map((r) => [f, r] as const));
      const at = rings[Number(digit) - 1];
      if (!at) return;
      make(ringTurn(at[0], at[1], dir));
    } else if (face) make(half(face, dir));
    else return;
    e.preventDefault();
  });

  const moveOf = (t: Target, dir: 1 | -1): Move => (t.ring ? ringTurn(t.face, t.ring, dir) : half(t.face as FaceName, dir));

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (blocked() || !picker || animator!.busy) return;
      const target = picker.pick(x, y, animator!.visualState);
      if (target) make(moveOf(target, alt ? -1 : 1));
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (blocked() || !picker || animator!.busy || e.pointerType === 'touch') return;
    const target = picker.pick(e.clientX, e.clientY, animator!.visualState);
    hover = target && moveOf(target, 1);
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
    animator = new CamoAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new CamoPicker(stage, built.root);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      camosq2: {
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
        stage,
        visuals,
      },
    });
  });

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const shown = animator.visualState;
    let on: number[] = [];
    if (!animator.busy && hover && shown.canMove(hover)) on = movingPieces(shown, hover);
    const key = on.join();
    if (key === lit) return;
    lit = key;
    const members = new Set(on);
    for (const v of visuals) setHighlight(v, members.has(v.piece));
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
