import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { SCENE_SCALE, TIMING } from './config';
import { createNotation } from './notation';
import { SunAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { type Highlight, type Visuals, buildShapes, buildVisuals } from './render/meshes';
import { FacePicker } from './render/picking';
import { Scrambler } from './scrambler';
import type { ModelId, ViewSpec } from './spec';
import { loadSpec } from './specs';
import { type Model, type Move, SunState, createModel, invertMove } from './state';
import { type Step, createPanel } from './ui/panel';

/** Camera preset that looks along `toward`. */
export function viewPreset(v: ViewSpec): ViewPreset {
  const z = normalize(v.toward);
  const y = normalize(sub(v.up, scale(z, dot(v.up, z))));
  return { rows: [[...cross(y, z)], [...y], [...z]], azimuth: 0, elevation: 0 };
}

/** Keys 1-9, 0, -, = turn the twelve faces in the order of the buttons. */
const FACE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

const STEPS: readonly Step[] = [1, 2, 5];

/** Interactive 3D simulator of the Sunminx's three relatives. */
export function start(ctx: AppContext, model: ModelId): void {
  void loadSpec(model).then((spec) => run(ctx, createModel(spec)));
}

function run(ctx: AppContext, model: Model): void {
  const { spec, geometry } = model;
  document.title = `${spec.name} · 3D simulator`;
  const names = spec.faces.map((f) => f.name);
  const { formatMove, parseSequence } = createNotation(names);

  let state = SunState.solved(model);
  const history = new MoveHistory<Move>(invertMove);
  const scrambler = new Scrambler(model);
  let step: Step = 2;
  let scrambleList: readonly string[] | null = null;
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

  const stage = createStage(
    ctx.stageEl,
    { corner: viewPreset(spec.views.corner), face: viewPreset(spec.views.face), edge: viewPreset(spec.views.edge) },
    'corner',
  );

  let visuals: Visuals | null = null;
  let animator: SunAnimator | null = null;
  let picker: FacePicker | null = null;
  let labels: FaceLabels | null = null;
  let showLabels = false;

  const loading = () => visuals === null;
  // Turns wait until a scramble has finished playing (Reset and Scramble still work).
  const busyScrambling = () => loading() || waiting || scrambling > 0;
  const duration = (move: Move) => (TIMING.turnMs * (0.6 + 0.2 * Math.abs(move.k))) / speedFactor;

  const report = () => {
    const blocked = loading() || scrambling ? [] : names.map((_, f) => f).filter((f) => !state.canTurn(f));
    panel.update({
      loading: loading(),
      solved: state.isSolved(),
      wrongStickers: state.wrongStickers(),
      inShape: state.inShape(),
      blocked,
      moves: history.listed.map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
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
    panel.note(`${names[face]} is blocked: ${pieces.length} piece${pieces.length === 1 ? '' : 's'} across its cut`);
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
    scrambleList = null;
    blockedFlash = null;
    history.clear();
    state = SunState.solved(model);
    version++;
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, model, {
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
        scrambleList = moves.map(formatMove);
        scrambling = steps.length;
        for (const s of steps) {
          history.push(s.move); // so that undoing them all solves it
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
    onAlgorithm: (text) => history.apply(() => {
      if (loading()) return 'Still building geometry…';
      if (busyScrambling()) return 'Wait for the scramble to finish.';
      let moves: Move[];
      try {
        moves = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      if (!moves.length) return 'Enter moves first, e.g. ' + spec.examples[0].text + '.';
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
    if (key === 'm') {
      e.preventDefault();
      step = STEPS[(STEPS.indexOf(step) + 1) % STEPS.length];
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
      const face = picker?.faceUnder(x, y) ?? null;
      if (face !== null) turnFace(face, alt ? -1 : 1);
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (!picker || animator?.busy || e.pointerType === 'touch') return;
    hover = picker.faceUnder(e.clientX, e.clientY);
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
    if (animator) pace.run(animator, now);
    updateHighlights(now);
    labels?.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  void baked('sunfamily', model.spec.id, async () => buildShapes(await loadManifoldKernel(wasmUrl))).then((shapes) => {
    const built = buildVisuals(shapes, model);
    const mean = geometry.faces.reduce((s, f) => s + f.distance, 0) / geometry.faces.length;
    built.root.scale.setScalar(SCENE_SCALE / mean);
    stage.root.add(built.root);
    visuals = built;
    animator = new SunAnimator(built.pieces, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new FacePicker(stage, built.root, geometry.faces);
    labels = new FaceLabels(built.root, geometry.faces);
    labels.setVisible(showLabels);
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      sunfamily: {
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
