import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { TIMING } from './config';
import { resolveAlgorithm } from './notation';
import { type Grip, etoModel } from './pieces';
import { EtoAnimator } from './render/animator';
import { EtoLabels } from './render/labels';
import { type Highlight, buildVisuals, highlight } from './render/meshes';
import { EtoPicker } from './render/picking';
import { EtoScrambler, createScrambleWorker } from './scrambler';
import { EtoState, type EtoTurn, invertTurn } from './state';
import { bindEtoKeyboard } from './ui/keyboard';
import { type ClickMode, EXAMPLE, NAME, createEtoPanel } from './ui/panel';
import { VIEWS } from './views';

/** Eitan & LanLan Edge Turning Octahedron. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const model = etoModel();
  document.title = `${NAME} · 3D simulator`;

  const stage = createStage(stageEl, VIEWS, 'corner');
  const visuals = buildVisuals(model);
  const animator = new EtoAnimator(stage.root, visuals, model);
  const picker = new EtoPicker(stageEl, stage.camera, stage.root, visuals);
  const labels = new EtoLabels(stage.root, model);
  labels.setVisible(false);

  const scrambler = new EtoScrambler(createScrambleWorker);
  const history = new MoveHistory<EtoTurn>(invertTurn);
  /** The state after every queued turn. */
  let logical = EtoState.solved(model);
  let mode: ClickMode = 'stop';
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let flashUntil = 0;

  const panel = createEtoPanel(panelEl, model, {
    onMode: setMode,
    onGrip: (g, alt) => turnGrip(model.gripById.get(g)!, alt),
    onHoverGrip: (g) => show(g ? model.gripById.get(g)! : null),
    onScramble() {
      clear();
      refresh();
      panel.preparing(true);
      scrambler.request((turns) => {
        clear();
        scramble = turns.map((t) => t.label);
        scrambling = turns.length;
        for (const t of turns) {
          animator.enqueue(t, TIMING.scrambleMoveMs / speed);
          logical.apply(t);
        }
        refresh();
      });
    },
    onReset() {
      clear();
      refresh();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (scrambling) return 'Wait until the scramble has been played.';
      if (!text.trim()) return `Type some moves first, e.g. ${EXAMPLE}.`;
      const r = resolveAlgorithm(logical, text);
      if (r.error) return r.error;
      for (const t of r.turns) play(t, r.turns.length > 6 ? TIMING.fastMoveMs : TIMING.moveMs);
      return null;
    },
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
    animator.reset();
    logical = EtoState.solved(model);
    history.clear();
    scrambler.cancel();
    panel.preparing(false);
    scramble = null;
    scrambling = 0;
    show(null);
  }

  function play(t: EtoTurn, ms: number = TIMING.moveMs, record = true): void {
    logical.apply(t);
    animator.enqueue(t, ms / speed);
    if (record) history.push(t);
    show(null);
    refresh();
  }

  function undo(): void {
    if (scrambling) return;
    const t = history.undo();
    if (t) play(t, TIMING.moveMs, false);
  }
  function redo(): void {
    if (scrambling) return;
    const t = history.redo();
    if (t) play(t, TIMING.moveMs, false);
  }

  function setMode(m: ClickMode): void {
    mode = m;
    refresh();
    hoverAgain();
  }

  function nextTurn(state: EtoState, g: Grip, alternate: boolean): EtoTurn | null {
    const dir = alternate ? -1 : 1;
    return mode === 'stop' ? (state.stops(g.index, dir)[0]?.turn ?? null) : state.halfTurn(g.index, dir);
  }

  function turnGrip(g: Grip, alternate: boolean): void {
    if (scrambling || animator.pending >= 5) return;
    const c = logical.check(g.index);
    const t = c.ok ? nextTurn(logical, g, alternate) : null;
    if (t) {
      play(t);
      return;
    }
    panel.flash(!c.ok ? `${g.id} is blocked: ${c.blockers.length} piece${c.blockers.length === 1 ? ' is' : 's are'} in the way.` : mode === 'stop' ? `${g.id} has nowhere to stop in that direction.` : `${g.id} cannot turn right over here.`);
    paint(c.blockers, 'blocker');
    flashUntil = performance.now() + 700;
    window.setTimeout(hoverAgain, 720);
  }

  function paint(ids: readonly number[], how: Highlight): void {
    const set = new Set(ids);
    for (const v of visuals) highlight(v, set.has(v.id) ? how : 'none');
  }

  function show(g: Grip | null): void {
    if (performance.now() < flashUntil) return;
    if (!g || animator.busy) {
      paint([], 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      stageEl.style.cursor = '';
      return;
    }
    const c = animator.state.check(g.index);
    paint(c.ok ? c.moving : c.blockers, c.ok ? 'moving' : 'blocker');
    labels.setActive(g.id, !c.ok);
  }

  function hoverAt(x: number, y: number): void {
    if (animator.busy || performance.now() < flashUntil) return;
    const g = picker.pick(x, y, animator.state);
    show(g);
    tipEl.hidden = !g;
    stageEl.style.cursor = g ? 'pointer' : '';
    if (!g) return;
    const t = nextTurn(animator.state, g, false);
    tipEl.textContent = t ? `${t.label} · ${((Math.abs(t.angle) * 180) / Math.PI).toFixed(1).replace('.0', '')}°` : animator.state.canTurn(g.index) ? `${g.id} not this way` : `${g.id} blocked`;
    tipEl.classList.toggle('is-blocked', !t);
    const r = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
  }
  function hoverAgain(): void {
    if (pointer) hoverAt(pointer.x, pointer.y);
    else show(null);
  }

  /** The parts that a click cannot turn now, one way or the other. */
  const stuck = (at: EtoState, alternate: boolean): Set<string> =>
    new Set(model.grips.filter((g) => {
      if (!at.check(g.index).ok) return true;
      return !nextTurn(at, g, alternate);
    }).map((g) => g.id));

  function refresh(): void {
    // While a scramble plays, the panel follows what is on screen.
    const at = scrambling ? animator.state : logical;
    panel.update({
      mode,
      solved: at.isSolved(),
      out: at.protruding(),
      blocked: stuck(at, false),
      blockedBack: stuck(at, true),
      moves: history.listed.map((t) => t.label),
      redoable: history.redoableListed.map((t) => t.label),
      canUndo: !scrambling && history.canUndo,
      canRedo: !scrambling && history.canRedo,
      scramble,
    });
  }

  animator.onApplied = () => {
    if (scrambling) {
      panel.scrambleStep();
      if (--scrambling % 8 === 0) refresh();
    }
    if (!animator.busy) hoverAgain();
  };

  new GestureControls(stageEl, stage, {
    onTap(x, y, alternate) {
      const g = picker.pick(x, y, logical);
      if (g && !animator.busy) turnGrip(g, alternate);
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
  bindEtoKeyboard({
    onEdge: (id, alternate) => turnGrip(model.gripById.get(id)!, alternate),
    onToggleMode: () => setMode(mode === 'stop' ? 'half' : 'stop'),
    onUndo: undo,
    onRedo: redo,
  });

  // For the browser console and the photo layover.
  (window as unknown as { eto?: unknown }).eto = {
    model,
    stage,
    get state() {
      return animator.state;
    },
    get busy() {
      return animator.busy;
    },
  };

  refresh();
  requestAnimationFrame(function loop(now) {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });
}
