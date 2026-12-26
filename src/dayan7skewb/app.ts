import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { type Depth, type Move, type TurnDir, invertMove } from './geometry';
import { DEPTH_NAME, formatMove, parseSequence } from './notation';
import { Dayan7SkewbAnimator } from './render/animator';
import { CornerLabels } from './render/labels';
import { type PieceVisual, buildVisuals, setHighlight } from './render/meshes';
import { Dayan7SkewbPicker } from './render/picking';
import type { Part } from './pick';
import { scrambleMoves } from './scramble';
import { Dayan7SkewbState } from './state';
import { type Dayan7SkewbView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const VIEWS: Readonly<Record<Dayan7SkewbView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 36, elevation: 30 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Interactive 3D simulator of the DaYan 7x7 Skewb. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  let state = Dayan7SkewbState.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  /** Length of the scramble being played, 0 when none is. */
  let scrambling = 0;
  let speedFactor = 1;
  let hover: Part | null = null;
  /** The depth a click on the puzzle turns to (chosen in the panel). */
  let depth: Depth = 'half';

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');

  let visuals: readonly PieceVisual[] = [];
  let animator: Dayan7SkewbAnimator | null = null;
  let picker: Dayan7SkewbPicker | null = null;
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

  // Turns wait until a scramble has finished playing (Reset and Scramble still work).
  const blocked = () => loading || scrambling > 0;

  const turn = (corner: number, depth: Depth, dir: TurnDir) => {
    if (blocked()) return;
    const move: Move = { corner, depth, dir };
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
    onDepth: (d) => {
      depth = d;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      // From solved, so that the listed turns alone make the position.
      const moves = scrambleNow('dayan7skewb', () => scrambleMoves());
      history.clear();
      state = Dayan7SkewbState.solved();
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
      state = Dayan7SkewbState.solved();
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
    // 1–8 turn a corner's half, Q–I its tip and ring (the Compy turn), A–K its tip alone,
    // Z–, its thick layer alone.
    const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
    const rows: [readonly string[], Depth][] = [
      [['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'], 'compy'],
      [['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'], 'tip'],
      [['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'], 'slice'],
    ];
    let corner = digit ? Number(digit[1]) - 1 : -1;
    let kind: Depth = 'half';
    if (!digit) {
      for (const [codes, d] of rows) {
        const i = codes.indexOf(e.code);
        if (i >= 0) {
          corner = i;
          kind = d;
        }
      }
    }
    if (corner < 0) return;
    e.preventDefault();
    turn(corner, kind, e.shiftKey ? -1 : 1);
  });

  /** Say why nothing happens, e.g. a centre in Slice mode: no slice holds one. */
  const showTip = (show: boolean, x = 0, y = 0) => {
    ctx.tipEl.hidden = !show;
    if (!show) return;
    ctx.tipEl.textContent = `No ${DEPTH_NAME[depth]} turn moves this sticker: choose another depth`;
    const r = ctx.stageEl.getBoundingClientRect();
    ctx.tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
  };

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator || !picker) return;
      const part = picker.partUnder(x, y, animator.visualState, depth);
      if (part) turn(part.corner, part.depth, alt ? -1 : 1);
      else showTip(picker.uncarried, x, y);
    },
    onGestureStart: () => {
      hover = null;
      showTip(false);
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || !picker || animator.busy || e.pointerType === 'touch') return;
    hover = picker.partUnder(e.clientX, e.clientY, animator.visualState, depth);
    showTip(picker.uncarried, e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
    showTip(false);
  });

  // Built after a frame, so the panel and the stage are on screen first.
  requestAnimationFrame(() => {
    const built = buildVisuals();
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new Dayan7SkewbAnimator(visuals, state.clone());
    animator.onApplied = () => {
      if (!scrambling) return;
      if (animator!.remaining === 0) {
        scrambling = 0;
        report();
      } else {
        panel.progress(scrambling - animator!.remaining, scrambling);
      }
    };
    picker = new Dayan7SkewbPicker(stage, built.root);
    labels = new CornerLabels(built.root);
    labels.setVisible(showLabels);
    loading = false;
    report();

    // For debugging and automated checks from the console.
    Object.assign(window, {
      dayan7skewb: {
        get solved() {
          return state.isSolved();
        },
        get busy() {
          return animator!.busy;
        },
        turn: (text: string, dir: TurnDir = 1) => {
          for (const m of parseSequence(text)) turn(m.corner, m.depth, dir < 0 ? (m.dir < 0 ? 1 : -1) : m.dir);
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
    const members = active === null ? [] : animator.visualState.members(active);
    labels?.setActive(active?.corner ?? null);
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
