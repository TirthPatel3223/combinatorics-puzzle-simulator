import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { FaceLabels } from '../gigaminx/render/labels';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { FACES, FACE_NAMES, type Move, invertMove, moveAngle } from './geometry';
import { formatMove, parseSequence } from './notation';
import { VoidMasterPentAnimator } from './render/animator';
import { type PieceVisual, buildShapes, buildVisuals, setCaps, setHighlight } from './render/meshes';
import { VoidMasterPentPicker } from './render/picking';
import type { Part } from './pick';
import { scrambleMoves } from './scramble';
import { VoidMasterPentState } from './state';
import { type VoidMasterPentView, LAYER, type LayerMode, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
const E = Math.atan(0.5);
const VIEWS: Readonly<Record<VoidMasterPentView, ViewPreset>> = {
  // Looking at the vertex where U, F and R meet.
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
  // Straight at the F face (its normal is tilted up from the horizon by atan(1/2)).
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(E) },
  // Looking at the edge between F and R.
  edge: { rows: IDENTITY_ROWS, azimuth: 36, elevation: deg(Math.asin(0.8944 / 1.7013)) },
};

/** Keys 1-9, 0, -, = turn the twelve faces in the order of the buttons. */
const FACE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

/** Keys Q, W pick which layer the face keys and clicks turn. */
const LAYER_KEYS: Readonly<Record<string, LayerMode>> = { KeyQ: 'face', KeyW: 'slice' };

/** Interactive 3D simulator of the MF8 Void Master Pentultimate. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = VoidMasterPentState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: Part | null = null;
  let layer: LayerMode = 'face';

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: VoidMasterPentAnimator | null = null;
  let picker: VoidMasterPentPicker | null = null;
  let labels: FaceLabels | null = null;
  let showLabels = false;
  let caps = false;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(caps),
      wrongStickers: state.wrongStickers(caps),
      caps,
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
      const moves = scrambleMoves();
      history.clear();
      state = VoidMasterPentState.solved();
      animator?.reset(state.clone());
      scrambleList = moves.map(formatMove);
      scrambling = moves.length;
      for (const m of moves) {
        history.push(m); // so that undoing them all solves it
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
      state = VoidMasterPentState.solved();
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
    onCaps: (on) => {
      caps = on;
      setCaps(visuals, on);
      report();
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

  // The mesh kernel is WebAssembly: the panel and the stage are on screen while it loads.
  void baked('voidmasterpent', 'mf8-void-master-pentultimate', async () => buildShapes(await loadManifoldKernel(wasmUrl))).then((shapes) => {
    const built = buildVisuals(shapes);
    visuals = built.visuals;
    setCaps(visuals, caps);
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new VoidMasterPentAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      panel.scrambleStep();
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new VoidMasterPentPicker(stage, built.root);
    labels = new FaceLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      voidmasterpent: {
        get solved() {
          return state.isSolved(caps);
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        get wrongStickers() {
          return state.wrongStickers(caps);
        },
        faces: FACE_NAMES,
        /** Show a turn part of the way, for screenshots: it is undone by the next reset or turn. */
        hold: (text: string, fraction: number) => {
          for (const move of parseSequence(text)) {
            const n = FACES[move.face].n;
            const axis = stage.root.position.clone().set(n[0], n[1], n[2]);
            const spin = visuals[0].group.quaternion.clone().setFromAxisAngle(axis, moveAngle(move) * fraction);
            for (const i of state.members(move)) visuals[i].group.quaternion.premultiply(spin);
          }
        },
        stage,
        visuals,
      },
    });
  });

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const active = animator.busy ? null : hover;
    const members = active === null ? [] : animator.visualState.members({ face: active.face, layer: LAYER[layer] });
    labels?.setActive(active?.face ?? null);
    const key = `${layer}:${members.join()}`;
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
