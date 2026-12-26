import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { createStage } from '../render/scene';
import { PUZZLE_NAME, TIMING } from './config';
import { CORNERS } from './geometry';
import { type Move, SPIN, formatMove, invertMove, parseAlgorithm } from './notation';
import { TimurGearSkewbAnimator } from './render/animator';
import { CornerLabels } from './render/labels';
import { buildVisuals, highlight } from './render/meshes';
import { TimurGearSkewbPicker } from './render/picking';
import { buildSkewbGeometry } from './render/solids';
import { generateScramble } from './scramble';
import { TimurGearSkewbState } from './state';
import { bindKeyboard } from './ui/keyboard';
import { createPanel } from './ui/panel';
import { VIEWS } from './views';

/** The Timur Gear Skewb. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = `${PUZZLE_NAME} · 3D simulator`;
  const stage = createStage(stageEl, VIEWS, 'corner');
  const labels = new CornerLabels(stage.root);
  labels.setVisible(false);

  const history = new MoveHistory<Move>(invertMove);
  /** The state after every queued turn. */
  let logical = TimurGearSkewbState.solved();
  let animator: TimurGearSkewbAnimator | null = null;
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let paint: (c: number | null) => void = () => {};

  const panel = createPanel(panelEl, {
    onTurn: turn,
    onHover: (c) => show(c),
    onScramble() {
      if (!animator) return;
      clear();
      const moves = scrambleNow('timurgearskewb', () => generateScramble((Math.random() * 2 ** 32) >>> 0));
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
      if (!text.trim()) return "Type some moves first, e.g. UFR UFL' G.";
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
    logical = TimurGearSkewbState.solved();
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
  function turn(corner: number, dir: 1 | -1): void {
    if (!animator || scrambling || animator.pending >= 5) return;
    play({ corner, dir });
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
  function show(c: number | null): void {
    const on = animator && !animator.busy ? c : null;
    paint(on);
    labels.setActive(on);
    if (on === null) {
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
      raised: at.raised(),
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
  bindKeyboard({ onTurn: turn, onUndo: undo, onRedo: redo });

  // Cut the gears (WebAssembly mesh booleans and rolling-ball rounding).
  const visuals = buildVisuals(await baked('timurgearskewb', 'timur-gear-skewb', async () => buildSkewbGeometry(await loadManifoldKernel(wasmUrl))));
  const anim = new TimurGearSkewbAnimator(stage.root, visuals);
  animator = anim;
  const picker = new TimurGearSkewbPicker(stageEl, stage.camera, stage.root, visuals);
  let painted: number | null = null;
  paint = (c) => {
    if (c === painted) return;
    painted = c;
    const on = new Set(c === null ? [] : c === SPIN ? anim.state.driven({ corner: SPIN }) : anim.state.half(c));
    for (const v of visuals.bodies) highlight(v, on.has(v.piece) && (c !== SPIN || v.gear));
  };
  function hoverAt(x: number, y: number): void {
    if (anim.busy) return;
    const c = picker.pick(x, y, anim.state);
    show(c);
    if (c === null) return;
    tipEl.hidden = false;
    tipEl.classList.remove('is-blocked');
    tipEl.textContent = `${CORNERS[c].name} · 120°`;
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
      const c = picker.pick(x, y, anim.state);
      if (c !== null && !anim.busy) turn(c, alternate ? -1 : 1);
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
  (window as unknown as { timurgearskewb?: unknown }).timurgearskewb = {
    stage,
    animator: anim,
    visuals,
    get busy() {
      return anim.busy;
    },
  };
  refresh();
}
