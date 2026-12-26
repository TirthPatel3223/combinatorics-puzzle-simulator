/**
 * Entry point for Bram & Oskar Gear 2×2 (`?puzzle=brams-gear-2x2`) and
 * Bram & Oskar Gear 2×2 Plus (`?puzzle=brams-gear-2x2-plus`).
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
import { BRAM_SPECS, type BramVariant, TIMING } from './config';
import { FACES, type Face, cornerOnFace, gearOnSideFace } from './geometry';
import { type Move, formatMove, formatSequence, invertMove, isSideFace, parseAlgorithm } from './notation';
import { BramGear2Animator } from './render/animator';
import { type BramGear2Visuals, buildBramGear2Visuals, setHighlight } from './render/meshes';
import { BramGear2Picker } from './render/picking';
import { buildBramGear2Geometry } from './render/pieces';
import { generateScramble } from './scramble';
import { BramGear2State } from './state';
import { type BramStatus, type BramView, createBramPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const BRAM_VIEWS: Readonly<Record<BramView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 38, elevation: 24 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

export async function start(ctx: AppContext, variant: BramVariant): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const spec = BRAM_SPECS[variant];
  document.title = `${spec.title} · 3D simulator`;

  const history = new MoveHistory<Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: Face | null = null;
  let logical = BramGear2State.solved(variant);
  let ready = false;
  let animator!: BramGear2Animator;
  let visuals!: BramGear2Visuals;
  let picker!: BramGear2Picker;

  const stage = createStage(stageEl, BRAM_VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, 1.28);

  const panel = createBramPanel(panelEl, spec, {
    onMoveButton: (face, ccw) => turn(face, ccw),
    onHoverFace: (face) => hover(face, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building gears…';
      if (!text.trim()) return 'Type some moves first, e.g. (R2 U2)3.';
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

  refresh({ loading: true, solved: true, alignedGears: 8 });
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const geo = await baked('bram-gear2', variant === 'plus' ? 'brams-gear-2x2-plus' : 'brams-gear-2x2', async () => buildBramGear2Geometry(await loadManifoldKernel(wasmUrl), variant));
  visuals = buildBramGear2Visuals(geo);
  for (const c of visuals.corners) stage.root.add(c.group);
  for (const g of visuals.gears) stage.root.add(g.carrierGroup);
  stage.root.add(visuals.core);
  animator = new BramGear2Animator(visuals, BramGear2State.solved(variant));
  animator.onApplied = () => panel.scrambleStep();
  ready = true;

  picker = new BramGear2Picker(stage, visuals, {
    onHover: (face, x, y) => hover(face, { x, y }),
    onTurn: (face, alt) => turn(face, alt),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });

  const KEY_FACE = new Map<string, Face>(FACES.map((f) => [f.toLowerCase(), f]));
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
    const face = KEY_FACE.get(e.key.toLowerCase());
    if (face) {
      e.preventDefault();
      turn(face, e.shiftKey);
    }
  });

  function turn(face: Face, ccw: boolean): void {
    if (!ready) return;
    const amount = isSideFace(face) ? 2 : ccw ? -1 : 1;
    enqueue({ face, amount });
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
    const seq = generateScramble(18, mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = BramGear2State.solved(variant);
    animator.jumpTo(BramGear2State.solved(variant));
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
    logical = BramGear2State.solved(variant);
    history.clear();
    scrambleList = null;
    animator.jumpTo(logical);
    refresh();
  }

  function highlightFor(face: Face): { corners: Set<number>; gears: Set<number> } {
    const corners = new Set<number>();
    const gears = new Set<number>();
    for (const c of logical.corners) {
      if (cornerOnFace(c.slot, face)) corners.add(c.pieceId);
    }
    if (isSideFace(face)) {
      for (const g of logical.gears) {
        if (gearOnSideFace(g.slot, face)) gears.add(g.pieceId);
      }
    } else {
      for (const g of logical.gears) gears.add(g.pieceId);
    }
    return { corners, gears };
  }

  function hover(face: Face | null, screen: { x: number; y: number } | null): void {
    hovered = face;
    if (ready) {
      if (face) {
        const h = highlightFor(face);
        setHighlight(visuals, h.corners, h.gears);
      } else {
        setHighlight(visuals, new Set(), new Set());
      }
    }
    if (face && screen) {
      tipEl.textContent = isSideFace(face)
        ? `${face}2 (180° flip) · click to turn`
        : `${face} (90° geared) · click CW, Shift/right-click CCW`;
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${screen.x - r.left + 14}px, ${screen.y - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      tipEl.hidden = true;
    }
  }

  function refresh(override?: BramStatus): void {
    const status: BramStatus = override ?? {
      solved: logical.isSolved(),
      alignedGears: logical.alignedGears(),
    };
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status,
    });
    if (ready && hovered) {
      const h = highlightFor(hovered);
      setHighlight(visuals, h.corners, h.gears);
    }
  }

  refresh();

  (window as unknown as Record<string, unknown>).__bramGear2 = {
    get state() {
      return logical;
    },
    play(alg: string) {
      const p = parseAlgorithm(alg);
      if (!p.ok) throw new Error(p.error);
      logical = logical.applySequence(p.moves);
      animator.jumpTo(logical);
      refresh();
      return formatSequence(p.moves);
    },
    preview(alg: string, moveStr: string, progress: number) {
      const base = alg
        ? BramGear2State.solved(variant).applySequence((parseAlgorithm(alg) as { ok: true; moves: Move[] }).moves)
        : BramGear2State.solved(variant);
      const mv = (parseAlgorithm(moveStr) as { ok: true; moves: Move[] }).moves[0]!;
      animator.preview(base, mv, progress);
    },
    scrambleSeed(seed: number) {
      const seq = generateScramble(18, mulberry32(seed));
      logical = BramGear2State.solved(variant).applySequence(seq);
      animator.jumpTo(logical);
      refresh();
      return formatSequence(seq);
    },
  };
}
