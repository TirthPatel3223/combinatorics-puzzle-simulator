import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { FaceLabels } from '../megaminx/render/labels';
import { MegaminxPicker as FacePicker } from '../megaminx/render/picking';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { FACE_NAMES } from './geometry';
import { formatMove, formatSequence, parseSequence } from './notation';
import { SunminxAnimator } from './render/animator';
import { type Highlight, type Visuals, buildVisuals } from './render/meshes';
import { Scrambler } from './scrambler';
import { type Move, SunminxState, invertMove } from './state';
import { type Step, type SunminxView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
/** The same three views of the dodecahedron as the Megaminx. */
const VIEWS: Readonly<Record<SunminxView, ViewPreset>> = {
  // Looking at the vertex where U, F and R meet.
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
  // Straight at the F face.
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(Math.atan(0.5)) },
  // Looking at the edge between F and R.
  edge: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(0.8944 / 1.7013)) },
};

/** Keys 1-9, 0, -, = turn the twelve faces in the order of the buttons. */
const FACE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

/** Moves per line of the listed scramble. */
const PER_LINE = 6;

/** Interactive 3D simulator of the MF8 Sunminx. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = SunminxState.solved();
  const history = new MoveHistory<Move>(invertMove);
  const scrambler = new Scrambler();
  let step: Step = 2;
  let scrambleText: string | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  /** A scramble has been asked for and not yet arrived. */
  let waiting = false;
  let speedFactor = 1;
  let hover: number | null = null;
  /** Counts changes of the position, so that highlights are redone. */
  let version = 0;
  /** Pieces shown in red after a blocked turn. */
  let blockedFlash: { pieces: readonly number[]; until: number } | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: Visuals | null = null;
  let animator: SunminxAnimator | null = null;
  let picker: FacePicker | null = null;
  let labels: FaceLabels | null = null;
  let showLabels = false;

  const loading = () => visuals === null;
  // Turns wait until a scramble has finished playing (Reset and Scramble still work).
  const busyScrambling = () => loading() || waiting || scrambling > 0;
  const duration = (move: Move) => (TIMING.turnMs * (0.6 + 0.2 * Math.abs(move.k))) / speedFactor;

  const report = () => {
    const blocked = loading() || scrambling ? [] : FACE_NAMES.map((_, f) => f).filter((f) => !state.canTurn(f));
    panel.update({
      loading: loading(),
      solved: state.isSolved(),
      wrongStickers: state.wrongStickers(),
      dodecahedron: state.isDodecahedron(),
      blocked,
      moves: history.moves.map(formatMove),
      redoable: history.redoable.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleText,
      scrambling: scrambling ? { done: scrambling - (animator?.remaining ?? 0), total: scrambling } : null,
    });
    if (waiting) panel.note('Scrambling…');
  };

  /** Turn a face if it can turn: apply, animate, and return true. */
  const play = (move: Move): boolean => {
    const moving = state.apply(move);
    if (!moving) return false;
    version++;
    animator?.enqueue(move, moving, duration(move));
    return true;
  };

  const flashBlocked = (face: number) => {
    const pieces = state.checkTurn(face).straddlers;
    blockedFlash = { pieces, until: performance.now() + 1100 };
    panel.note(`${FACE_NAMES[face]} is blocked: ${pieces.length} piece${pieces.length === 1 ? '' : 's'} across its cut`);
  };

  const turn = (move: Move) => {
    if (busyScrambling()) return;
    if (!play(move)) {
      flashBlocked(move.face);
      return;
    }
    blockedFlash = null;
    history.push(move);
    report();
  };
  const turnFace = (face: number, direction: 1 | -1) => turn({ face, k: direction * step });

  // Undoing a legal turn is always legal: the same pieces make up the layer.
  const undo = () => {
    if (busyScrambling()) return;
    const m = history.undo();
    if (!m) return;
    play(m);
    report();
  };
  const redo = () => {
    if (busyScrambling()) return;
    const m = history.redo();
    if (!m) return;
    play(m);
    report();
  };

  const toSolved = () => {
    scrambler.cancel();
    waiting = false;
    scrambling = 0;
    scrambleText = null;
    blockedFlash = null;
    history.clear();
    state = SunminxState.solved();
    version++;
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, {
    onTurn: turnFace,
    onHover: (face) => {
      hover = face;
    },
    onStep: (s) => {
      step = s;
    },
    onScramble: () => {
      if (loading()) return;
      // From solved, so that the listed turns alone make the position.
      toSolved();
      hover = null;
      waiting = true;
      report();
      scrambler.request((steps) => {
        waiting = false;
        const moves = steps.map((s) => s.move);
        const lines: string[] = [];
        for (let i = 0; i < moves.length; i += PER_LINE) lines.push(formatSequence(moves.slice(i, i + PER_LINE)));
        scrambleText = lines.join('\n');
        scrambling = steps.length;
        for (const s of steps) {
          state.carry(s.move, s.moving);
          animator?.enqueue(s.move, s.moving, TIMING.scrambleMoveMs / speedFactor, true);
        }
        version++;
        report();
      });
    },
    onReset: () => {
      if (loading()) return;
      toSolved();
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (loading()) return 'Still building geometry…';
      if (busyScrambling()) return 'Wait for the scramble to finish.';
      let moves: Move[];
      try {
        moves = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      if (!moves.length) return 'Enter moves first, e.g. R+ U R-.';
      // Check the whole sequence before playing any of it.
      const trial = state.clone();
      for (let i = 0; i < moves.length; i++) {
        if (!trial.apply(moves[i])) return `Blocked at move ${i + 1} (${formatMove(moves[i])}): a piece lies across the cut.`;
      }
      for (const m of moves) {
        play(m);
        history.push(m);
      }
      report();
      return null;
    },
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
    if (key === 'm') {
      e.preventDefault();
      step = step === 1 ? 2 : 1;
      panel.setStep(step);
      return;
    }
    const face = FACE_KEYS.indexOf(e.code);
    if (face < 0) return;
    e.preventDefault();
    turnFace(face, e.shiftKey ? -1 : 1);
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      const part = picker?.partUnder(x, y);
      if (part) turnFace(part.face, alt ? -1 : 1);
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (!picker || animator?.busy || e.pointerType === 'touch') return;
    hover = picker.partUnder(e.clientX, e.clientY)?.face ?? null;
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  // Highlights: the layer under the pointer, or the pieces blocking the last turn tried.
  let lit = '';
  const shown = new Map<number, Highlight>();
  const updateHighlights = (now: number) => {
    if (!visuals || !animator) return;
    if (blockedFlash && now > blockedFlash.until) {
      blockedFlash = null;
      report();
    }
    const face = animator.busy || busyScrambling() ? null : hover;
    labels?.setActive(face);
    const key = blockedFlash
      ? `b${blockedFlash.until}`
      : face === null
        ? ''
        : `${face}:${version}`;
    if (key === lit) return;
    lit = key;
    const next = new Map<number, Highlight>();
    if (blockedFlash) for (const id of blockedFlash.pieces) next.set(id, 'blocking');
    else if (face !== null) {
      const check = state.checkTurn(face);
      for (const id of check.ok ? check.moving : check.straddlers) next.set(id, check.ok ? 'moving' : 'blocking');
    }
    for (const id of shown.keys()) if (!next.has(id)) visuals.setHighlight(id, 'none');
    for (const [id, h] of next) visuals.setHighlight(id, h);
    shown.clear();
    for (const [id, h] of next) shown.set(id, h);
  };

  const tick = (now: number) => {
    animator?.update(now);
    updateHighlights(now);
    labels?.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  void loadManifoldKernel(wasmUrl).then((wasm) => {
    const built = buildVisuals(wasm);
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    visuals = built;
    animator = new SunminxAnimator(built.pieces, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new FacePicker(stage, built.root);
    labels = new FaceLabels(built.root);
    labels.setVisible(showLabels);
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      sunminx: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        stage,
        visuals: built,
      },
    });
  });
}
