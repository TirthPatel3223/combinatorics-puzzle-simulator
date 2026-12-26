import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { createStage } from '../render/scene';
import { TIMING } from './config';
import type { CornerId } from './geometry';
import { type Move, formatMove, invertMove, parseAlgorithm } from './notation';
import { GearOctaAnimator } from './render/animator';
import { GearOctaLabels } from './render/labels';
import { buildVisuals, highlight } from './render/meshes';
import { GearOctaPicker } from './render/picking';
import { buildGearOctaGeometry } from './render/solids';
import { generateScramble } from './scramble';
import { GearOctaState } from './state';
import { bindGearOctaKeyboard } from './ui/keyboard';
import { createGearOctaPanel } from './ui/panel';
import { VIEWS } from './views';

/** The Timur Corner-Turning Gear Octahedron. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'Timur Corner-Turning Gear Octahedron · 3D simulator';
  const stage = createStage(stageEl, VIEWS, 'corner');
  const labels = new GearOctaLabels(stage.root);
  labels.setVisible(false);

  const history = new MoveHistory<Move>(invertMove);
  /** The state after every queued turn. */
  let logical = GearOctaState.solved();
  let animator: GearOctaAnimator | null = null;
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let paint: (c: CornerId | null) => void = () => {};

  const panel = createGearOctaPanel(panelEl, {
    onTurn: (c, n) => turn(c, n),
    onHover: (c) => show(c),
    onScramble() {
      if (!animator) return;
      clear();
      const moves = scrambleNow('gearocta', () => generateScramble((Math.random() * 2 ** 32) >>> 0));
      scramble = moves.map(formatMove);
      scrambling = moves.length;
      for (const m of moves) animator.enqueue(m, TIMING.scrambleMoveMs / speed);
      logical.applyAll(moves);
      refresh();
    },
    onReset() {
      clear();
      refresh();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!animator) return 'The gears are still being cut.';
      if (scrambling) return 'Wait until the scramble has been played.';
      if (!text.trim()) return "Type some moves first, e.g. F2 D' F2.";
      const moves = parseAlgorithm(text);
      if ('error' in moves) return moves.error;
      for (const m of moves) play(m, moves.length > 6 ? TIMING.fastMoveMs : TIMING.moveMs);
      return null;
    }),
    onView(view) {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  function clear(): void {
    animator?.reset();
    logical = GearOctaState.solved();
    history.clear();
    scramble = null;
    scrambling = 0;
    show(null);
  }
  function play(m: Move, ms: number = TIMING.moveMs, record = true): void {
    logical.apply(m);
    animator!.enqueue(m, ms / speed);
    if (record) history.push(m);
    show(null);
    refresh();
  }
  function turn(corner: CornerId, amount: number): void {
    if (!animator || scrambling || animator.pending >= 5) return;
    play({ corner, amount });
  }
  function undo(): void {
    if (scrambling || !animator) return;
    const m = history.undo();
    if (m) play(m, TIMING.moveMs, false);
  }
  function redo(): void {
    if (scrambling || !animator) return;
    const m = history.redo();
    if (m) play(m, TIMING.moveMs, false);
  }
  function show(c: CornerId | null): void {
    const on = animator && !animator.busy ? c : null;
    paint(on);
    labels.setActive(on);
    if (!on) {
      tipEl.hidden = true;
      stageEl.style.cursor = '';
    }
  }
  function refresh(): void {
    // While a scramble plays, the panel follows what is on screen.
    const at = scrambling && animator ? animator.state : logical;
    panel.update({
      loading: !animator,
      solved: at.isSolved(),
      askew: at.askew(),
      moves: history.listed.map(formatMove),
      redoable: history.redoableListed.map(formatMove),
      canUndo: !scrambling && history.canUndo,
      canRedo: !scrambling && history.canRedo,
      scramble,
    });
  }

  refresh();
  requestAnimationFrame(function loop(now) {
    if (animator) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });
  bindGearOctaKeyboard({ onCorner: (c, anti) => turn(c, anti ? -1 : 1), onUndo: undo, onRedo: redo });

  // Cut the gears (WebAssembly mesh booleans and rolling-ball rounding).
  const visuals = buildVisuals(await baked('gearocta', 'timur-gear-octahedron', async () => buildGearOctaGeometry(await loadManifoldKernel(wasmUrl))));
  const anim = new GearOctaAnimator(stage.root, visuals);
  animator = anim;
  const picker = new GearOctaPicker(stageEl, stage.camera, stage.root, visuals);
  let painted: CornerId | null = null;
  paint = (c) => {
    if (c === painted) return;
    painted = c;
    const on = new Set(c ? anim.state.moving(c) : []);
    visuals.pieces.forEach((v, id) => highlight(v, on.has(id)));
    for (const k of visuals.carriers) highlight(k.visual, c !== null && k.on(c));
  };
  function hoverAt(x: number, y: number): void {
    if (anim.busy) return;
    const c = picker.pick(x, y);
    show(c);
    if (!c) return;
    tipEl.hidden = false;
    tipEl.classList.remove('is-blocked');
    tipEl.textContent = `${c} · 90°`;
    stageEl.style.cursor = 'pointer';
    const r = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
  }
  anim.onApplied = () => {
    if (scrambling) {
      panel.scrambleStep();
      scrambling--;
      if (scrambling % 4 === 0) refresh();
    }
    if (!anim.busy && pointer) hoverAt(pointer.x, pointer.y);
  };
  new GestureControls(stageEl, stage, {
    onTap(x, y, alternate) {
      const c = picker.pick(x, y);
      if (c && !anim.busy) turn(c, alternate ? -1 : 1);
    },
    onGestureStart() {
      pointer = null;
      show(null);
    },
  });
  stageEl.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0 || e.pointerType === 'touch') return;
    pointer = { x: e.clientX, y: e.clientY };
    hoverAt(e.clientX, e.clientY);
  });
  stageEl.addEventListener('pointerleave', () => {
    pointer = null;
    show(null);
  });

  // For the browser console and the screenshots.
  (window as unknown as { gearocta?: unknown }).gearocta = {
    stage,
    animator: anim,
    get busy() {
      return anim.busy;
    },
  };
  refresh();
}
