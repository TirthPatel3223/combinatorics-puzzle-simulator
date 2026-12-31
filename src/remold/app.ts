import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import type { RemoldId } from './ids';
import { loadModel } from '../render/loadModel';
import { modelOf } from './model';
import { formatTurn, parseTurns } from './notation';
import { TurnAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { type SceneAssets, buildVisuals, loadPieces } from './render/meshes';
import { Picker } from './render/picking';
import { scramble } from './scramble';
import { specOf } from './specs';
import { State, type Turn, invertTurn } from './state';
import { bindKeyboard } from './ui/keyboard';
import { createPanel } from './ui/panel';
import { viewsOf } from './views';

const TURN_MS = 420;
const SCRAMBLE_MS = 300;
const BLOCK_MS = 450;

/** Interactive 3D simulator of the puzzle `id` (specs.ts). */
export async function start(ctx: AppContext, id: RemoldId): Promise<void> {
  await loadModel(id);
  const spec = specOf(id);
  document.title = `${spec.name} · 3D simulator`;

  const model = modelOf(spec);
  let state = State.solved(model);
  const history = new MoveHistory<Turn>(invertTurn);

  let scrambleList: readonly string[] | null = null;
  let speed = 1;
  let hover: number | null = null;
  let flash: number | null = null;
  let flashUntil = 0;
  let dirtyLight = true;
  let loading = true;
  let toStops = !!spec.jumbles;

  const stage = createStage(ctx.stageEl, viewsOf(spec), 'corner');
  const labels = new AxisLabels(stage.root, model);
  let assets: SceneAssets | null = null;
  let animator: TurnAnimator | null = null;
  let picker: Picker | null = null;

  const named = (turns: readonly Turn[]) => turns.map((t) => ({ name: formatTurn(model, t) }));

  /** What a click on a part makes, or null. */
  const turnOf = (grip: number, anticlockwise: boolean): Turn | null =>
    state.settled(spec.grips[grip].degrees && (!toStops || spec.grips[grip].odd) ? { grip, steps: anticlockwise ? -1 : 1 } : { grip, steps: anticlockwise ? -1 : 1, angle: NaN });

  const report = () => {
    dirtyLight = true;
    panel.update({
      loading,
      solved: state.isSolved(),
      inShape: state.inShape(),
      free: state.free(),
      open: (grip, anticlockwise) => turnOf(grip, anticlockwise) !== null,
      moves: named(history.listed),
      redoable: named(history.redoableListed),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  };

  const run = (turn: Turn, ms: number) => {
    state.apply(turn);
    animator?.enqueue(turn, ms / speed);
  };

  const blocked = (grip: number) => {
    flash = grip;
    flashUntil = performance.now() + BLOCK_MS;
    dirtyLight = true;
    const g = spec.grips[grip];
    const odd = spec.grips.filter((o, i) => o.odd && state.canTurn(i)).map((o) => o.name);
    panel.flash(`${g.name} is blocked by a piece across its cut${odd.length ? ` · try ${odd.join(', ')}` : ''}`);
  };

  const turnGrip = (grip: number, anticlockwise: boolean) => {
    if (loading) return;
    if (!state.canTurn(grip)) {
      blocked(grip);
      return;
    }
    const turn = turnOf(grip, anticlockwise);
    if (!turn) {
      blocked(grip);
      return;
    }
    history.push(turn);
    run(turn, TURN_MS);
    report();
  };

  const replay = (turn: Turn | null) => {
    if (!turn) return;
    run(turn, TURN_MS);
    report();
  };
  const undo = () => replay(loading ? null : history.undo());
  const redo = () => replay(loading ? null : history.redo());

  const restart = () => {
    hover = null;
    flash = null;
    history.clear();
    state = State.solved(model);
    animator?.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, model, {
    onGrip: turnGrip,
    onHoverGrip: (grip) => {
      hover = grip;
    },
    onScramble: () => {
      if (loading) return;
      const turns = scrambleNow('remold', () => scramble(model));
      restart();
      scrambleList = named(turns).map((t) => t.name);
      for (const t of turns) {
        history.mix(t);
        run(t, SCRAMBLE_MS);
      }
      report();
    },
    onReset: () => {
      if (loading) return;
      restart();
      scrambleList = null;
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (loading) return 'Still building the pieces…';
      let turns: Turn[];
      try {
        turns = parseTurns(model, text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      const test = state.clone();
      const real: Turn[] = [];
      for (const t of turns) {
        const turn = test.settled(t);
        if (!turn) return `Blocked at "${formatTurn(model, t)}"`;
        test.apply(turn);
        real.push(turn);
      }
      for (const t of real) {
        history.push(t);
        run(t, TURN_MS);
      }
      report();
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
    onSpeed: (f) => {
      speed = f;
    },
  });

  report();
  bindKeyboard({ onUndo: undo, onRedo: redo });

  const under = (x: number, y: number) => (animator && picker ? picker.gripUnder(x, y, animator.visualState) : null);
  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      // While turns still play, what is seen is not yet what a click would turn.
      const g = loading || animator?.busy ? null : under(x, y);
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

  void baked('remold', id, () => loadPieces(model, (share) => panel.progress(share))).then((built) => {
    assets = buildVisuals(model, built);
    stage.root.add(assets.root);
    animator = new TurnAnimator(assets.visuals, state.clone());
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
    const members = active === null ? null : st.members(active);
    // Pieces across the cut of a blocked part light up red.
    const shown = new Set(active === null ? [] : (members ?? st.blockers(active)));
    labels.setActive(active, active !== null && !members);
    for (const v of assets.visuals) {
      const hex = !shown.has(v.id) ? 0x000000 : flashing ? 0x3a0c0c : members ? 0x0c131c : 0x260c0c;
      for (const m of v.mesh.material) m.emissive.setHex(hex);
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
