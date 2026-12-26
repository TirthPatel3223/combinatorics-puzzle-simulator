import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { AXIS_COUNT, AXIS_NAMES, CUBE_ROTATIONS } from './geometry';
import { type Move, formatMove, parseSequence, resolveMove } from './notation';
import { SHAPES } from './pieces';
import { AndromedaAnimator } from './render/animator';
import { buildShapeGeometry, defaultCsgOptions } from './render/csg';
import { AxisLabels } from './render/labels';
import { type PieceVisual, buildCore, buildVisuals, setHighlight } from './render/meshes';
import { AndromedaPicker } from './render/picking';
import { type NamedTurn, generateScramble } from './scramble';
import { AndromedaModel, AndromedaState, invertTurn } from './state';
import { type StopChoice, bindAndromedaKeyboard } from './ui/keyboard';
import { type AndromedaView, createPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** Camera presets in the puzzle frame (x = R, y = U, z = F). */
const VIEWS: Readonly<Record<AndromedaView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  // F straight on, for comparing with a face photo.
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const pretty = (move: Move) => formatMove(move).replace('*', '✱');

/** Interactive 3D LanLan Andromeda Cube. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new AndromedaModel();
  const history = new MoveHistory<NamedTurn>((t) => ({ ...invertTurn(t), name: t.name }));
  let stopChoice: StopChoice = '1';
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  /** The state after every queued turn: new turns are resolved against it. */
  let logical = AndromedaState.solved(model);
  let ready = false;
  // Assigned once the pieces are built (below); nothing touches them before `ready`.
  let animator!: AndromedaAnimator;
  let visuals!: PieceVisual[];

  const stage = createStage(stageEl, VIEWS, 'corner');
  const labels = new AxisLabels(stage.root);
  const picker = new AndromedaPicker(stage);

  const panel = createPanel(panelEl, {
    onStop: (choice) => {
      stopChoice = choice;
    },
    onAxis: (axis, alternate) => turn(axis, alternate),
    onHoverAxis: (axis) => hover(axis, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => algorithm(text)),
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  // ---------------------------------------------------------------- turning

  const moveFor = (axis: number, alternate: boolean): Move => {
    const dir = alternate ? -1 : 1;
    return stopChoice === 'star' ? { axis, dir, stop: 1, star: true } : { axis, dir, stop: Number(stopChoice) };
  };

  function turn(axis: number, alternate: boolean): void {
    if (!ready) return;
    const move = moveFor(axis, alternate);
    const stop = resolveMove(logical, move);
    if (!stop) {
      const blockers = logical.blockers(axis);
      if (blockers.length) {
        const pieces = blockers.length > 1 ? `${blockers.length} pieces lie` : '1 piece lies';
        panel.flash(`${AXIS_NAMES[axis]} is blocked: ${pieces} across its cut.`);
        flashPieces(blockers);
      } else {
        panel.flash(`${pretty(move)}: no such stop from here. Try another stop number.`);
      }
      return;
    }
    const named: NamedTurn = { ...stop, name: formatMove(move) };
    enqueue(named, TIMING.turnMs);
    history.push(named);
    refresh();
  }

  function enqueue(t: NamedTurn, ms: number): void {
    logical.apply(t, false);
    animator.enqueue(t, ms / speed);
  }

  function algorithm(text: string): string | null {
    if (!ready) return 'Still building the pieces…';
    let moves: Move[];
    try {
      moves = parseSequence(text.replace(/✱/g, '*'));
    } catch (err) {
      return (err as Error).message;
    }
    if (!moves.length) return "Type some moves first, e.g. Ufr Ful' Ufr'.";
    // Try it on a copy first, so a blocked move leaves the puzzle untouched.
    const trial = logical.clone();
    const turns: NamedTurn[] = [];
    for (let i = 0; i < moves.length; i++) {
      const stop = resolveMove(trial, moves[i]);
      if (!stop) {
        const why = trial.canTurn(moves[i].axis) ? 'there is no such stop' : `${AXIS_NAMES[moves[i].axis]} is blocked`;
        return `Move ${i + 1} (${pretty(moves[i])}) can't be made here: ${why}. Nothing was turned.`;
      }
      trial.apply(stop, false);
      turns.push({ ...stop, name: formatMove(moves[i]) });
    }
    for (const t of turns) {
      enqueue(t, TIMING.undoStepMs);
      history.push(t);
    }
    refresh();
    return null;
  }

  function undo(): void {
    if (!ready) return;
    const t = history.undo();
    if (t) enqueue(t, TIMING.undoStepMs);
    refresh();
  }

  function redo(): void {
    if (!ready) return;
    const t = history.redo();
    if (t) enqueue(t, TIMING.undoStepMs);
    refresh();
  }

  function restart(): void {
    logical = AndromedaState.solved(model);
    animator.reset(AndromedaState.solved(model));
    history.clear();
    scrambleList = null;
    flashUntil = 0;
    hover(null, null);
  }

  function reset(): void {
    if (!ready) return;
    restart();
    refresh();
  }

  function scramble(): void {
    if (!ready) return;
    const s = scrambleNow('andromeda', () => generateScramble(model));
    restart();
    // Every turn is played: several hundred that mix the puzzle in cube shape, quickly, then the jumbling.
    s.turns.forEach((t, i) => enqueue(t, i < s.mixed ? TIMING.scrambleMixMs : TIMING.scrambleStepMs));
    scrambleList = s.turns.map((t) => t.name);
    refresh();
  }

  // ---------------------------------------------------------------- feedback

  let flashUntil = 0;
  let painted = '';

  function paint(moving: readonly number[], blockers: readonly number[]): void {
    const key = `${moving.join(',')}|${blockers.join(',')}`;
    if (key === painted) return;
    painted = key;
    const m = new Set(moving);
    const b = new Set(blockers);
    visuals.forEach((v, i) => setHighlight(v, b.has(i) ? 'blocker' : m.has(i) ? 'moving' : 'none'));
  }

  function flashPieces(blockers: readonly number[]): void {
    flashUntil = performance.now() + 1300;
    paint([], blockers);
    tipEl.hidden = true;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) paint([], []);
    }, 1350);
  }

  function hover(axis: number | null, at: { x: number; y: number } | null): void {
    if (!ready || performance.now() < flashUntil) return;
    if (axis === null || animator.busy) {
      paint([], []);
      labels.setActive(null);
      tipEl.hidden = true;
      stage.renderer.domElement.style.cursor = '';
      return;
    }
    const st = animator.visualState;
    const blockers = st.blockers(axis);
    const blocked = blockers.length > 0;
    paint(blocked ? [] : st.members(axis), blockers);
    labels.setActive(axis, blocked);
    stage.renderer.domElement.style.cursor = blocked ? 'not-allowed' : 'pointer';
    if (!at) {
      tipEl.hidden = true;
      return;
    }
    tipEl.textContent = blocked ? `${AXIS_NAMES[axis]} is blocked` : `${AXIS_NAMES[axis]} · Shift/right-click turns the other way`;
    tipEl.classList.toggle('is-blocked', blocked);
    const r = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
    tipEl.hidden = false;
  }

  function refresh(): void {
    const free = ready ? logical.freeAxes() : Array.from({ length: AXIS_COUNT }, (_, i) => i);
    panel.update({
      loading: !ready,
      solved: logical.isSolved(),
      cube: logical.isCubeShape(),
      outOfShape: logical.pose.filter((p) => p >= CUBE_ROTATIONS.length).length,
      freeAxes: new Set(free),
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  }

  refresh();
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  // Build the six piece shapes (WebAssembly mesh booleans), then instance them.
  visuals = buildVisuals(await baked('andromeda', 'lanlan-andromeda-cube', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    const options = defaultCsgOptions();
    return SHAPES.map((s) => buildShapeGeometry(wasm, s, options));
  }));
  stage.root.add(buildCore(), ...visuals.map((v) => v.group));
  animator = new AndromedaAnimator(visuals, AndromedaState.solved(model));
  ready = true;
  animator.onApplied = () => {
    panel.scrambleStep();
    painted = 'stale';
    hover(null, null);
  };

  const canvas = stage.renderer.domElement;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0 || animator.busy) return;
    hover(picker.axisUnder(e.clientX, e.clientY, animator.visualState), { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointerleave', () => hover(null, null));
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alternate) => {
      const axis = picker.axisUnder(x, y, animator.visualState);
      if (axis !== null) turn(axis, alternate);
    },
    onGestureStart: () => hover(null, null),
  });
  bindAndromedaKeyboard({
    onStop: (choice) => {
      stopChoice = choice;
      panel.setStop(choice);
    },
    onUndo: undo,
    onRedo: redo,
  });
  refresh();
}
