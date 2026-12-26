import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifoldKernel } from '../render/manifold';
import { CORNERS, type Move, type TurnDir, invertMove } from './geometry';
import { formatMove, parseSequence } from './notation';
import { TimurGearSkewbAnimator } from './render/animator';
import { CornerLabels } from './render/labels';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { TimurGearSkewbPicker } from './render/picking';
import { scrambleMoves } from './scramble';
import { PIECES } from './pieces';
import { TimurGearSkewbState } from './state';
import { type TimurGearSkewbView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The four gears, each named by the corner its piece started in. */
const gearReport = (state: TimurGearSkewbState) =>
  PIECES.filter((p) => p.gear >= 0).map((p) => ({ name: CORNERS[p.corner].name, steps: state.gearSteps(p.gear) }));

const VIEWS: Readonly<Record<TimurGearSkewbView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: 30 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** A played move; `listed` when it came from an applied algorithm. Only those show under Moves, all can be undone. */
type RecordedMove = Move & { readonly listed: boolean };

/** Interactive 3D simulator of the Timur Gear Skewb. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = TimurGearSkewbState.solved();
  const history = new MoveHistory<RecordedMove>((m) => ({ ...invertMove(m), listed: m.listed }));
  let scrambleList: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: number | null = null;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: TimurGearSkewbAnimator | null = null;
  let picker: TimurGearSkewbPicker | null = null;
  let labels: CornerLabels | null = null;
  let showLabels = false;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(),
      wrongStickers: state.wrongStickers(),
      gears: gearReport(state),
      moves: history.moves.filter((m) => m.listed).map(formatMove),
      redoable: history.redoable.filter((m) => m.listed).map(formatMove),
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

  const turn = (corner: number, dir: TurnDir) => {
    if (blocked()) return;
    const move: Move = { corner, dir };
    history.push({ ...move, listed: false });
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
    onHover: (corner) => {
      hover = corner;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      // From solved, so that the listed turns alone make the position.
      const moves = scrambleMoves();
      history.clear();
      state = TimurGearSkewbState.solved();
      animator?.reset(state.clone());
      scrambleList = moves.map(formatMove);
      scrambling = moves.length;
      for (const m of moves) {
        history.push({ ...m, listed: false });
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
      state = TimurGearSkewbState.solved();
      animator?.reset(state.clone());
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (loading) return 'Still building geometry…';
      if (scrambling) return 'Wait for the scramble to finish.';
      let moves: Move[];
      try {
        moves = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      for (const m of moves) {
        history.push({ ...m, listed: true });
        play(m);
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
    // 1–8 turn the corners in the order of the buttons (Shift reverses).
    const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    if (!digit) return;
    e.preventDefault();
    turn(Number(digit[1]) - 1, e.shiftKey ? -1 : 1);
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const corner = picker.cornerUnder(x, y, animator.visualState);
      if (corner !== null) turn(corner, alt ? -1 : 1);
    },
    onGestureStart: () => {
      hover = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || !picker || animator.busy || e.pointerType === 'touch') return;
    hover = picker.cornerUnder(e.clientX, e.clientY, animator.visualState);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  // Built after a frame, so the panel and the stage are on screen first.
  void (async () => {
    await new Promise((r) => requestAnimationFrame(r));
    const wasm = await loadManifoldKernel(wasmUrl);
    const built = buildVisuals(wasm);
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new TimurGearSkewbAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new TimurGearSkewbPicker(stage, built.root);
    labels = new CornerLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      timurgearskewb: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (name: string, dir: TurnDir = 1) => turn(CORNERS.findIndex((c) => c.name === name.toUpperCase()), dir),
        get gears() {
          return gearReport(state);
        },
        stage,
        visuals,
      },
    });
  })();

  let lit = '';
  const updateHighlights = () => {
    if (!animator) return;
    const active = animator.busy ? null : hover;
    const members = active === null ? [] : animator.visualState.members({ corner: active });
    labels?.setActive(active);
    const key = members.join();
    if (key === lit) return;
    lit = key;
    const on = new Set(members);
    for (const v of visuals) setHighlight(v, on.has(v.piece) ? 'moving' : 'none');
  };

  const tick = (now: number) => {
    animator?.update(now);
    updateHighlights();
    labels?.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
