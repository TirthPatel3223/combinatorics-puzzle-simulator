/**
 * Entry point for the Meffert's Gear Shift 3D simulator (`?puzzle=gear-shift`).
 */

import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { Gear3FaceLabels } from '../gear3/render/labels';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { FACES, FACE_SPLIT_AXIS, type Face, type SplitAxis } from './geometry';
import { type Move, type MoveTarget, formatMove, formatSequence, invertMove, parseAlgorithm } from './notation';
import { GearShiftAnimator } from './render/animator';
import { type CornerVisual, buildCoreGroup, buildCornerVisuals, setHighlight } from './render/meshes';
import { GearShiftPicker } from './render/picking';
import { buildGearShiftGeometry, defaultFillet } from './render/pieces';
import { generateScramble } from './scramble';
import { GearShiftState, moveCornerIndices } from './state';
import { type GearShiftStatus, type GearShiftView, createGearShiftPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const GEAR_SHIFT_VIEWS: Readonly<Record<GearShiftView, ViewPreset>> = {
  // U (yellow) on top, F (red) front-left, R (blue) front-right, matching Meffert's / Storer photos.
  corner: { rows: IDENTITY_ROWS, azimuth: 42, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'Gear Shift · 3D simulator';

  const history = new MoveHistory<Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: MoveTarget | null = null;
  let logical = GearShiftState.solved();
  let holdSplit: SplitAxis | null = null;
  let ready = false;
  let animator!: GearShiftAnimator;
  let visuals!: CornerVisual[];
  let picker!: GearShiftPicker;

  const stage = createStage(stageEl, GEAR_SHIFT_VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, 1.32);

  const panel = createGearShiftPanel(panelEl, {
    onMoveButton: (target, ccw) => turn(target, ccw),
    onHoverTarget: (target) => hover(target, null),
    onSplitAxis: (axis) => {
      holdSplit = axis;
      if (ready) animator.setHoldSplitAxis(axis);
      refresh();
    },
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building gears…';
      if (!text.trim()) return "Type some moves first, e.g. U5 R5' F8.";
      const p = parseAlgorithm(text);
      if (!p.ok) return p.error;
      for (const m of p.moves) enqueue(m);
      return null;
    }),
    onView: (v) => {
      stage.setView(v);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speed = f;
    },
  });

  refresh({ loading: true, solved: true, aligned: 8, splitAxis: null });
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const geo = await baked('gear-shift', ctx.params.get('round') === '0' ? null : 'gear-shift', async () => buildGearShiftGeometry(await loadManifoldKernel(wasmUrl), ctx.params.get('round') === '0' ? null : defaultFillet()));
  visuals = buildCornerVisuals(geo);
  for (const v of visuals) stage.root.add(v.group);
  stage.root.add(buildCoreGroup(geo));
  animator = new GearShiftAnimator(visuals, GearShiftState.solved());
  animator.onApplied = () => panel.scrambleStep();
  ready = true;

  picker = new GearShiftPicker(stage, visuals, {
    onHover: (face, x, y) => hover(face, { x, y }),
    onTurn: (face, alt) => turn(face, alt),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });

  const KEY_TARGET = new Map<string, MoveTarget>([
    ...FACES.map((f): [string, MoveTarget] => [f.toLowerCase(), f]),
    ['g', 'G'],
  ]);
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
      return;
    }
    if (e.altKey) return;
    const mv = KEY_TARGET.get(e.key.toLowerCase());
    if (mv) {
      e.preventDefault();
      turn(mv, e.shiftKey);
    }
  });

  function turn(target: MoveTarget, ccw: boolean): void {
    if (!ready) return;
    enqueue({ target, amount: ccw ? -1 : 1 });
  }

  function enqueue(move: Move): void {
    logical = logical.apply(move);
    history.push(move);
    animator.enqueue(move, speed);
    refresh();
  }

  function undo(): void {
    if (!ready) return;
    const rev = history.undo();
    if (!rev) return;
    logical = logical.apply(rev);
    animator.enqueue(rev, speed);
    refresh();
  }

  function redo(): void {
    if (!ready) return;
    const m = history.redo();
    if (!m) return;
    logical = logical.apply(m);
    animator.enqueue(m, speed);
    refresh();
  }

  function scramble(): void {
    if (!ready) return;
    const seq = generateScramble(10, mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = GearShiftState.solved();
    animator.jumpTo(GearShiftState.solved(), holdSplit);
    history.clear();
    const scrambleSpeed = speed * TIMING.scrambleSpeedBoost;
    for (const m of seq) {
      logical = logical.apply(m);
      animator.enqueue(m, scrambleSpeed);
    }
    scrambleList = seq.map(formatMove);
    refresh();
  }

  function reset(): void {
    if (!ready) return;
    logical = GearShiftState.solved();
    history.clear();
    scrambleList = null;
    holdSplit = null;
    animator.jumpTo(logical, null);
    refresh();
  }

  function hover(target: MoveTarget | null, screen: { x: number; y: number } | null): void {
    hovered = target;
    if (ready) {
      const ids = target ? new Set<number>(moveCornerIndices(target)) : new Set<number>();
      setHighlight(visuals, ids);
    }
    if (target && screen) {
      const axis = target === 'G' ? 'closed' : `split ${FACE_SPLIT_AXIS[target as Face].toUpperCase()}`;
      tipEl.textContent = `${target} (${axis}) · click +1, Shift/right-click −1`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${screen.x - r.left + 14}px, ${screen.y - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      tipEl.hidden = true;
    }
  }

  function refresh(override?: GearShiftStatus): void {
    const status: GearShiftStatus = override ?? {
      solved: logical.isSolved(),
      aligned: logical.alignedCorners(),
      splitAxis: holdSplit,
    };
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status,
    });
    if (ready && hovered) setHighlight(visuals, new Set<number>(moveCornerIndices(hovered)));
  }

  refresh();

  // Debug handle for automated inspection
  (window as unknown as Record<string, unknown>).__gearShift = {
    stage,
    get state() {
      return logical;
    },
    get visualState() {
      return animator.getState();
    },
    play(alg: string) {
      const p = parseAlgorithm(alg);
      if (!p.ok) throw new Error(p.error);
      for (const m of p.moves) enqueue(m);
      return formatSequence(p.moves);
    },
    preview(alg: string, moveStr: string, progress: number) {
      const base = alg
        ? GearShiftState.solved().applySequence((parseAlgorithm(alg) as { ok: true; moves: Move[] }).moves)
        : GearShiftState.solved();
      const mv = (parseAlgorithm(moveStr) as { ok: true; moves: Move[] }).moves[0]!;
      animator.preview(base, mv, progress);
    },
    scrambleSeed(seed: number) {
      const seq = generateScramble(10, mulberry32(seed));
      logical = GearShiftState.solved().applySequence(seq);
      animator.jumpTo(logical, null);
      refresh();
      return formatSequence(seq);
    },
    formatMove,
  };
}
