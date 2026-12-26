import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { EDGES, type EdgeName } from './geometry';
import {
  type AppliedTurn,
  type Notated,
  formatTurn,
  invertTurn,
  parseTurns,
  resolveAlgorithm,
  resolveTurn,
} from './notation';
import { type PieceKind, buildModel } from './pieces';
import { DecethAnimator } from './render/animator';
import { EdgeLabels } from './render/labels';
import { buildCore, buildVisuals, setHighlight } from './render/meshes';
import { DecethPicker } from './render/picking';
import { type ScrambleKind, generateScramble, scrambleMoveMs } from './scramble';
import { DecethState, type Layer } from './state';
import { bindDecethKeyboard } from './ui/keyboard';
import { type DecethStatus, type DecethView, type ScrambleView, type TurnMode, createDecethPanel } from './ui/panel';

/** Camera presets in the puzzle frame (x = R, y = U, z = F). */
const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
export const DECETH_VIEWS: Readonly<Record<DecethView, ViewPreset>> = {
  // U on top, F front-left, R front-right (like the retail photos).
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // The UF edge towards the viewer.
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const KIND_LABEL: Readonly<Record<PieceKind, string>> = {
  corner: 'a corner',
  edge: 'an edge piece',
  centre: 'a centre',
  inner: 'an inner triangle',
  chiral: 'a side triangle',
  hidden: 'a hidden inner piece',
};

/** The MF8 DeCETH Cube app. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'MF8 DeCETH Cube · 3D simulator';

  const model = buildModel();
  const history = new MoveHistory<AppliedTurn>(invertTurn);
  let mode: TurnMode = 'half';
  let layer: Layer = 'cap';
  let speed = 1;
  let scrambleView: ScrambleView | null = null;
  /** Scramble turns still being played. */
  let playing = 0;
  let hovered: EdgeName | null = null;
  /** The state after every queued turn: new turns are resolved against it. */
  let logical = DecethState.solved(model);

  const stage = createStage(stageEl, DECETH_VIEWS, 'corner');
  const labels = new EdgeLabels(stage.root);
  const visuals = buildVisuals(model);
  stage.root.add(buildCore());
  const animator = new DecethAnimator(stage.root, visuals, DecethState.solved(model));

  const panel = createDecethPanel(panelEl, {
    onMode: setMode,
    onLayer: setLayer,
    onEdgeButton: turnEdge,
    onHoverEdge: (edge) => hover(edge, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!text.trim()) return 'Type some moves first, e.g. UF UR UF UR.';
      const p = parseTurns(text);
      if (!p.ok) return p.error;
      const r = resolveAlgorithm(logical, p.turns);
      if (!r.ok) return r.error;
      for (const t of r.turns) enqueue(t);
      return null;
    }),
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  const picker = new DecethPicker(
    stage,
    visuals,
    () => animator.visualState,
    () => layer,
    { onHover: (edge, x, y) => hover(edge, { x, y }), onTurn: turnEdge },
  );
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindDecethKeyboard({
    onEdge: turnEdge,
    onToggleMode: () => setMode(mode === 'half' ? 'jumble' : 'half'),
    onToggleLayer: () => setLayer(layer === 'cap' ? 'slice' : 'cap'),
    onUndo: undo,
    onRedo: redo,
  });

  animator.onApplied = () => {
    picker.invalidate();
    if (playing > 0 && scrambleView) {
      playing = Math.max(0, playing - 1);
      panel.progress(playing ? scrambleView.moves.length - playing : null, scrambleView.moves.length);
      if (!playing) refresh();
    }
    if (hovered) hover(hovered, null);
  };

  requestAnimationFrame(function loop(now) {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  // ---------------------------------------------------------------- turning

  function notated(edge: EdgeName, alternate: boolean): Notated {
    return { edge, layer, kind: mode === 'half' ? 'half' : 'stop', dir: alternate ? -1 : 1 };
  }

  function describeBlockers(blockers: readonly number[]): string {
    if (!blockers.length) return 'no stop to turn to';
    const names = [...new Set(blockers.map((i) => KIND_LABEL[model.pieces[i].kind]))];
    return `jammed by ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`;
  }

  function turnEdge(edge: EdgeName, alternate: boolean) {
    const n = notated(edge, alternate);
    const r = resolveTurn(logical, n);
    if (!r.ok) {
      panel.flash(`${formatTurn(n)} can't turn: ${describeBlockers(r.blockers)}.`);
      flashBlockers(r.blockers);
      return;
    }
    enqueue(r.turn);
  }

  function enqueue(t: AppliedTurn, record = true) {
    logical.apply(t, false);
    animator.enqueue(t, TIMING.moveMs / speed);
    if (record) history.push(t);
    refresh();
  }

  function undo() {
    const m = history.undo();
    if (m) enqueue(m, false);
  }

  function redo() {
    const m = history.redo();
    if (m) enqueue(m, false);
  }

  /** Drop whatever is playing and show a solved cube. */
  function clearBoard() {
    logical = DecethState.solved(model);
    animator.reset(DecethState.solved(model));
    picker.invalidate();
    history.clear();
    playing = 0;
    scrambleView = null;
  }

  function reset() {
    clearBoard();
    hover(hovered, null);
    refresh();
  }

  function scramble(kind: ScrambleKind) {
    clearBoard();
    const s = generateScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0), kind);
    const perMove = scrambleMoveMs(s.turns.length) / speed;
    for (const t of s.turns) {
      logical.apply(t, false);
      animator.enqueue(t, perMove, true);
    }
    scrambleView = { kind, moves: s.turns.map(formatTurn) };
    playing = s.turns.length;
    hover(null, null);
    refresh();
    panel.progress(0, playing);
  }

  function setMode(m: TurnMode) {
    mode = m;
    hover(hovered, null);
    refresh();
  }

  function setLayer(l: Layer) {
    layer = l;
    picker.invalidate();
    hover(hovered, null);
    refresh();
  }

  // ---------------------------------------------------------------- feedback

  let flashUntil = 0;
  function flashBlockers(blockers: readonly number[]) {
    const set = new Set(blockers);
    for (const v of visuals) setHighlight(v, set.has(v.pieceId) ? 'blocker' : 'none');
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(edge: EdgeName | null, at: { x: number; y: number } | null) {
    hovered = edge;
    if (performance.now() < flashUntil) return;
    if (!edge || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const chk = st.turnCheck(edge, layer);
    const moving = new Set(
      chk.ok ? chk.moving : visuals.map((v) => v.pieceId).filter((i) => st.contains(i, edge, layer)),
    );
    const blockers = new Set(chk.blockers);
    for (const v of visuals) {
      setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : moving.has(v.pieceId) ? 'moving' : 'none');
    }
    labels.setActive(edge, !chk.ok);
    if (at) {
      const name = layer === 'slice' ? `${edge}&2` : edge;
      let text = `${name} · ${describeBlockers(chk.blockers)}`;
      if (chk.ok && mode === 'half') text = `${name} · 180°`;
      else if (chk.ok) {
        const r = resolveTurn(st, notated(edge, false));
        text = r.ok
          ? `${name}+ · ${Math.abs((r.turn.angle * 180) / Math.PI).toFixed(1)}° clockwise to the next stop`
          : `${name} · no stop to turn to`;
      }
      tipEl.textContent = text;
      tipEl.classList.toggle('is-blocked', !chk.ok);
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  // ---------------------------------------------------------------- status

  function status(): DecethStatus {
    const blocked = EDGES.filter((e) => !logical.turnCheck(e, layer).ok);
    const protruding = logical.protruding().length;
    const cube = protruding === 0 && logical.isCubeShape();
    return { cube, solved: cube && logical.isColourSolved(), protruding, blocked };
  }

  /** Redraw the panel after the current event has queued all its turns. */
  let refreshQueued = false;
  function refresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(() => {
      refreshQueued = false;
      panel.update({
        mode,
        layer,
        moves: history.listed,
        redoable: history.redoableListed,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        scramble: scrambleView,
        scrambling: playing > 0,
        status: status(),
      });
    });
  }

  refresh();

  // Handy for debugging in the browser console.
  Object.assign(window as unknown as Record<string, unknown>, {
    deceth: {
      model,
      stage,
      animator,
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      /** Play an algorithm, e.g. deceth.play("UF+ UL UF-"). */
      play(text: string) {
        const p = parseTurns(text);
        if (!p.ok) return p.error;
        const r = resolveAlgorithm(logical, p.turns);
        if (!r.ok) return r.error;
        for (const t of r.turns) enqueue(t);
        return 'ok';
      },
    },
  });
}
