import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { TURNS, type TurnName, isEdge } from './geometry';
import { type AppliedTurn, type Notated, invertTurn, parseTurns, resolveAlgorithm, resolveTurn } from './notation';
import { buildModel, slotName } from './pieces';
import { SkewbyAnimator } from './render/animator';
import { buildShapeGeometry, defaultCsgOptions, loadManifold } from './render/csg';
import { TurnLabels } from './render/labels';
import { type SkewbyVisual, buildCore, buildSkewbyVisuals, setHighlight } from './render/meshes';
import { SkewbyPicker, mostlyMoving } from './render/picking';
import { generateScramble } from './scramble';
import { SkewbyState } from './state';
import { bindSkewbyKeyboard } from './ui/keyboard';
import { type TurnMode, type SkewbyStatus, type SkewbyView, createSkewbyPanel } from './ui/panel';

/** Camera presets in the puzzle frame (x = R, y = U, z = F). */
const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
export const SKEWBY_VIEWS: Readonly<Record<SkewbyView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  // F straight on, for comparing with a face photo.
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const KIND_LABEL: Record<string, string> = {
  corner: 'a corner',
  outer: 'an outer petal',
  inner: 'an inner petal',
  triangle: 'a triangle',
  tip: 'an edge tip',
  middle: 'a middle edge piece',
};

