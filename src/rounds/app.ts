import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { scrambleNow } from '../render/readyScrambles';
import { createStage } from '../render/scene';
import { type Move, formatMove, invertMove, parseSequence } from '../assorted/notation';
import { bindKeyboard } from '../assorted/ui/keyboard';
import { type View, createPanel } from '../assorted/ui/panel';
import type { RoundId } from './ids';
import { TurnAnimator } from './render/animator';
import { type SceneAssets, buildVisuals, loadParts } from './render/meshes';
import { Labels, Picker } from './render/stage';
import { specOf } from './specs';
import { Model, State, type Turn, cycleOf, invertTurn } from './state';
import { roundViews } from './views';

const TURN_MS = 380;
const SCRAMBLE_MS = 230;

interface RecordedMove {
  readonly turn: Turn;
  readonly move: Move;
}

/** Interactive 3D simulator of the puzzle `id` (specs.ts). */
export async function start(ctx: AppContext, id: RoundId): Promise<void> {
  const spec = specOf(id);
  document.title = `${spec.name} · 3D simulator`;

  const model = new Model(spec);
  let state = State.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => ({ turn: invertTurn(model, m.turn), move: invertMove(m.move) }));

  let scrambleList: readonly string[] | null = null;
  let speed = 1;
  /** Whether a click makes the first of the `strides`, on a puzzle that has them. */
  let long = !!spec.strides;
  let hover: number | null = null;
  let dirtyLight = true;
  let loading = true;

  const views = roundViews(spec);
  const viewNames = Object.keys(views) as View[];
  const stage = createStage(ctx.stageEl, views, viewNames[0]);
  const labels = new Labels(stage.root, model);
  let assets: SceneAssets | null = null;
  let animator: TurnAnimator | null = null;
  let picker: Picker | null = null;

  const everyGrip = new Set(spec.grips.keys());
  /** The circles that can be turned, asked once per state. */
  const freeNow = () => (spec.blocks ? state.free() : everyGrip);
  const named = (m: RecordedMove) => ({ name: formatMove(model, m.move) });

  /** How many steps a click turns a circle. */
  const stepsFor = (g: number, anticlockwise: boolean) => (long ? spec.strides![0] : spec.blocks ? (state.stops(g, !anticlockwise)[0] ?? 1) : 1);
  const threaded = (g: number, anticlockwise: boolean) => state.inThread(g, (anticlockwise ? -1 : 1) * stepsFor(g, anticlockwise));

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      seeking: false,
      solved: state.isSolved(),
      inShape: true,
      free: freeNow(),
      open: threaded,
      moves: history.listed.map(named),
      redoable: history.redoableListed.map(named),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const play = (move: Move, mixing = false, ms = TURN_MS, way = move.dir * move.steps) => {
    const turn = state.step(move.grip, -way);
    history[mixing ? 'mix' : 'push']({ turn, move });
    state.apply(turn);
    animator?.enqueue(turn, ms / speed);
  };

  const turnGrip = (g: number, anticlockwise: boolean) => {
    if (loading) return;
    if (spec.blocks && !state.canTurn(g)) {
      panel.flash(`Blocked: a piece lies across the rim of ${spec.grips[g].name}`);
      return;
    }
    const steps = stepsFor(g, anticlockwise);
    if (!threaded(g, anticlockwise)) {
      panel.flash(`End of the thread: ${spec.grips[g].name}${anticlockwise ? "'" : ''} would screw a piece out`);
      return;
    }
    const n = cycleOf(spec.grips[g]);
    // Named the short way round, played the way it was asked for.
    play(2 * steps > n ? { grip: g, steps: n - steps, stop: 0, dir: anticlockwise ? -1 : 1 } : { grip: g, steps, stop: 0, dir: anticlockwise ? 1 : -1 }, false, TURN_MS, (anticlockwise ? 1 : -1) * steps);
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
      scrambleList = scrambleNow('rounds', () => spec.scramble(Math.random, model));
      for (const move of parseSequence(model, scrambleList.join(' '))) play(move, true, SCRAMBLE_MS);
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
      const ahead = state.clone();
      for (const move of seq) {
        if (!ahead.canTurn(move.grip)) return `${formatMove(model, move)} is blocked there: a piece lies across the rim of ${spec.grips[move.grip].name}`;
        if (!ahead.inThread(move.grip, -move.dir * move.steps)) return `${formatMove(model, move)} goes past the end of the thread there`;
        ahead.apply(ahead.step(move.grip, -move.dir * move.steps));
      }
      for (const move of seq) play(move);
      report();
      return null;
    },
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onStops: (on) => {
      long = !!spec.strides && !on;
      if (!loading) report();
    },
    onSpeed: (f) => {
      speed = f;
    },
  }, viewNames);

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
