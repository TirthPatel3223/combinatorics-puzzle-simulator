import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { MIDDLE_LEFT } from './geometry';
import { checkSequence, formatMove, mergeMoves, parseSequence } from './notation';
import { Square1Animator, movingPieces } from './render/animator';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { Square1Picker } from './render/picking';
import type { Scramble } from './scramble';
import { Scrambler } from './scrambler';
import { BOTTOM, type Layer, type Move, SLASH, Square1State, TOP, invertMove, turn } from './state';
import { type Square1View, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<Square1View, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 34, elevation: 30 },
  top: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 89 },
  front: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  back: { rows: IDENTITY_ROWS, azimuth: 180, elevation: 0 },
  bottom: { rows: IDENTITY_ROWS, azimuth: 0, elevation: -89 },
};

/** Interactive 3D simulator of the Square-1. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = Square1State.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scramble: Scramble | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  /** Counts scramble requests, so that Reset can drop one still being made. */
  let request = 0;
  let preparing = false;
  let speedFactor = 1;
  /** What a panel button or the pointer is about to move. */
  let hover: 'slash' | Layer | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const scrambler = new Scrambler();

  let visuals: readonly PieceVisual[] = [];
  let animator: Square1Animator | null = null;
  let picker: Square1Picker | null = null;
  let loading = true;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(),
      cubeShape: state.isCubeShape(),
      outOfPlace: state.piecesOutOfPlace(),
      middleFlipped: state.flipped,
      canSlash: state.canSlash(),
      moves: mergeMoves(history.moves).map(formatMove),
      redoable: history.redoable.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scramble ? scramble.moves.map(formatMove) : null,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
      preparing,
    });

  const play = (move: Move) => {
    state.apply(move);
    animator?.enqueue(move, TIMING.turnMs / speedFactor);
  };

  // Moves wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || preparing || scrambling > 0;

  let tipTimer = 0;
  const showTip = (text: string, x: number, y: number) => {
    const r = ctx.stageEl.getBoundingClientRect();
    ctx.tipEl.textContent = text;
    ctx.tipEl.hidden = false;
    ctx.tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
    clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => (ctx.tipEl.hidden = true), 2500);
  };
  const hideTip = () => (ctx.tipEl.hidden = true);

  /** Make a move of the player's own, if the slice allows it. */
  const make = (move: Move) => {
    if (blocked() || (move.kind === 'slash' && !state.canSlash())) return false;
    history.push(move);
    play(move);
    report();
    return true;
  };
  const turnLayer = (layer: Layer, steps: number) =>
    make(layer === TOP ? turn(steps, 0) : turn(0, steps));
  const toCut = (layer: Layer, dir: 1 | -1) => turnLayer(layer, state.nextCut(layer, dir));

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
    request++;
    preparing = false;
    history.clear();
    scramble = null;
    scrambling = 0;
    state = Square1State.solved();
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, {
    onSlash: () => make(SLASH),
    onCut: toCut,
    onStep: turnLayer,
    onHover: (m) => {
      hover = m;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      hideTip();
      // From solved, so that the listed moves alone make the position.
      clear();
      preparing = true;
      const mine = request;
      scrambler.request((made) => {
        if (mine !== request) return;
        preparing = false;
        scramble = made;
        scrambling = made.moves.length;
        for (const m of made.moves) {
          state.apply(m);
          animator?.enqueue(m, TIMING.scrambleMoveMs / speedFactor);
        }
        report();
      });
      report();
    },
    onReset: () => {
      if (loading) return;
      clear();
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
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
    },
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
    // Not "/", which opens the puzzle library everywhere on the site.
    if (key === 's') make(SLASH);
    else if (key === 'u') toCut(TOP, dir);
    else if (key === 'd') toCut(BOTTOM, dir);
    else if (key === 'e') turnLayer(TOP, dir);
    else if (key === 'c') turnLayer(BOTTOM, dir);
    else return;
    e.preventDefault();
  });

  /** What clicking a piece does: turn the layer it is in, or slice if it is part of the middle. */
  const actionOf = (piece: number): 'slash' | Layer => {
    if (piece >= MIDDLE_LEFT) return 'slash';
    return animator!.visualState.top.includes(piece) ? TOP : BOTTOM;
  };

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (blocked() || !picker || animator!.busy) return;
      const piece = picker.pieceUnder(x, y);
      if (piece === null) return;
      const action = actionOf(piece);
      if (action !== 'slash') toCut(action, alt ? -1 : 1);
      else if (!make(SLASH)) showTip('Blocked: a corner lies across the slice', x, y);
    },
    onGestureStart: () => {
      hover = null;
      hideTip();
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (blocked() || !picker || animator!.busy || e.pointerType === 'touch') return;
    const piece = picker.pieceUnder(e.clientX, e.clientY);
    hover = piece === null ? null : actionOf(piece);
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
    animator = new Square1Animator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new Square1Picker(stage, built.root);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      square1: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy || preparing;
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
    if (!animator.busy && hover !== null) {
      if (hover === 'slash') on = shown.canSlash() ? movingPieces(shown, SLASH) : [];
      else on = [...new Set(shown.ring(hover))];
    }
    const key = on.join();
    if (key === lit) return;
    lit = key;
    const members = new Set(on);
    for (const v of visuals) setHighlight(v, members.has(v.piece));
  };

  const tick = (now: number) => {
    animator?.update(now);
    updateHighlights();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
