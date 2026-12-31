import { scrambleNow } from '../render/readyScrambles';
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
import { resolveAlgorithm } from './notation';
import { type Grip, tetraModel } from './pieces';
import { TetraAnimator } from './render/animator';
import { TetraLabels } from './render/labels';
import { type Highlight, buildCore, buildVisuals, highlight, loadRoundSolids } from './render/meshes';
import { TetraPicker } from './render/picking';
import { generateScramble } from './scramble';
import type { ClickMode, TetraId } from './specs';
import { TetraState, type TetraTurn, invertTurn } from './state';
import { bindTetraKeyboard } from './ui/keyboard';
import { createTetraPanel, letterGrips } from './ui/panel';
import { viewsOf } from './views';

/** One of the tetrahedra of `ids.ts`. */
export async function start(ctx: AppContext, id: TetraId): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  await loadModel(id);
  const model = tetraModel(id);
  const { spec } = model;
  document.title = `${spec.name} · 3D simulator`;

  const stage = createStage(stageEl, viewsOf(id), 'corner');
  const progress = (done: number, of: number) => {
    panelEl.innerHTML = `<p class="hint" role="status">Cutting the pieces of the ${spec.name}: ${done} of ${of} kinds</p>`;
  };
  const visuals = buildVisuals(model, spec.round ? await baked('tetra', id, () => loadRoundSolids(model, () => loadManifoldKernel(wasmUrl), progress)) : []);
  const core = buildCore(model);
  if (core) stage.root.add(core);
  const animator = new TetraAnimator(stage.root, visuals, model);
  const picker = new TetraPicker(stageEl, stage.camera, stage.root, visuals);
  const labels = new TetraLabels(stage.root, model);
  labels.setVisible(false);

  const history = new MoveHistory<TetraTurn>(invertTurn);
  /** The state after every queued turn. */
  let logical = TetraState.solved(model);
  let mode: ClickMode['id'] | null = spec.modes[0]?.id ?? null;
  let speed = 1;
  let scramble: readonly string[] | null = null;
  /** Turns of a scramble still to be played; clicks wait for them. */
  let scrambling = 0;
  let pointer: { x: number; y: number } | null = null;
  let flashUntil = 0;

  const panel = createTetraPanel(panelEl, model, {
    onMode: setMode,
    onGrip: (g, alt) => turnGrip(model.gripById.get(g)!, alt),
    onHoverGrip: (g) => show(g ? model.gripById.get(g)! : null),
    onScramble() {
      const s = scrambleNow('tetra', () => ({ turns: generateScramble(model, (Math.random() * 2 ** 32) >>> 0).turns }));
      clear();
      scramble = s.turns.map((t) => t.label);
      scrambling = s.turns.length;
      // The scramble is part of the history, so undoing it all leads back to solved.
      for (const t of s.turns) {
        animator.enqueue(t, TIMING.scrambleMoveMs / speed);
        history.mix(t);
      }
      for (const t of s.turns) logical.apply(t);
      refresh();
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
    animator.reset();
    logical = TetraState.solved(model);
    history.clear();
    scramble = null;
    scrambling = 0;
    show(null);
  }

  function play(t: TetraTurn, ms: number = TIMING.moveMs, record = true): void {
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

  function setMode(m: ClickMode['id']): void {
    mode = m;
    refresh();
    hoverAgain();
  }

  /** What a click may turn in the present mode. */
  const offered = (g: Grip): boolean => {
    if (mode !== 'inner' && mode !== 'outer') return true;
    // On the Trefoil the halves are the inner part, on the Volcanoes the two layers in between; discs and tips count as inner too.
    const inner = g.hi !== null || g.order === 4 || (spec.round !== undefined && /[a-z]$/.test(g.id));
    return inner === (mode === 'inner');
  };

  function nextTurn(state: TetraState, g: Grip, alternate: boolean): TetraTurn | null {
    const dir = alternate ? -1 : 1;
    if (g.jumbles && mode === 'stop') return state.stops(g.index, dir)[0]?.turn ?? null;
    return state.stepTurn(g.index, dir);
  }

  function turnGrip(g: Grip, alternate: boolean): void {
    if (scrambling || animator.pending >= 5) return;
    const c = logical.check(g.index);
    const t = c.ok ? nextTurn(logical, g, alternate) : null;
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
    const g = picker.pick(x, y, animator.state, offered);
    show(g);
    tipEl.hidden = !g;
    stageEl.style.cursor = g ? 'pointer' : '';
    if (!g) return;
    const ok = animator.state.canTurn(g.index);
    const t = ok ? nextTurn(animator.state, g, false) : null;
    tipEl.textContent = t ? `${t.label} · ${((Math.abs(t.angle) * 180) / Math.PI).toFixed(1).replace('.0', '')}°` : `${g.id} blocked`;
    tipEl.classList.toggle('is-blocked', !t);
    const r = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 16}px)`;
  }
  function hoverAgain(): void {
    if (pointer) hoverAt(pointer.x, pointer.y);
    else show(null);
  }

  /** The parts that a click cannot turn now, one way or the other. */
  const stuck = (at: TetraState, alternate: boolean): Set<string> =>
    new Set(model.grips.filter((g) => {
      if (!at.canTurn(g.index)) return true;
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
      const g = picker.pick(x, y, logical, offered);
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
  bindTetraKeyboard(letterGrips(model), {
    onFace(letter, alternate) {
      const g = model.gripById.get(letter);
      if (g) turnGrip(g, alternate);
    },
    onToggleMode() {
      const other = spec.modes.find((m) => m.id !== mode);
      if (other) setMode(other.id);
    },
    onUndo: undo,
    onRedo: redo,
  });

  // For the browser console and the photo layover.
  (window as unknown as { tetra?: unknown }).tetra = {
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
