import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { HEXAGONS, TURNS, TURN_COUNT } from './geometry';
import { type AppliedTurn, type Notated, formatNotated, invertTurn, parseTurns, resolveAlgorithm, resolveTurn } from './notation';
import { type PieceKind, PIECES } from './pieces';
import { StarminxAnimator } from './render/animator';
import { PartLabels } from './render/labels';
import { type StarminxVisual, buildVisuals, setHighlight } from './render/meshes';
import { StarminxPicker } from './render/picking';
import { ScrambleSource, createScrambleWorker } from './scrambler';
import { StarminxState } from './state';
import { bindKeyboard } from './ui/keyboard';
import { type Status, type TurnMode, type ViewId, createPanel } from './ui/panel';

const DEG = 180 / Math.PI;
const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Direction of the vertex where the white pentagon meets A1 and A5 (both in the plane x = 0). */
const [A1, A5] = [HEXAGONS[0], HEXAGONS[4]];
const midEdge = Math.atan2(A1[1] + A5[1], A1[2] + A5[2]);
export const STARMINX_VIEWS: Readonly<Record<ViewId, ViewPreset>> = {
  // The vertex where the white pentagon, orange (A1) and purple (A5) meet: 23.3° beyond the middle of their edge.
  corner: { rows: IDENTITY_ROWS, azimuth: 0, elevation: (midEdge + Math.asin(0.5 / 2.478018658945341)) * DEG },
  // Straight at the white pentagon with dark red (A3) above it, as in the maker's photos.
  face: { rows: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], azimuth: 0, elevation: 0 },
  // The edge between orange (A1) and purple (A5).
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: midEdge * DEG },
};

const KIND_LABEL: Record<PieceKind, string> = {
  pentagon: 'a pentagon centre',
  star: 'a star point',
  side: 'a side piece',
  edge: 'an edge',
  hub: 'a hidden centre',
};

