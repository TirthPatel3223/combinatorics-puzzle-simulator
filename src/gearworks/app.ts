import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { createStage } from '../render/scene';
import type { GearworkId } from './ids';
import { type Move, applyAll, invertMove, mulberry32 } from './machine';
import { parseAlgorithm } from './notation';
import { GearworkAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildVisuals, highlight } from './render/meshes';
import { GearworkPicker } from './render/picking';
import { buildGeometry } from './render/solids';
import { TIMING, specOf } from './specs';
import { bindKeyboard } from './ui/keyboard';
import { createPanel } from './ui/panel';
import { VIEWS } from './views';

/** Starts one of the gear puzzles of this engine. */
export async function start(ctx: AppContext, id: GearworkId): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const spec = specOf(id);
  const machine = spec.machine();
  document.title = `${spec.title} · 3D simulator`;
  const stage = createStage(stageEl, VIEWS, 'corner');
  const labels = new AxisLabels(stage.root, machine.labels, spec.look.scale * (spec.body.kind === 'timur' ? 1 : spec.id === 'sam-gear-orbit-city-cube' ? 1.42 : 1.12));
  labels.setVisible(false);

  const history = new MoveHistory<Move>(invertMove);
  /** The state after every queued turn. */
  let logical = machine.solved();
  let animator: GearworkAnimator | null = null;
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let paint: (m: Move | null) => void = () => {};

  const panel = createPanel(panelEl, spec, machine, {
    onTurn: turn,
    onHover: (m) => show(m),
    onScramble() {
      if (!animator) return;
      clear();
      const moves = scrambleNow('gearworks', () => machine.scramble(mulberry32((Math.random() * 2 ** 32) >>> 0)));
      scramble = moves.map(machine.format);
      scrambling = moves.length;
      for (const m of moves) animator.enqueue(m, TIMING.scrambleMoveMs / speed);
      applyAll(machine, logical, moves);
      refresh();
    },
    onReset() {
      clear();
      refresh();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!animator) return 'The pieces are still being cut.';
      if (scrambling) return 'Wait until the scramble has been played.';
      if (!text.trim()) return `Type some moves first, e.g. ${spec.example}`;
      const moves = parseAlgorithm(machine, text);
      if ('error' in moves) return moves.error;
      const probe = [...logical];
      for (const [i, m] of moves.entries()) {
        const why = machine.blocked(probe, m);
        if (why) return `Move ${i + 1}: ${why}`;
        machine.apply(probe, m);
      }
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
    logical = machine.solved();
    history.clear();
    scramble = null;
    scrambling = 0;
    show(null);
  }
  function play(m: Move, ms: number = TIMING.moveMs, record = true): void {
    machine.apply(logical, m);
    animator!.enqueue(m, ms / speed);
    if (record) history.push(m);
    show(null);
    refresh();
  }
  function turn(m: Move): void {
    if (!animator || scrambling || animator.pending >= 5) return;
    const why = machine.blocked(logical, m);
    if (why) panel.flash(why);
    else play(m);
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
  function show(m: Move | null): void {
    const on = animator && !animator.busy ? m : null;
    paint(on);
    labels.setActive(on && on.name);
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
      solved: machine.isSolved(at),
      line: machine.status(at),
      blocked: scrambling ? [] : machine.labels.map((l) => l.name).filter((name) => machine.blocked(at, { name, n: 1 })),
      moves: history.listed.map(machine.format),
      redoable: history.redoableListed.map(machine.format),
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
  bindKeyboard([...new Set(machine.groups.flatMap((g) => g.rows.flat().map((m) => m.name)))], { onTurn: turn, onUndo: undo, onRedo: redo });

  // Cut the pieces (WebAssembly mesh booleans and rolling-ball rounding).
  const visuals = buildVisuals(spec, machine, await baked('gearworks', id, async () => buildGeometry(await loadManifoldKernel(wasmUrl), spec)));
  const anim = new GearworkAnimator(stage.root, machine, visuals);
  animator = anim;
  const picker = new GearworkPicker(stageEl, stage.camera, stage.root, machine, visuals);
  let painted: string | null = null;
  /** Lights up what a turn moves, as far as it turns the whole way or rolls. */
  paint = (m) => {
    if ((m && m.name) === painted) return;
    painted = m && m.name;
    for (const v of visuals.bodies) highlight(v, m !== null && moves(v.id, m));
  };
  function moves(body: number, m: Move): boolean {
    const [a, b] = [machine.place(anim.state, body), machine.place(anim.state, body, { name: m.name, n: 1 }, 0.5)];
    return a.m.some((x, i) => Math.abs(x - b.m[i]) > 1e-6);
  }
  function hoverAt(x: number, y: number): void {
    if (anim.busy) return;
    const m = picker.pick(x, y, anim.state);
    show(m);
    if (m === null) return;
    const why = machine.blocked(anim.state, m);
    tipEl.hidden = false;
    tipEl.classList.toggle('is-blocked', !!why);
    tipEl.textContent = why ?? machine.format(m);
    stageEl.style.cursor = why ? 'not-allowed' : 'pointer';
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
      const m = picker.pick(x, y, anim.state);
      if (m !== null && !anim.busy) turn(alternate ? invertMove(m) : m);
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
  (window as unknown as { gearworks?: unknown }).gearworks = {
    stage,
    machine,
    animator: anim,
    visuals,
    get busy() {
      return anim.busy;
    },
  };
  refresh();
}
