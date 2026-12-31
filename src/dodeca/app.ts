import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { baked } from '../render/baked';
import { loadModel } from '../render/loadModel';
import { loadManifoldKernel } from '../render/manifold';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { TIMING } from './config';
import { codeText } from './crazy';
import { resolveAlgorithm } from './notation';
import type { DodecaId } from './ids';
import { type Grip, dodecaModel } from './model';
import { DodecaAnimator } from './render/animator';
import { DodecaLabels } from './render/labels';
import { type Highlight, buildVisuals, highlight, solidsOf } from './render/meshes';
import { DodecaPicker } from './render/picking';
import { Scrambler } from './scrambler';
import { DodecaState, type Turn, invertTurn } from './state';
import { bindDodecaKeyboard } from './ui/keyboard';
import { type ClickMode, createDodecaPanel } from './ui/panel';
import { viewsOf } from './views';

/** One of the puzzles of `ids.ts`. */
export async function start(ctx: AppContext, id: DodecaId): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  await loadModel(id);
  const model = dodecaModel(id);
  const { spec } = model;
  document.title = `${spec.name} · 3D simulator`;

  const stage = createStage(stageEl, viewsOf(spec), 'corner');
  const visuals = buildVisuals(model, await baked('dodeca', id, async () => solidsOf(await loadManifoldKernel(wasmUrl), model)));
  const animator = new DodecaAnimator(stage.root, visuals, model);
  const picker = new DodecaPicker(stageEl, stage.camera, stage.root, visuals);
  const labels = new DodecaLabels(stage.root, model);
  labels.setVisible(false);

  const history = new MoveHistory<Turn>(invertTurn);
  /** The state after every queued turn. */
  let logical = DodecaState.solved(model);
  const halves = (spec.jumbles && model.grips[0].order > 1) || model.grips.some((g) => g.stops);
  let mode: ClickMode | null = halves ? 'step' : null;
  const scrambler = new Scrambler(id);
  /** Counts up whenever the puzzle is put back, so that a scramble that comes too late is dropped. */
  let round = 0;
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let flashUntil = 0;

  const panel = createDodecaPanel(panelEl, model, {
    onMode: setMode,
    onGrip: (g, alt) => turnGrip(model.gripById.get(g)!, alt),
    onHoverGrip: (g) => show(g ? model.gripById.get(g)! : null),
    onScramble() {
      clear();
      refresh();
      const now = round;
      // The first scramble may still be in the making.
      panel.flash('Working out a scramble …', 60000);
      scrambler.request((s) => {
        if (now === round) panel.flash('');
        if (now !== round || history.moves.length) return;
        scramble = s.turns.map((t) => t.label);
        scrambling = s.turns.length;
        const ms = Math.min(TIMING.scrambleMoveMs, TIMING.scrambleMs / s.turns.length);
        for (const t of s.turns) {
          logical.apply(t);
          animator.enqueue(t, ms / speed);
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
      if (!text.trim()) return `Type some moves first, e.g. ${spec.example}.`;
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
    round++;
    panel.flash('');
    animator.reset();
    logical = DodecaState.solved(model);
    history.clear();
    scramble = null;
    scrambling = 0;
    show(null);
  }

  function play(t: Turn, ms: number = TIMING.moveMs, record = true): void {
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

  function nextTurn(state: DodecaState, g: Grip, alternate: boolean): Turn | null {
    const dir = alternate ? -1 : 1;
    if ((spec.jumbles || g.stops) && mode !== 'step') return state.stops(g.index, dir)[0] ?? null;
    return state.stepTurn(g.index, dir);
  }

  function turnGrip(g: Grip, alternate: boolean): void {
    if (scrambling || animator.pending >= 5) return;
    const c = logical.check(g.index);
    const t = c.ok ? nextTurn(logical, g, alternate) : null;
    if (t && !logical.within(t)) {
      panel.flash(`${g.id} is at its stop. It only turns back from here: ${alternate ? 'click' : 'Shift-click or right-click'}.`);
      return;
    }
    if (t) {
      play(t);
      return;
    }
    panel.flash(c.ok ? `${g.id} has nowhere to stop in that direction.` : `${g.id} is blocked: ${c.blockers.length} piece${c.blockers.length === 1 ? '' : 's'} across its cut.`);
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
    const ok = animator.state.canTurn(g.index);
    const t = ok ? nextTurn(animator.state, g, false) : null;
    tipEl.textContent = t && !animator.state.within(t) ? `${g.id} is at its stop, turns back with Shift` : t ? `${t.label} · ${((Math.abs(t.angle) * 180) / Math.PI).toFixed(1).replace('.0', '')}°${g.code ? `, ${codeText(g.code)}` : ''}` : `${g.id} blocked`;
    tipEl.classList.toggle('is-blocked', !t);
    const r = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
  }
  function hoverAgain(): void {
    if (pointer) hoverAt(pointer.x, pointer.y);
    else show(null);
  }

  /** The parts that a click cannot turn now, one way or the other. */
  const stuck = (at: DodecaState, alternate: boolean): Set<string> =>
    new Set(model.grips.filter((g) => {
      if (!at.canTurn(g.index)) return true;
      const t = nextTurn(at, g, alternate);
      return !t || !at.within(t);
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
      tints: spec.tinted ? at.faceColours() : null,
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
  bindDodecaKeyboard({
    onFace(letter, alternate) {
      const g = model.gripById.get(letter);
      if (g) turnGrip(g, alternate);
    },
    onToggleMode() {
      if (halves) setMode(mode === 'step' ? 'stop' : 'step');
    },
    onUndo: undo,
    onRedo: redo,
  });

  // For the browser console and the photo layover.
  (window as unknown as { dodeca?: unknown }).dodeca = {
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
