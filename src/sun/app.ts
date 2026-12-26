import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import {
  FACE_ORDER,
  type FaceId,
  SUN_VARIANTS,
  type SunVariantId,
  TIMING,
} from './config';
import { formatMove, parseAlgorithm } from './notation';
import { SUN_PIECES_BY_VARIANT } from './pieces';
import { SunAnimator } from './render/animator';
import { FaceLabels } from './render/labels';
import { buildSunVisuals, setHighlighted } from './render/meshes';
import { SunPicker } from './render/picking';
import { generateSunScramble } from './scramble';
import { type SunMove, SunState, invertMove } from './state';
import { bindSunKeyboard } from './ui/keyboard';
import {
  type SunStepMode,
  type SunView,
  createSunPanel,
} from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const SUN_VIEWS: Readonly<Record<SunView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 25 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

/** Interactive 3D mf8 Sun Cube / Bandaged Sun Cube simulator. */
export async function start(ctx: AppContext, variant: SunVariantId = 'standard'): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const def = SUN_VARIANTS[variant];
  document.title = `${def.name} · 3D simulator`;

  const history = new MoveHistory<SunMove>(invertMove);
  let mode: SunStepMode = 1;
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let logical = SunState.solved(variant);

  const stage = createStage(stageEl, SUN_VIEWS, 'corner');
  const labels = new FaceLabels(stage.root);
  const { visuals, core } = buildSunVisuals(SUN_PIECES_BY_VARIANT[variant]);
  stage.root.add(core);
  for (const v of visuals) stage.root.add(v.group);

  const animator = new SunAnimator(stage.root, visuals, SunState.solved(variant));
  const picker = new SunPicker(stage.renderer.domElement, stage.camera, stage.root, visuals);

  function stepsFor(alternate: boolean): number {
    if (mode === 4) return 4;
    return alternate ? -mode : mode;
  }

  function refreshPanel(): void {
    const blockedFaces = new Set<FaceId>();
    const testStep = mode;
    for (const f of FACE_ORDER) {
      if (!logical.checkTurn(f, testStep).ok) blockedFaces.add(f);
    }
    panel.update({
      solved: logical.isSolved(),
      isCube: logical.isCube(),
      blockedFaces,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });
  }

  function clearTipAndHover(): void {
    picker.clearHover();
    labels.setActive(null);
    tipEl.hidden = true;
  }

  let flashUntil = 0;
  function flashBlocked(face: FaceId, straddlers: readonly number[]): void {
    clearTipAndHover();
    for (const id of straddlers) setHighlighted(visuals[id], true, true);
    labels.setActive(face, true);
    panel.flashNote(`${face} is bandaged by intersecting pieces`);
    flashUntil = performance.now() + 1200;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) {
        for (const id of straddlers) setHighlighted(visuals[id], false, false);
        labels.setActive(null);
      }
    }, 1250);
  }

  function tryTurn(face: FaceId, alternate: boolean): void {
    const move: SunMove = { face, steps: stepsFor(alternate) };
    const check = logical.checkTurn(move.face, move.steps);
    if (!check.ok) {
      flashBlocked(face, check.straddlers);
      return;
    }
    logical.apply(move);
    history.push(move);
    animator.enqueue(move, check.moving, TIMING.turnMs / speed);
    refreshPanel();
  }

  function runScramble(): void {
    const scramble = scrambleNow('sun', () => ({ moves: generateSunScramble(variant, (Math.random() * 2 ** 32) >>> 0).moves }));
    logical = SunState.solved(variant);
    animator.reset(visuals, SunState.solved(variant));
    history.clear();
    clearTipAndHover();
    for (const mv of scramble.moves) {
      const check = logical.checkTurn(mv.face, mv.steps);
      logical.apply(mv);
      animator.enqueue(mv, check.moving, TIMING.scrambleStepMs / speed);
    }
    scrambleList = scramble.moves.map(formatMove);
    refreshPanel();
  }

  function resetPuzzle(): void {
    logical = SunState.solved(variant);
    animator.reset(visuals, SunState.solved(variant));
    history.clear();
    scrambleList = null;
    clearTipAndHover();
    refreshPanel();
  }

  function undo(): void {
    const mv = history.undo();
    if (!mv) return;
    const check = logical.checkTurn(mv.face, mv.steps);
    if (!check.ok) {
      flashBlocked(mv.face, check.straddlers);
      return;
    }
    logical.apply(mv);
    animator.enqueue(mv, check.moving, TIMING.undoStepMs / speed);
    refreshPanel();
  }

  function redo(): void {
    const mv = history.redo();
    if (!mv) return;
    const check = logical.checkTurn(mv.face, mv.steps);
    if (!check.ok) {
      flashBlocked(mv.face, check.straddlers);
      return;
    }
    logical.apply(mv);
    animator.enqueue(mv, check.moving, TIMING.undoStepMs / speed);
    refreshPanel();
  }

  function cycleMode(): void {
    const next: SunStepMode = mode === 1 ? 2 : mode === 2 ? 4 : 1;
    mode = next;
    panel.setMode(next);
    refreshPanel();
  }

  const panel = createSunPanel(panelEl, variant, {
    onMode: (m) => {
      mode = m;
      refreshPanel();
    },
    onFaceButton: (face, alt) => tryTurn(face, alt),
    onHoverFace: (face) => {
      if (performance.now() < flashUntil) return;
      clearTipAndHover();
      if (!face || animator.busy) return;
      const check = animator.visualState.checkTurn(face, stepsFor(false));
      const ids = check.ok ? check.moving : check.straddlers;
      for (const id of ids) setHighlighted(visuals[id], true, !check.ok);
      labels.setActive(face, !check.ok);
    },
    onScramble: runScramble,
    onReset: resetPuzzle,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!text.trim()) {
        return variant === 'bandaged'
          ? 'Enter moves first, e.g. F+ B+ U2 D2 F- B- U2 D2.'
          : "Enter moves first, e.g. U+ L' U- F2 L' U L F2 U+ L U-.";
      }
      let moves: SunMove[];
      try {
        moves = parseAlgorithm(text);
      } catch (err) {
        return err instanceof Error ? err.message : 'Invalid algorithm';
      }
      if (moves.length === 0) return 'Enter moves first.';

      const sim = logical.clone();
      const verified: Array<{ move: SunMove; moving: readonly number[] }> = [];
      for (let i = 0; i < moves.length; i++) {
        const mv = moves[i];
        const chk = sim.checkTurn(mv.face, mv.steps);
        if (!chk.ok) {
          return `Blocked at move ${i + 1} (${formatMove(mv)}): piece crosses cut plane`;
        }
        sim.apply(mv);
        verified.push({ move: mv, moving: chk.moving });
      }
      for (const { move, moving } of verified) {
        logical.apply(move);
        history.push(move);
        animator.enqueue(move, moving, TIMING.scrambleStepMs / speed);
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

  bindSunKeyboard({
    onFace: (face, alt) => tryTurn(face, alt),
    onCycleMode: cycleMode,
    onUndo: undo,
    onRedo: redo,
  });

  new GestureControls(stageEl, stage, {
    onTap: (cx, cy, alt) => {
      const hit = picker.pick(cx, cy);
      if (hit) tryTurn(hit.face, alt);
    },
    onGestureStart: clearTipAndHover,
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (e.buttons !== 0 || animator.busy || performance.now() < flashUntil) return;
    picker.hover(e.clientX, e.clientY, animator.visualState, stepsFor(e.shiftKey));
    if (picker.hoveredFace) {
      labels.setActive(picker.hoveredFace, picker.hoveredBlocked);
      const r = stageEl.getBoundingClientRect();
      tipEl.textContent = picker.hoveredBlocked
        ? `${picker.hoveredFace} blocked`
        : formatMove({ face: picker.hoveredFace, steps: stepsFor(e.shiftKey) });
      tipEl.classList.toggle('is-blocked', picker.hoveredBlocked);
      tipEl.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      labels.setActive(null);
      tipEl.hidden = true;
    }
  });
  stageEl.addEventListener('pointerleave', clearTipAndHover);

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
