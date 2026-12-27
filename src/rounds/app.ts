import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { type Move, formatMove, invertMove, parseSequence } from '../assorted/notation';
import { bindKeyboard } from '../assorted/ui/keyboard';
import { createPanel } from '../assorted/ui/panel';
import { viewsOf } from '../assorted/views';
import type { RoundId } from './ids';
import { TurnAnimator } from './render/animator';
import { type SceneAssets, buildVisuals, loadParts } from './render/meshes';
import { Labels, Picker } from './render/stage';
import { specOf } from './specs';
import { Model, State, type Turn, invertTurn } from './state';

const TURN_MS = 380;
const SCRAMBLE_MS = 230;

interface RecordedMove {
  readonly turn: Turn;
  readonly move: Move;
  /** Part of an applied algorithm: only those are listed under Moves, all can be undone. */
  readonly listed: boolean;
}

/** Interactive 3D simulator of the puzzle `id` (specs.ts). */
export async function start(ctx: AppContext, id: RoundId): Promise<void> {
  const spec = specOf(id);
  document.title = `${spec.name} · 3D simulator`;

  const model = new Model(spec);
  let state = State.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => ({ turn: invertTurn(model, m.turn), move: invertMove(m.move), listed: m.listed }));

  let scrambleList: readonly string[] | null = null;
  let speed = 1;
  let hover: number | null = null;
  let dirtyLight = true;
  let loading = true;

  const stage = createStage(ctx.stageEl, viewsOf(spec), 'corner');
  const labels = new Labels(stage.root, model);
  let assets: SceneAssets | null = null;
  let animator: TurnAnimator | null = null;
  let picker: Picker | null = null;

  const everyGrip = new Set(spec.grips.keys());
  const named = (m: RecordedMove) => ({ name: formatMove(model, m.move) });

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      seeking: false,
      solved: state.isSolved(),
      inShape: true,
      free: everyGrip,
      moves: history.moves.filter((m) => m.listed).map(named),
      redoable: history.redoable.filter((m) => m.listed).map(named),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const play = (move: Move, listed: boolean, ms = TURN_MS) => {
    const turn = state.step(move.grip, -move.dir * move.steps);
    history.push({ turn, move, listed });
    state.apply(turn);
    animator?.enqueue(turn, ms / speed);
  };

  const turnGrip = (g: number, anticlockwise: boolean) => {
    if (loading) return;
    play({ grip: g, steps: 1, stop: 0, dir: anticlockwise ? 1 : -1 }, false);
    report();
  };

  const replay = (move: RecordedMove | null) => {
    if (loading || !move) return;
    state.apply(move.turn);
    animator?.enqueue(move.turn, TURN_MS / speed);
    report();
  };
  const undo = () => replay(loading ? null : history.undo());
  const redo = () => replay(loading ? null : history.redo());

  const panel = createPanel(ctx.panelEl, model, {
    onGrip: turnGrip,
    onHoverGrip: (g) => {
      hover = g;
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      history.clear();
      state = State.solved(model);
      animator?.reset(state.clone());
      scrambleList = spec.scramble(Math.random);
      for (const move of parseSequence(model, scrambleList.join(' '))) play(move, false, SCRAMBLE_MS);
      report();
    },
    onReset: () => {
      if (loading) return;
      history.clear();
      scrambleList = null;
      state = State.solved(model);
      animator?.reset(state.clone());
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (loading) return 'Still building the pieces…';
      let seq: Move[];
      try {
        seq = parseSequence(model, text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      for (const move of seq) play(move, true);
      report();
      return null;
    },
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onStops: () => {},
    onSpeed: (f) => {
      speed = f;
    },
  });

  report();
  bindKeyboard({ onUndo: undo, onRedo: redo, onKey: (code, anticlockwise) => panel.key(code, anticlockwise) });

  const under = (x: number, y: number) => (animator && picker ? picker.gripUnder(x, y, animator.visualState) : null);
  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      const g = loading ? null : under(x, y);
      if (g !== null) turnGrip(g, alt);
    },
    onGestureStart: () => {
      hover = null;
    },
  });
  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy) return;
    hover = under(e.clientX, e.clientY);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hover = null;
  });

  void loadParts(model).then((built) => {
    assets = buildVisuals(model, built);
    stage.root.add(assets.root);
    animator = new TurnAnimator(assets.visuals, state.clone());
    picker = new Picker(stage, assets);
    animator.onApplied = () => panel.scrambleStep();
    loading = false;
    report();
  });

  let lit: number | null = null;
  const updateHighlights = () => {
    if (!assets || !animator) return;
    const active = animator.busy ? null : hover;
    if (active === lit && !dirtyLight) return;
    lit = active;
    dirtyLight = animator.busy;
    const members = new Set(active === null ? [] : animator.visualState.members(active));
    labels.setActive(active);
    for (const v of assets.visuals) v.mesh.material.emissive.setHex(members.has(v.id) ? 0x0c131c : 0x000000);
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
