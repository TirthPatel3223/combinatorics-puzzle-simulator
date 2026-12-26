import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { MOVE_SPECS, type MoveToken } from './moves';
import { formatMove, invertMove, parseAlgorithm, validateAlgorithm } from './notation';
import { CrazyBadAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { type CrazyBadVisual, buildCoreMesh, buildCrazyBadVisuals, setHighlight } from './render/meshes';
import { buildCrazyBadGeometry } from './render/pieces';
import { CrazyBadPicker } from './render/picking';
import { generateDetailedScramble } from './scramble';
import { CrazyBadState, type Move } from './state';
import { bindCrazyBadKeyboard } from './ui/keyboard';
import { type CrazyBadView, type TurnStepMode, createCrazyBadPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/**
 * Camera presets in the puzzle frame (x = R white, y = U orange 5th cap layer, z = F green):
 *   - corner: U (orange) on top, F (green) front-left, R (white) front-right — matches TheCubicle
 *     studio photo of the Calvin's CrazyBad 4×4×5.
 *   - face:   F (green 4×5 face) straight on, showing the 4×5 proportions and center shift.
 *   - edge:   UF edge tilted towards the viewer.
 */
export const CRAZYBAD_VIEWS: Readonly<Record<CrazyBadView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 26 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 42 },
};

/** The CrazyBad 4×4×5 Cuboid (Center-Shifted) app. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'CrazyBad 4×4×5 Cuboid · 3D simulator';

  const history = new MoveHistory<Move>(invertMove);
  let mode: TurnStepMode = 'quarter';
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: MoveToken | null = null;
  let logical = CrazyBadState.solved();

  const stage = createStage(stageEl, CRAZYBAD_VIEWS, 'corner');
  const labels = new FaceLabels(stage.root);

  const geo = buildCrazyBadGeometry(ctx.params.get('round') !== '0');
  const visuals: CrazyBadVisual[] = buildCrazyBadVisuals(geo);
  for (const v of visuals) stage.root.add(v.group);
  stage.root.add(buildCoreMesh(geo));

  const animator = new CrazyBadAnimator(visuals, CrazyBadState.solved());

  const panel = createCrazyBadPanel(panelEl, {
    onMode: (m) => setMode(m),
    onMoveButton: (token, alt) => turn(token, alt),
    onHoverMove: (token) => hover(token, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!text.trim()) return 'Type some moves first, e.g. R2 or R2 D R2 D2 F2 D R2 U.';
      const p = parseAlgorithm(text);
      if (!p.ok) return p.error;
      const v = validateAlgorithm(logical, p.moves);
      if (!v.ok) {
        flashBlockers(v.blockers);
        return v.error;
      }
      for (const m of v.moves) enqueue(m);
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

  const picker = new CrazyBadPicker(stage, visuals, () => animator.visualState, {
    onHover: (token, x, y) => hover(token, { x, y }),
    onTurn: (token, alt) => turn(token, alt),
  });

  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });

  bindCrazyBadKeyboard({
    onMove: (t, alt) => turn(t, alt),
    onToggleMode: () => setMode(mode === 'quarter' ? 'half' : 'quarter'),
    onUndo: undo,
    onRedo: redo,
  });

  animator.onApplied = () => {
    panel.scrambleStep();
    picker.invalidate();
    if (hovered) hover(hovered, null);
  };

  requestAnimationFrame(function loop(now) {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  // ---------------------------------------------------------------- turning

  function makeMove(token: MoveToken, alternate: boolean): Move {
    const amount: -1 | 1 | 2 = mode === 'half' ? 2 : alternate ? -1 : 1;
    return { token, amount };
  }

  function turn(token: MoveToken, alternate: boolean) {
    const m = makeMove(token, alternate);
    const check = logical.checkMove(token);
    if (!check.ok) {
      panel.flash(`${formatMove(m)} is bandaged: ${check.reason}.`);
      flashBlockers(check.blockers);
      return;
    }
    enqueue(m);
  }

  function enqueue(m: Move, record = true) {
    logical.apply(m, true);
    animator.enqueue(m, TIMING.moveMs / speed);
    if (record) history.push(m);
    refresh();
  }

  function undo() {
    const m = history.undo();
    if (m) enqueue(m, false);
    else refresh();
  }

  function redo() {
    const m = history.redo();
    if (m) enqueue(m, false);
    else refresh();
  }

  function reset() {
    logical = CrazyBadState.solved();
    animator.reset(CrazyBadState.solved());
    picker.invalidate();
    history.clear();
    scrambleList = null;
    hover(hovered, null);
    refresh();
  }

  function scramble() {
    const res = scrambleNow('crazybad', () => generateDetailedScramble(mulberry32((Math.random() * 2 ** 32) >>> 0)));
    logical = CrazyBadState.solved();
    animator.reset(CrazyBadState.solved());
    picker.invalidate();
    history.clear();
    // Scale per-move speed so full algorithmic scrambles finish animating briskly (~2.5s).
    const stepMs = Math.max(24, Math.min(TIMING.fastMoveMs, 2600 / Math.max(1, res.moves.length))) / speed;
    for (const m of res.moves) {
      logical.apply(m, true);
      animator.enqueue(m, stepMs);
    }
    scrambleList = res.moves.map(formatMove);
    refresh();
  }

  function setMode(m: TurnStepMode) {
    mode = m;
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

  function hover(token: MoveToken | null, at: { x: number; y: number } | null) {
    hovered = token;
    if (performance.now() < flashUntil) return;
    if (!token || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const check = st.checkMove(token);
    if (!check.ok) {
      const blockers = new Set(check.blockers);
      for (const v of visuals) setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : 'none');
      labels.setActive(token, true);
      if (at) {
        tipEl.textContent = `${token} · bandaged (${check.reason})`;
        tipEl.classList.add('is-blocked');
        const r = stageEl.getBoundingClientRect();
        tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
        tipEl.hidden = false;
      }
      return;
    }
    const moving = new Set(st.movingPieces(token));
    for (const v of visuals) setHighlight(v, moving.has(v.pieceId) ? 'moving' : 'none');
    labels.setActive(token, false);
    if (at) {
      const m = makeMove(token, false);
      const deg = m.amount === 2 ? '180°' : '90° CW';
      tipEl.textContent = `${formatMove(m)} · ${deg} (${MOVE_SPECS[token].label})`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function refresh() {
    panel.update({
      mode,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      report: logical.report(),
    });
  }

  refresh();

  Object.assign(window as unknown as Record<string, unknown>, {
    crazybad: {
      stage,
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      play(text: string) {
        const p = parseAlgorithm(text);
        if (!p.ok) return p.error;
        const v = validateAlgorithm(logical, p.moves);
        if (!v.ok) return v.error;
        for (const m of v.moves) enqueue(m);
        return 'ok';
      },
      preview(text: string | null, t = 0.5) {
        if (text === null) return animator.previewAt(null);
        const p = parseAlgorithm(text);
        if (!p.ok || p.moves.length !== 1) return 'give one move';
        const v = validateAlgorithm(animator.visualState, p.moves);
        if (!v.ok) return v.error;
        animator.previewAt(p.moves[0], t);
        return 'ok';
      },
    },
  });
}
