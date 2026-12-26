import type { AppContext } from '../apps/context';
import { pace } from '../ui/scramblePace';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { type Move, type Part, VERTEX_NAMES, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import type { LayerMode } from './pick';
import { CtoAnimator } from './render/animator';
import { CornerLabels } from './render/labels';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { CtoPicker } from './render/picking';
import { scrambleLines } from './scramble';
import { CtoState } from './state';
import { type CtoView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const deg = (r: number) => (r * 180) / Math.PI;
const VIEWS: Readonly<Record<CtoView, ViewPreset>> = {
  // Looking at the front vertex F (0,0,√3) slightly from above-right so UFL, UFR, DFR, DFL are all clear.
  corner: { rows: IDENTITY_ROWS, azimuth: 24, elevation: 18 },
  // Straight at the UFR face (white, normal [1,1,1]/√3).
  face: { rows: IDENTITY_ROWS, azimuth: 45, elevation: deg(Math.atan(Math.SQRT1_2)) },
  // Straight at the edge between UFR and DFR.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Keys 1-6 turn the six vertices in button order (U R F L B D). */
const VERTEX_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];
const LETTER_VERTEX: Readonly<Record<string, number>> = {
  KeyU: 0,
  KeyR: 1,
  KeyF: 2,
  KeyL: 3,
  KeyB: 4,
  KeyD: 5,
};
const LAYER_KEYS: Readonly<Record<string, LayerMode>> = {
  KeyA: 'auto',
  KeyQ: 'corner',
  KeyW: 'tip',
  KeyE: 'slice',
};

/** Interactive 3D simulator of the Corner-Turning Octahedron (CTO). */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = CtoState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  let scrambling = 0;
  let speedFactor = 1;
  let layerMode: LayerMode = 'auto';
  let hover: Part | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: CtoAnimator | null = null;
  let picker: CtoPicker | null = null;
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
      state = CtoState.solved();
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
      state = CtoState.solved();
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
    if (mode !== undefined && !e.shiftKey) {
      e.preventDefault();
      setLayer(mode);
      return;
    }
    const idx = VERTEX_KEYS.indexOf(e.code);
    const v = idx >= 0 ? idx : LETTER_VERTEX[e.code];
    if (v === undefined) return;
    e.preventDefault();
    const range = layerMode === 'tip' ? { from: 1, to: 1 } : layerMode === 'slice' ? { from: 2, to: 2 } : { from: 1, to: 2 };
    turn({ v, ...range, k: e.shiftKey ? -1 : 1 });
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
    animator = new CtoAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new CtoPicker(stage, built.root);
    labels = new CornerLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    Object.assign(window, {
      cto: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string) => {
          for (const m of parseSequence(text)) turn(m);
        },
        vertices: VERTEX_NAMES,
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
    labels?.setActive(active?.v ?? null);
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
