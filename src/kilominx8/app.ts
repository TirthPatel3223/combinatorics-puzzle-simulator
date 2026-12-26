import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { FACE_NAMES, type Move, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import { Kilominx8Animator } from './render/animator';
import { buildShapes } from './render/csg';
import { FaceLabels } from './render/labels';
import { Kilominx8Visuals } from './render/meshes';
import { Kilominx8Picker } from './render/picking';
import type { Part } from './pick';
import { scrambleLines } from './scramble';
import { Kilominx8State } from './state';
import { type Kilominx8View, LAYER, type LayerMode, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
const E = Math.atan(0.5);
const VIEWS: Readonly<Record<Kilominx8View, ViewPreset>> = {
  // Looking at the vertex where U, F and R meet.
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
  // Straight at the F face (its normal is tilted up from the horizon by atan(1/2)).
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(E) },
  // Looking at the edge between F and R.
  edge: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(0.8944 / 1.7013)) },
};

/** Keys 1-9, 0, -, = turn the twelve faces in the order of the buttons. */
const FACE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

/** Keys Q, W, E, R pick which layer the face keys and clicks turn. */
const LAYER_KEYS: Readonly<Record<string, LayerMode>> = { KeyQ: 'face', KeyW: 'slice', KeyE: 'third', KeyR: 'fourth' };

/** Interactive 3D simulator of the 8×8 Kilominx. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = Kilominx8State.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: Part | null = null;
  let layer: LayerMode = 'face';

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: Kilominx8Visuals | null = null;
  let animator: Kilominx8Animator | null = null;
  let picker: Kilominx8Picker | null = null;
  let labels: FaceLabels | null = null;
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
    onHover: (part) => {
      hover = part;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      // From solved, so that the listed turns alone make the position.
      const lines = scrambleLines();
      const moves = lines.flat();
      history.clear();
      state = Kilominx8State.solved();
      animator?.reset(state.clone());
      scrambleList = moves.map(formatMove);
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
      scrambleList = null;
      scrambling = 0;
      state = Kilominx8State.solved();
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
    onLayer: (m) => setLayer(m),
    onLabels: (on) => {
      showLabels = on;
      labels?.setVisible(on);
    },
    onSpeed: (f) => {
      speedFactor = f;
    },
  });

  const setLayer = (m: LayerMode) => {
    layer = m;
    panel.setLayer(m);
  };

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
    if (LAYER_KEYS[e.code]) {
      e.preventDefault();
      setLayer(LAYER_KEYS[e.code]);
      return;
    }
    const face = FACE_KEYS.indexOf(e.code);
    if (face < 0) return;
    e.preventDefault();
    turn({ face, k: e.shiftKey ? -1 : 1, layer: LAYER[layer] });
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const part = picker.partUnder(x, y);
      if (part) turn({ face: part.face, k: alt ? -1 : 1, layer: LAYER[layer] });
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
  const build = async () => {
    visuals = new Kilominx8Visuals(await baked('kilominx8', 'kilominx-8x8', async () => buildShapes(await loadManifoldKernel(wasmUrl))));
    visuals.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(visuals.root);
    animator = new Kilominx8Animator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new Kilominx8Picker(stage, visuals.root);
    labels = new FaceLabels(visuals.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      kilominx8: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        get wrongStickers() {
          return state.wrongStickers();
        },
        faces: FACE_NAMES,
        stage,
      },
    });
  };
  requestAnimationFrame(() => setTimeout(() => void build(), 0));

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const active = animator.busy ? null : hover;
    const members = active === null ? [] : animator.visualState.members({ face: active.face, layer: LAYER[layer] });
    labels?.setActive(active?.face ?? null);
    const key = `${layer}:${members.join()}`;
    if (key === lit) return;
    lit = key;
    visuals!.highlight(members);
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