/** The MF8 Skewby Copter Plus app. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'MF8 Skewby Copter Plus · 3D simulator';

  const model = buildModel();
  const history = new MoveHistory<AppliedTurn>(invertTurn);
  let mode: TurnMode = 'full';
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambleLeft = 0;
  let hovered: TurnName | null = null;
  /** The state after every queued turn: new turns are resolved against it. */
  let logical = SkewbyState.solved(model);
  let ready = false;
  // Assigned once the pieces are built (see below); nothing touches them before `ready`.
  let animator!: SkewbyAnimator;
  let visuals!: SkewbyVisual[];
  let picker!: SkewbyPicker;

  const stage = createStage(stageEl, SKEWBY_VIEWS, 'corner');
  const labels = new TurnLabels(stage.root);

  const panel = createSkewbyPanel(panelEl, {
    onMode: (m) => setMode(m),
    onTurnButton: (turn, alt) => turnPart(turn, alt),
    onHoverTurn: (turn) => hover(turn, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building the pieces…';
      if (!text.trim()) return "Type some moves first, e.g. UF+71 UBR UL UBR' UF-71.";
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

  let lastStatus: SkewbyStatus = { cube: true, solved: true, displaced: 0, blocked: [] };
  refresh({ ...lastStatus, loading: true });
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  // Build the pieces (WebAssembly mesh booleans).
  // `?round=0` builds the knife-edged pieces (handy for comparing the fillets).
  const csg = defaultCsgOptions();
  const opts = ctx.params.get('round') === '0' ? { ...csg, fillet: null } : csg;
  const geos = await baked('skewbycopter', ctx.params.get('round') === '0' ? null : 'mf8-skewby-copter-plus', async () => {
    const wasm = await loadManifold(wasmUrl);
    return model.shapes.map((s) => buildShapeGeometry(wasm, s, opts));
  });
  visuals = buildSkewbyVisuals(model, geos);
  stage.root.add(buildCore());
  animator = new SkewbyAnimator(stage.root, visuals, SkewbyState.solved(model));
  ready = true;

  picker = new SkewbyPicker(stage, visuals, () => animator.visualState, {
    onHover: (turn, x, y) => hover(turn, { x, y }),
    onTurn: (turn, alt) => turnPart(turn, alt),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindSkewbyKeyboard({
    onTurn: (turn, alt) => turnPart(turn, alt),
    onToggleMode: () => setMode(mode === 'full' ? 'jumble' : 'full'),
    onUndo: undo,
    onRedo: redo,
  });

  animator.onApplied = () => {
    picker.invalidate();
    if (scrambleLeft > 0) {
      scrambleLeft--;
      panel.setPlayed((scrambleMoves?.length ?? 0) - scrambleLeft);
    }
    if (hovered) hover(hovered, null);
  };

  // ---------------------------------------------------------------- turning

  function notated(turn: TurnName, alternate: boolean): Notated {
    return { turn, dir: alternate ? -1 : 1, to: mode === 'full' ? 'full' : 'stop' };
  }

  function describeBlockers(st: SkewbyState, blockers: readonly number[]): string {
    if (!blockers.length) return 'nothing to line up with';
    const names = [...new Set(blockers.map((i) => `${KIND_LABEL[st.model.pieces[i].kind]} (${slotName(st.model, i)})`))];
    return `blocked by ${names.slice(0, 2).join(', ')}${blockers.length > 2 ? '…' : ''}`;
  }

  function turnPart(turn: TurnName, alternate: boolean) {
    if (!ready) return;
    const r = resolveTurn(logical, notated(turn, alternate));
    if (!r.ok) {
      panel.flash(`${turn} can't turn: ${describeBlockers(logical, r.blockers)}.`);
      flashBlockers(r.blockers);
      return;
    }
    enqueue(r.turn);
  }

  function enqueue(t: AppliedTurn, record = true) {
    logical.apply(t);
    animator.enqueue(t, TIMING.moveMs / speed);
    if (record) history.push(t);
    scheduleStatus();
  }

  function undo() {
    if (!ready) return;
    const m = history.undo();
    if (m) enqueue(m, false);
  }

  function redo() {
    if (!ready) return;
    const m = history.redo();
    if (m) enqueue(m, false);
  }

  function restart() {
    logical = SkewbyState.solved(model);
    animator.reset(visuals, SkewbyState.solved(model));
    picker.invalidate();
    history.clear();
    scrambleMoves = null;
    scrambleLeft = 0;
  }

  function reset() {
    if (!ready) return;
    restart();
    hover(hovered, null);
    scheduleStatus();
  }

  function scramble() {
    if (!ready) return;
    const s = scrambleNow('skewbycopter', () => generateScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0)));
    restart();
    // Every scramble turn is played and listed; the state never jumps.
    for (const t of s.turns) {
      logical.apply(t);
      animator.enqueue(t, TIMING.scrambleMs / speed);
    }
    scrambleMoves = s.turns.map((t) => t.label);
    scrambleLeft = s.turns.length;
    scheduleStatus();
    panel.setPlayed(0);
  }

  function setMode(m: TurnMode) {
    mode = m;
    hover(hovered, null);
    refresh(lastStatus);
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

  function hover(turn: TurnName | null, at: { x: number; y: number } | null) {
    hovered = turn;
    if (!ready) return;
    if (performance.now() < flashUntil) return;
    if (!turn || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const r = resolveTurn(st, notated(turn, false));
    const text = r.ok
      ? mode === 'full'
        ? `${turn} · ${isEdge(turn) ? 180 : 120}°`
        : `${turn}+ · ${Math.abs((r.turn.angle * 180) / Math.PI).toFixed(1)}° clockwise to the next stop`
      : `${turn} · ${describeBlockers(st, r.blockers)}`;
    const moving = new Set(mostlyMoving(st, turn));
    const blockers = new Set(r.ok ? [] : r.blockers);
    for (const v of visuals) {
      setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : moving.has(v.pieceId) ? 'moving' : 'none');
    }
    labels.setActive(turn, !r.ok);
    if (at) {
      tipEl.textContent = text;
      tipEl.classList.toggle('is-blocked', !r.ok);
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

  function computeStatus(st: SkewbyState): SkewbyStatus {
    const blocked = TURNS.filter((t) => !st.canTurn(t));
    const displaced = st.displaced().length;
    return { cube: displaced === 0, solved: displaced === 0 && st.isColourSolved(), displaced, blocked };
  }

  function refresh(status: SkewbyStatus) {
    panel.update({
      mode,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleMoves,
      status,
    });
  }

  scheduleStatus();

  // Handy for debugging in the browser console.
  Object.assign(window as unknown as Record<string, unknown>, {
    skewby: {
      model,
      stage,
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      get busy() {
        return animator.busy;
      },
      /** Play an algorithm, e.g. skewby.play("UF+71 UBR UL UBR' UF-71"). */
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
