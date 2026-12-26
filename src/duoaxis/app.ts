import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { MECH_FACES, MECH_FACE_ORDER, type MechFace } from './geometry';
import { formatMove, parseAlgorithm } from './notation';
import { DUO_PIECES } from './pieces';
import { DuoAnimator } from './render/animator';
import { MechLabels } from './render/labels';
import { buildDuoVisuals, setDimmed, setHighlighted } from './render/meshes';
import { DuoPicker } from './render/picking';
import { generateDuoScramble, thinLayersFree } from './scramble';
import { type Depth, type DuoMove, DuoState, invertMove } from './state';
import { bindDuoKeyboard } from './ui/keyboard';
import { type DuoView, createDuoPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const DUO_VIEWS: Readonly<Record<DuoView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  // Looking straight at the vertical edge between the front and right faces.
  edge: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 0 },
};

/** Interactive 3D MF8 Duo Axis Cube. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'MF8 Duo Axis Cube · 3D simulator';

  const history = new MoveHistory<DuoMove>(invertMove);
  let depth: Depth = 0;
  let half = false;
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let logical = DuoState.solved();

  const stage = createStage(stageEl, DUO_VIEWS, 'corner');
  const labels = new MechLabels(stage.root);
  const { visuals, core } = buildDuoVisuals(DUO_PIECES);
  stage.root.add(core);
  for (const v of visuals) stage.root.add(v.group);

  const animator = new DuoAnimator(stage.root, visuals);
  const picker = new DuoPicker(stage.renderer.domElement, stage.camera, stage.root, visuals);

  const moveFor = (face: MechFace, counterClockwise: boolean): DuoMove => ({
    face,
    depth,
    turns: half ? 2 : counterClockwise ? -1 : 1,
  });

  const exists = (face: MechFace) => depth === 0 || MECH_FACES[face].axis === 0;

  function refreshPanel(): void {
    const blockedFaces = new Set<MechFace>();
    for (const f of MECH_FACE_ORDER) {
      if (exists(f) && !logical.checkTurn(f, depth).ok) blockedFaces.add(f);
    }
    panel.update({
      solved: logical.isSolved(),
      isCube: logical.isCube(),
      thinFree: thinLayersFree(logical),
      blockedFaces,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  }

  let highlighted: readonly number[] = [];
  function clearHover(): void {
    for (const id of highlighted) setHighlighted(visuals[id], false);
    for (const v of visuals) setDimmed(v, false);
    highlighted = [];
    labels.setActive(null);
    tipEl.hidden = true;
    stage.renderer.domElement.style.cursor = '';
  }

  /** Pick out the pieces that stand in a turn's way by darkening all the others. */
  function showBlockers(ids: readonly number[]): void {
    highlighted = ids;
    for (const id of ids) setHighlighted(visuals[id], true, true);
    for (const v of visuals) setDimmed(v, !ids.includes(v.pieceId));
  }

  /** Light up what a turn would carry, or what is in its way. */
  function showHover(face: MechFace): boolean {
    clearHover();
    const check = animator.visualState.checkTurn(face, depth);
    if (check.ok) {
      highlighted = check.moving;
      for (const id of highlighted) setHighlighted(visuals[id], true);
    } else {
      showBlockers(check.straddlers);
    }
    labels.setActive(face, !check.ok);
    return check.ok;
  }

  let flashUntil = 0;
  function flashBlocked(face: MechFace, move: DuoMove, straddlers: readonly number[]): void {
    clearHover();
    showBlockers(straddlers);
    labels.setActive(face, true);
    panel.flashNote(`${formatMove(move)} is blocked: the highlighted pieces cross the thin cut`);
    flashUntil = performance.now() + 1300;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) clearHover();
    }, 1350);
  }

  /** Apply one turn to the logical state and queue its animation. */
  function perform(move: DuoMove, durationMs: number): boolean {
    const check = logical.checkTurn(move.face, move.depth);
    if (!check.ok) {
      flashBlocked(move.face, move, check.straddlers);
      return false;
    }
    logical.apply(move);
    animator.enqueue(move, durationMs / speed);
    return true;
  }

  function tryTurn(face: MechFace, counterClockwise: boolean): void {
    if (!exists(face)) {
      panel.flashNote('Only U and D have thin layers');
      return;
    }
    clearHover();
    const move = moveFor(face, counterClockwise);
    if (!perform(move, TIMING.turnMs)) return;
    history.push(move);
    refreshPanel();
  }

  function restart(): void {
    logical = DuoState.solved();
    animator.reset(DuoState.solved());
    history.clear();
    clearHover();
  }

  function runScramble(): void {
    const scramble = scrambleNow('duoaxis', () => ({ moves: generateDuoScramble((Math.random() * 2 ** 32) >>> 0).moves }));
    restart();
    for (const move of scramble.moves) perform(move, TIMING.scrambleStepMs);
    scrambleList = scramble.moves.map(formatMove);
    refreshPanel();
  }

  function undo(): void {
    const move = history.undo();
    if (!move) return;
    perform(move, TIMING.undoStepMs);
    refreshPanel();
  }

  function redo(): void {
    const move = history.redo();
    if (!move) return;
    perform(move, TIMING.undoStepMs);
    refreshPanel();
  }

  function setLayer(next: Depth): void {
    depth = next;
    panel.setLayer(next);
    clearHover();
    refreshPanel();
  }

  const panel = createDuoPanel(panelEl, {
    onLayer: setLayer,
    onHalf: (on) => {
      half = on;
    },
    onFaceButton: (face, ccw) => tryTurn(face, ccw),
    onHoverFace: (face) => {
      if (performance.now() < flashUntil) return;
      clearHover();
      if (face && exists(face) && !animator.busy) showHover(face);
    },
    onScramble: runScramble,
    onReset: () => {
      restart();
      scrambleList = null;
      refreshPanel();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!text.trim()) return "Enter moves first, e.g. 1U R U R' U' 1U'.";
      let moves: DuoMove[];
      try {
        moves = parseAlgorithm(text);
      } catch (err) {
        return err instanceof Error ? err.message : 'Invalid algorithm';
      }
      const trial = logical.clone();
      for (let i = 0; i < moves.length; i++) {
        if (!trial.apply(moves[i])) {
          return `Blocked at move ${i + 1} (${formatMove(moves[i])}): pieces cross the thin cut`;
        }
      }
      for (const move of moves) {
        perform(move, TIMING.scrambleStepMs * 2);
        history.push(move);
      }
      refreshPanel();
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

  bindDuoKeyboard({
    onFace: tryTurn,
    onCycleLayer: () => setLayer(((depth + 1) % 3) as Depth),
    onToggleHalf: () => {
      half = !half;
      panel.setHalf(half);
    },
    onUndo: undo,
    onRedo: redo,
  });

  new GestureControls(stageEl, stage, {
    onTap: (cx, cy, alt) => {
      const face = picker.pick(cx, cy, depth);
      if (face) tryTurn(face, alt);
    },
    onGestureStart: clearHover,
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0 || animator.busy || performance.now() < flashUntil) return;
    const face = picker.pick(e.clientX, e.clientY, depth);
    if (!face) {
      clearHover();
      return;
    }
    const ok = showHover(face);
    const r = stageEl.getBoundingClientRect();
    stage.renderer.domElement.style.cursor = ok ? 'pointer' : 'not-allowed';
    tipEl.textContent = ok ? formatMove(moveFor(face, e.shiftKey)) : `${depth}${face} blocked`;
    tipEl.classList.toggle('is-blocked', !ok);
    tipEl.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
    tipEl.hidden = false;
  });
  stageEl.addEventListener('pointerleave', clearHover);

  animator.onApplied = () => {
    panel.scrambleStep();
    if (!animator.busy) refreshPanel();
  };

  refreshPanel();

  requestAnimationFrame(function loop(now) {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });
}