/** Interactive 3D simulator of the XJ Tutt-Starminx. */
export function start(ctx: AppContext): void {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const history = new MoveHistory<AppliedTurn>(invertTurn);
  /** The state after every queued turn: new turns are resolved against it. */
  let logical = StarminxState.solved();
  let mode: TurnMode = 'full';
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambling: { done: number; total: number } | null = null;
  let hovered: number | null = null;
  let pointer: { x: number; y: number } | null = null;
  let flashUntil = 0;
  let visuals: readonly StarminxVisual[] = [];
  let animator: StarminxAnimator | null = null;
  let picker: StarminxPicker | null = null;
  let labels: PartLabels | null = null;
  let showLabels = false;

  const stage = createStage(stageEl, STARMINX_VIEWS, 'corner');
  const scrambles = new ScrambleSource(createScrambleWorker);

  const panel = createPanel(panelEl, {
    onMode: setMode,
    onTurnButton: turnPart,
    onHoverTurn: (part) => hover(part, null),
    onScramble: scramble,
    onReset: () => {
      if (!animator) return;
      scrambles.cancel();
      restart();
      refresh();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (!animator) return 'Still building the pieces…';
      if (scrambling) return 'Wait for the scramble to finish.';
      if (!text.trim()) return "Type some moves first, e.g. A1+44.5 A4 A1'.";
      const p = parseTurns(text);
      if (!p.ok) return p.error;
      const r = resolveAlgorithm(logical, p.turns);
      if (!r.ok) return r.error;
      for (const t of r.turns) play(t);
      refresh();
      return null;
    },
    onView: (view) => {
      stage.setView(view, true);
      panel.setView(view);
    },
    onLabels: (on) => {
      showLabels = on;
      labels?.setVisible(on);
    },
    onSpeed: (f) => {
      speed = f;
    },
  });
  refresh();

  bindKeyboard({
    onTurn: turnPart,
    onToggleMode: () => setMode(mode === 'full' ? 'jumble' : 'full'),
    onUndo: undo,
    onRedo: redo,
  });
  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      const part = picker?.partUnder(x, y);
      if (part !== null && part !== undefined) turnPart(part, alt);
    },
    onGestureStart: () => hover(null, null),
  });
  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (!picker || !animator || animator.busy || e.pointerType === 'touch' || e.buttons !== 0) return;
    hover(picker.partUnder(e.clientX, e.clientY), { x: e.clientX, y: e.clientY });
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => hover(null, null));

  // ---------------------------------------------------------------- turning

  function play(t: AppliedTurn, record = true): void {
    logical.apply(t);
    animator!.enqueue(t, TIMING.moveMs / speed);
    if (record) history.push(t);
  }

  function notated(part: number, anticlockwise: boolean): Notated {
    return { part, dir: anticlockwise ? -1 : 1, to: mode === 'full' ? 'full' : 'stop' };
  }

  function turnPart(part: number, anticlockwise: boolean): void {
    if (!animator || scrambling) return;
    const r = resolveTurn(logical, notated(part, anticlockwise));
    if (!r.ok) {
      panel.flash(`${TURNS[part]} can't turn: ${describe(r.blockers)}.`);
      const set = new Set(r.blockers);
      for (const v of visuals) setHighlight(v, set.has(v.pieceId) ? 'blocker' : 'none');
      flashUntil = performance.now() + 1400;
      return;
    }
    play(r.turn);
    refresh();
  }

  function undo(): void {
    if (!animator || scrambling) return;
    const t = history.undo();
    if (t) play(t, false);
    refresh();
  }

  function redo(): void {
    if (!animator || scrambling) return;
    const t = history.redo();
    if (t) play(t, false);
    refresh();
  }

  function restart(): void {
    logical = StarminxState.solved();
    animator!.reset(StarminxState.solved());
    history.clear();
    scrambleMoves = null;
    scrambling = null;
    hover(null, null);
  }

  function scramble(): void {
    if (!animator) return;
    scrambles.request((s) => {
      restart();
      // From solved, every turn played and listed.
      for (const t of s.turns) {
        logical.apply(t);
        animator!.enqueue(t, TIMING.scrambleMs / speed, true);
      }
      scrambleMoves = s.turns.map((t) => t.label);
      scrambling = { done: 0, total: s.turns.length };
      refresh();
    });
  }

  function setMode(m: TurnMode): void {
    mode = m;
    refresh();
    hover(hovered, pointer);
  }

  // ---------------------------------------------------------------- feedback

  function describe(blockers: readonly number[]): string {
    const names = [...new Set(blockers.map((i) => KIND_LABEL[PIECES[i].kind]))];
    return `${blockers.length} ${blockers.length === 1 ? 'piece lies' : 'pieces lie'} across its cut (${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''})`;
  }

  let lit = '';
  function hover(part: number | null, at: { x: number; y: number } | null): void {
    hovered = part;
    pointer = at;
    stage.renderer.domElement.style.cursor = part !== null && at ? 'pointer' : '';
    if (part === null || !at) tipEl.hidden = true;
  }

  /** Lights the part under the pointer; recomputed only when it, the mode or the state changes. */
  function light(now: number): void {
    if (!animator || now < flashUntil) {
      lit = 'flash';
      return;
    }
    const part = animator.busy ? null : hovered;
    const key = part === null ? '' : `${part} ${mode} ${history.moves.length}`;
    if (part === null) tipEl.hidden = true;
    if (key !== lit) {
      lit = key;
      const check = part === null ? null : animator.visualState.turnCheck(part);
      const moving = new Set(check?.moving);
      const blockers = new Set(check?.blockers);
      for (const v of visuals) setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : moving.has(v.pieceId) ? 'moving' : 'none');
      labels?.setActive(part, check ? !check.ok : false);
      if (part !== null) {
        const n = notated(part, false);
        const r = resolveTurn(animator.visualState, n);
        tipEl.textContent = !r.ok
          ? `${TURNS[part]} · ${describe(r.blockers)}`
          : mode === 'full'
            ? `${TURNS[part]} · 120°`
            : `${formatNotated(n)} · ${(Math.abs(r.turn.angle) * DEG).toFixed(1)}° clockwise to the next stop`;
        tipEl.classList.toggle('is-blocked', !r.ok);
      }
    }
    if (part !== null && pointer) {
      const box = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${pointer.x - box.left + 14}px, ${pointer.y - box.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function status(): Status {
    if (!animator) return { loading: true, solved: true, displaced: 0, wrongStickers: 0, blocked: [] };
    const free = new Set(logical.freeParts());
    const wrongStickers = logical.wrongStickers();
    const displaced = logical.displaced().length;
    return {
      solved: displaced === 0 && wrongStickers === 0,
      displaced,
      wrongStickers,
      blocked: scrambling ? [] : Array.from({ length: TURN_COUNT }, (_, h) => h).filter((h) => !free.has(h)),
    };
  }

  function refresh(): void {
    panel.update({
      mode,
      moves: history.moves,
      redoable: history.redoable,
      canUndo: history.canUndo && !scrambling,
      canRedo: history.canRedo && !scrambling,
      scramble: scrambleMoves,
      scrambling,
      status: status(),
    });
  }

  // Built after a frame, so the panel and the stage are on screen first.
  requestAnimationFrame(() => {
    const built = buildVisuals();
    visuals = built.visuals;
    built.root.scale.setScalar(SCENE_SCALE);
    stage.root.add(built.root);
    animator = new StarminxAnimator(visuals, StarminxState.solved());
    animator.onApplied = () => {
      if (!scrambling) return;
      panel.scrambleStep();
      scrambling = { ...scrambling, done: scrambling.done + 1 };
      if (scrambling.done >= scrambling.total) scrambling = null;
      refresh();
    };
    picker = new StarminxPicker(stage, built.root);
    labels = new PartLabels(built.root);
    labels.setVisible(showLabels);
    refresh();
    // For automated checks from the console.
    Object.assign(window, {
      starminx: {
        stage,
        visuals,
        get busy() {
          return animator!.busy;
        },
        get state() {
          return animator!.visualState;
        },
      },
    });
  });

  const tick = (now: number) => {
    animator?.update(now);
    light(now);
    labels?.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
