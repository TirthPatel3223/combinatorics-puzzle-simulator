import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { loadModel } from '../render/loadModel';
import { modelOf } from './model';
import { type Move, formatMove, layerMark, nameTurn, parseSequence, resolveMove } from './notation';
import { TurnAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { type SceneAssets, buildVisuals, loadBodies } from './render/meshes';
import { Picker } from './render/picking';
import { Scrambler } from './scrambler';
import { specOf } from './specs';
import { State, type Turn, grip, gripAxis, flowerTurns, gripLayer, invertTurn } from './state';
import { bindKeyboard } from './ui/keyboard';
import { createPanel } from './ui/panel';
import { VIEWS } from './views';

const TURN_MS = 380;
const SCRAMBLE_MS = 230;
const BLOCK_MS = 450;

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D simulator of the icosahedral puzzle `id` (specs.ts). */
export async function start(ctx: AppContext, id: string): Promise<void> {
  await loadModel(id);
  const spec = specOf(id);
  document.title = `${spec.name} · 3D simulator`;

  const model = modelOf(spec);
  let state = State.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => {
    const turn = invertTurn(model, m.turn);
    return { turn, name: formatMove(model, nameTurn(state, turn)) };
  });

  let scrambleList: readonly string[] | null = null;
  let speed = 1;
  let layer = 0;
  let toStops = false;
  let hover: number | null = null;
  let flash: number | null = null;
  let flashUntil = 0;
  /** Bumped by every scramble and reset, so a scramble that arrives late is dropped. */
  let generation = 0;
  let dirtyLight = true;
  let loading = true;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const labels = new AxisLabels(stage.root, model);
  const scrambler = new Scrambler(model);
  let assets: SceneAssets | null = null;
  let animator: TurnAnimator | null = null;
  let picker: Picker | null = null;

  const gripFor = (axis: number) => grip(axis, Math.min(layer, model.layersOf(axis) - 1));
  const nameOf = (g: number) => `${layerMark(model, gripAxis(g), gripLayer(g))}${model.axes[gripAxis(g)].name}`;

  /** What a click on a part makes. */
  const moveOf = (g: number, anticlockwise: boolean): Move => ({ axis: gripAxis(g), layer: gripLayer(g), steps: toStops && spec.jumbles ? 0 : 1, stop: 1, dir: anticlockwise ? 1 : -1 });

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      inShape: state.inShape(),
      outOfShape: state.outCount(),
      free: new Set(state.free()),
      open: (g, anticlockwise) => resolveMove(state, moveOf(g, anticlockwise)) !== null,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const play = (turn: Turn, name: string) => {
    history.push({ turn, name });
    state.apply(turn, false);
    animator?.enqueue(turn, TURN_MS / speed);
    report();
  };

  const turnGrip = (g: number, anticlockwise: boolean) => {
    if (loading) return;
    const axis = gripAxis(g);
    if (!state.canTurn(axis, gripLayer(g))) {
      flash = g;
      flashUntil = performance.now() + BLOCK_MS;
      dirtyLight = true;
      panel.flash(`${nameOf(g)} is blocked by pieces crossing its cut`);
      return;
    }
    const move = moveOf(g, anticlockwise);
    const turn = resolveMove(state, move);
    if (turn) play(turn, formatMove(model, move));
    else panel.flash(`${nameOf(g)} has nowhere to stop that frees a neighbour`);
  };

  const replay = (move: RecordedMove | null) => {
    if (loading || !move) return;
    state.apply(move.turn, false);
    animator?.enqueue(move.turn, TURN_MS / speed);
    report();
  };
  const undo = () => replay(loading ? null : history.undo());
  const redo = () => replay(loading ? null : history.redo());

  const panel = createPanel(ctx.panelEl, model, {
    onAxis: (axis, anticlockwise) => turnGrip(gripFor(axis), anticlockwise),
    onHoverAxis: (axis) => {
      hover = axis === null ? null : gripFor(axis);
    },
    onScramble: () => {
      if (loading) return;
      hover = null;
      flash = null;
      const wanted = ++generation;
      scrambler.request((s) => {
        if (wanted !== generation) return;
        history.clear();
        state = State.solved(model);
        animator?.reset(state.clone());
        scrambleList = s.turns.map((t) => t.name);
        for (const t of s.turns) {
          history.mix({ turn: t, name: t.name });
          state.apply(t, false);
          animator?.enqueue(t, SCRAMBLE_MS / speed);
        }
        report();
      });
    },
    onReset: () => {
      if (loading) return;
      generation++;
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
      const test = state.clone();
      const turns: RecordedMove[] = [];
      for (const move of seq) {
        const turn = resolveMove(test, move);
        if (!turn) return `Blocked at "${formatMove(model, move)}"`;
        turns.push({ turn, name: formatMove(model, move) });
        test.apply(turn, false);
      }
      for (const t of turns) play(t.turn, t.name);
      return null;
    },
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onStops: (on) => {
      toStops = on;
      report();
    },
    onLayer: (l) => {
      layer = l;
    },
    onSpeed: (f) => {
      speed = f;
    },
  });

  report();
  bindKeyboard({ onUndo: undo, onRedo: redo });

  const under = (x: number, y: number) => (animator && picker ? picker.gripUnder(x, y, animator.visualState, layer > 0) : null);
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

  void loadBodies(model).then((built) => {
    assets = buildVisuals(model, built);
    stage.root.add(assets.root);
    animator = new TurnAnimator(assets.visuals, state.clone(), assets.flowers);
    picker = new Picker(stage, assets);
    animator.onApplied = () => panel.scrambleStep();
    loading = false;
    report();
  });

  let lit = '';
  const updateHighlights = (now: number) => {
    if (!assets || !animator) return;
    const flashing = flash !== null && now < flashUntil;
    if (!flashing) flash = null;
    const active = flashing ? flash : animator.busy ? null : hover;
    const key = `${active}${flashing}`;
    if (key === lit && !dirtyLight) return;
    lit = key;
    dirtyLight = animator.busy;
    const st = animator.visualState;
    const free = active !== null && st.canTurn(gripAxis(active), gripLayer(active));
    const members = new Set(active === null ? [] : st.members(gripAxis(active), gripLayer(active)));
    labels.setActive(active === null ? null : gripAxis(active), active !== null && !free);
    const rolling = new Set(active === null || !model.flowers ? [] : flowerTurns(model, st.step(gripAxis(active), gripLayer(active), 1)).slice(0, 1).map((f) => f.axis));
    assets.flowers.forEach((f, i) => f.mesh.material.emissive.setHex(rolling.has(i) ? 0x0c131c : 0x000000));
    for (const v of assets.visuals) {
      const { emissive } = v.mesh.material;
      emissive.setHex(!members.has(v.id) ? 0x000000 : flashing ? 0x3a0c0c : free ? 0x0c131c : 0x260c0c);
    }
  };

  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights(now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
