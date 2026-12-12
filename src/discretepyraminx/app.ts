import * as THREE from 'three';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { LOOK, TIMING } from './config';
import { EDGES, EDGE_NAMES, EDGE_OF_FACE } from './geometry';
import { type Notated, coreMove, edgeMove, invertNotated, parseAlgorithm } from './notation';
import { DiscreteAnimator } from './render/animator';
import { EdgeLabels } from './render/labels';
import { type Highlight, buildVisuals, setHighlight } from './render/meshes';
import { DiscretePicker } from './render/picking';
import { generateScramble } from './scramble';
import { DiscreteState } from './state';
import { bindDiscreteKeyboard } from './ui/keyboard';
import { DISCRETE_VIEWS } from './views';
import { type DiscretePanel, type DiscreteStatus, createDiscretePanel } from './ui/panel';

/** The LimCube Discrete Pyraminx app. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'LimCube Discrete Pyraminx · 3D simulator';

  const history = new MoveHistory<Notated>(invertNotated);
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambleLeft = 0;
  let hovered: number | null = null;
  /** The state after every queued move: new moves are checked against it. */
  let logical = DiscreteState.solved();

  const stage = createStage(stageEl, DISCRETE_VIEWS, 'corner');
  const labels = new EdgeLabels(stage.root);

  const { halves, cells, core } = buildVisuals();
  stage.root.add(core);
  const animator = new DiscreteAnimator(stage.root, halves, cells, DiscreteState.solved());

  let panel!: DiscretePanel;
  panel = createDiscretePanel(panelEl, {
    onMove: (label) => playLabel(label),
    onHoverEdge: (e) => hover(e, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (!text.trim()) return "Type some moves first, e.g. UR+ UL- FR+ FL- *UF.";
      const p = parseAlgorithm(text);
      if (!p.ok) return p.error;
      // Check the whole sequence against a copy first, so a blocked move leaves everything untouched.
      const probe = logical.clone();
      for (const n of p.moves) {
        const c = probe.check(n.move);
        if (!c.ok) return `${n.label} is blocked: ${describeBlockers(c.blockers)}.`;
        probe.apply(n.move);
      }
      for (const n of p.moves) enqueue(n);
      return null;
    },
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  let lastStatus: DiscreteStatus = { loading: false, solved: true, pyramid: true, displaced: 0, coreFree: [] };
  refresh(lastStatus);
  requestAnimationFrame(function loop(now) {
    animator.update(now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const picker = new DiscretePicker(stage, halves, () => animator.visualState, {
    onHover: (edge, x, y) => hover(edge, { x, y }),
    onTurn: (edge, alt) => playMove(edgeMove(edge, alt ? -1 : 1)),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindDiscreteKeyboard({ onMove: (label) => playLabel(label), onUndo: undo, onRedo: redo });

  animator.onApplied = () => {
    if (scrambleLeft > 0) {
      scrambleLeft--;
      panel.setPlayed((scrambleMoves?.length ?? 0) - scrambleLeft);
    }
    if (hovered !== null) hover(hovered, null);
  };

  // ---------------------------------------------------------------- moves

  function describeBlockers(ids: readonly number[]): string {
    const names = [...new Set(ids.map((id) => EDGE_NAMES[EDGE_OF_FACE[logical.halves[id].face]]))];
    return names.length ? `the ${names.join(', ')} bar${names.length > 1 ? 's' : ''} must point along the axis first` : 'nothing to turn';
  }

  function playLabel(label: string) {
    const p = parseAlgorithm(label);
    if (p.ok && p.moves[0]) playMove(p.moves[0]);
  }

  function playMove(n: Notated) {
    const c = logical.check(n.move);
    if (!c.ok) {
      panel.flash(`${n.label} can't turn: ${describeBlockers(c.blockers)}.`);
      flashBlockers(c.blockers);
      return;
    }
    enqueue(n);
  }

  function enqueue(n: Notated, record = true) {
    logical.apply(n.move);
    animator.enqueue(n, TIMING.moveMs / speed);
    if (record) history.push(n);
    scheduleStatus();
  }

  function undo() {
    const m = history.undo();
    if (m) enqueue(m, false);
  }

  function redo() {
    const m = history.redo();
    if (m) enqueue(m, false);
  }

  function restart() {
    logical = DiscreteState.solved();
    animator.reset(DiscreteState.solved());
    history.clear();
    scrambleMoves = null;
    scrambleLeft = 0;
  }

  function reset() {
    restart();
    hover(hovered, null);
    scheduleStatus();
  }

  function scramble() {
    const s = generateScramble(mulberry32((Math.random() * 2 ** 32) >>> 0));
    restart();
    // Every scramble move is played and listed; the state never jumps.
    for (const n of s.moves) {
      logical.apply(n.move);
      animator.enqueue(n, TIMING.scrambleMs / speed);
    }
    scrambleMoves = s.moves.map((n) => n.label);
    scrambleLeft = s.moves.length;
    scheduleStatus();
    panel.setPlayed(0);
  }

  // ---------------------------------------------------------------- feedback

  let flashUntil = 0;
  function highlightAll(f: (id: number) => Highlight, g: (id: number) => Highlight = () => 'none') {
    halves.forEach((v, id) => setHighlight(v, f(id)));
    cells.forEach((v, id) => setHighlight(v, g(id)));
  }

  function flashBlockers(blockers: readonly number[]) {
    const set = new Set(blockers);
    highlightAll((id) => (set.has(id) ? 'blocker' : 'none'));
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(edge: number | null, at: { x: number; y: number } | null) {
    hovered = edge;
    if (performance.now() < flashUntil) return;
    if (edge === null || animator.busy) {
      highlightAll(() => 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const face = EDGES[edge].face;
    const on = new Set(st.onFace(face));
    highlightAll((id) => (on.has(id) ? 'moving' : 'none'));
    labels.setActive(edge);
    if (at) {
      tipEl.textContent = `${EDGE_NAMES[edge]} bar · +45° (Shift: −45°)`;
      tipEl.classList.remove('is-blocked');
      const box = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - box.left + 14}px, ${at.y - box.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  // ---------------------------------------------------------------- status

  let statusTimer = 0;
  function scheduleStatus() {
    refresh(lastStatus);
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      lastStatus = computeStatus(logical);
      refresh(lastStatus);
    }, 30);
  }

  function computeStatus(st: DiscreteState): DiscreteStatus {
    const coreFree = EDGE_NAMES.filter((_, e) => st.canMove(coreMove(e, 1).move)).map((n) => '*' + n);
    return { solved: st.isSolved(), pyramid: st.isPyramid(), displaced: st.displaced(), coreFree };
  }

  function refresh(status: DiscreteStatus) {
    panel.update({
      moves: history.moves,
      redoable: history.redoable,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleMoves,
      status,
    });
  }

  scheduleStatus();

  // Handy for debugging in the browser console.
  Object.assign(window as unknown as Record<string, unknown>, {
    discrete: {
      stage,
      THREE,
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      get busy() {
        return animator.busy;
      },
      /** Play an algorithm, e.g. discrete.play("UR+ UL- FR+ FL- *UF"). */
      play(text: string) {
        const p = parseAlgorithm(text);
        if (!p.ok) return p.error;
        for (const n of p.moves) playMove(n);
        return 'ok';
      },
    },
  });
  void LOOK;
}
