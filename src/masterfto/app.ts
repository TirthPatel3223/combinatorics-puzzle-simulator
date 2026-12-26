import type { AppContext } from '../apps/context';
import { pace } from '../ui/scramblePace';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { FACE_NAMES, type Move, type Part, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import { LAYER_RANGE, type LayerMode } from './pick';
import { MasterFtoAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { MasterFtoPicker } from './render/picking';
import { scrambleLines } from './scramble';
import { MasterFtoState } from './state';
import { type MasterFtoView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
const VIEWS: Readonly<Record<MasterFtoView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 24, elevation: 18 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: deg(Math.atan(Math.SQRT2)) },
  edge: { rows: IDENTITY_ROWS, azimuth: deg(Math.atan(Math.SQRT1_2)), elevation: 30 },
};

const FACE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
const LETTER_FACE: Readonly<Record<string, number>> = {
  KeyU: 0,
  KeyF: 1,
  KeyR: 2,
  KeyL: 3,
  KeyB: 4,
  KeyD: 5,
};
const LAYER_KEYS: Readonly<Record<string, LayerMode>> = {
  KeyQ: 'face',
  KeyW: 'wide',
  KeyE: 'slice',
};

/** Interactive 3D simulator of the Master Face-Turning Octahedron (4-layer FTO). */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = MasterFtoState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  let scrambling = 0;
  let speedFactor = 1;
  let layerMode: LayerMode = 'face';
  let hover: Part | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: MasterFtoAnimator | null = null;
  let picker: MasterFtoPicker | null = null;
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

  const setLayer = (m: LayerMode) => {
    layerMode = m;
    hover = null;
    panel.setLayer(m);
  };

  const panel = createPanel(ctx.panelEl, {
    onTurn: turn,
    onHover: (part) => {
      hover = part;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      const lines = scrambleLines();
      const moves = lines.flat();
      history.clear();
      state = MasterFtoState.solved();
      animator?.reset(state.clone());
      scrambleList = lines.map((line) => line.map(formatMove).join(' '));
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
      state = MasterFtoState.solved();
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
    onLayer: setLayer,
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
    const mode = LAYER_KEYS[e.code];
    if (mode && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      setLayer(mode);
      return;
    }
    const idx = FACE_KEYS.indexOf(e.code);
    const face = idx >= 0 ? idx : LETTER_FACE[e.code];
    if (face === undefined) return;
    e.preventDefault();
    turn({ face, ...LAYER_RANGE[layerMode], k: e.shiftKey ? -1 : 1 });
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const part = picker.partUnder(x, y, layerMode);
      if (part) turn({ ...part, k: alt ? -1 : 1 });
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || !picker || animator.busy || e.pointerType === 'touch') return;
    hover = picker.partUnder(e.clientX, e.clientY, layerMode);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  requestAnimationFrame(() => {
    const built = buildVisuals();
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new MasterFtoAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new MasterFtoPicker(stage, built.root);
    labels = new FaceLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    Object.assign(window, {
      masterfto: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        faces: FACE_NAMES,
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
    labels?.setActive(active?.face ?? null);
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
