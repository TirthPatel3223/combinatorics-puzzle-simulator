/**
 * Entry point for the Geared 5×5×5 3D simulator (`?puzzle=gear-5x5`).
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
import { FACES, type Face, PIECE_SLOTS, layerAlongFace } from './geometry';
import { type Move, formatMove, formatSequence, invertMove, parseAlgorithm } from './notation';
import { Gear5Animator } from './render/animator';
import { type Gear5Visuals, buildGear5Visuals, setHighlight } from './render/meshes';
import { Gear5Picker } from './render/picking';
import { buildGear5Geometry } from './render/pieces';
import { generateScramble } from './scramble';
import { Gear5State } from './state';
import { type Gear5Status, type Gear5View, createGear5Panel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const GEAR5_VIEWS: Readonly<Record<Gear5View, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 40, elevation: 26 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'Gear 5×5×5 · 3D simulator';

  const history = new MoveHistory<Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: Face | null = null;
  let logical = Gear5State.solved();
  let ready = false;
  let animator!: Gear5Animator;
  let visuals!: Gear5Visuals;
  let picker!: Gear5Picker;

  const stage = createStage(stageEl, GEAR5_VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, 1.32);

  const panel = createGear5Panel(panelEl, {
    onFaceButton: (face, ccw) => turn(face, ccw),
    onHoverFace: (face) => hover(face, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building 5×5×5 gears…';
      if (!text.trim()) return 'Type some moves first, e.g. (R2 U2)4.';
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

  refresh({ loading: true, solved: true, solvedFaces: 6 });
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const geo = await baked('gear5', 'gear-5x5', async () => buildGear5Geometry(await loadManifoldKernel(wasmUrl)));
  visuals = buildGear5Visuals(geo);
  for (const p of visuals.pieces) {
    stage.root.add(p.group);
    if (p.carrierGroup) stage.root.add(p.carrierGroup);
  }
  stage.root.add(visuals.core);
  animator = new Gear5Animator(visuals, Gear5State.solved());
  animator.onApplied = () => panel.scrambleStep();
  ready = true;

  picker = new Gear5Picker(stage, visuals, {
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
    enqueue({ face, steps: ccw ? -1 : 1 });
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
    const seq = generateScramble(22, mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = Gear5State.solved();
    animator.jumpTo(logical);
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
    logical = Gear5State.solved();
    history.clear();
    scrambleList = null;
    animator.jumpTo(logical);
    refresh();
  }

  function movingPieceIds(face: Face): Set<number> {
    const ids = new Set<number>();
    for (const p of logical.pieces) {
      const layer = layerAlongFace(PIECE_SLOTS[p.slot]!.grid, face);
      if (layer === 2 || layer === 1) ids.add(p.pieceId);
    }
    return ids;
  }

  function hover(face: Face | null, screen: { x: number; y: number } | null): void {
    hovered = face;
    if (ready) {
      setHighlight(visuals, face ? movingPieceIds(face) : new Set());
    }
    if (face && screen) {
      tipEl.textContent = `${face}2 (180° outer + 90° inner) · click CW, Shift/right-click 2′ CCW`;
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${screen.x - r.left + 14}px, ${screen.y - r.top + 16}px)`;
      tipEl.hidden = false;
    } else {
      tipEl.hidden = true;
    }
  }

  function refresh(override?: Gear5Status): void {
    const status: Gear5Status = override ?? {
      solved: logical.isSolved(),
      solvedFaces: logical.solvedFaceCount(),
    };
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status,
    });
    if (ready && hovered) setHighlight(visuals, movingPieceIds(hovered));
  }

  refresh();

  (window as unknown as Record<string, unknown>).__gear5 = {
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
        ? Gear5State.solved().applySequence((parseAlgorithm(alg) as { ok: true; moves: Move[] }).moves)
        : Gear5State.solved();
      const mv = (parseAlgorithm(moveStr) as { ok: true; moves: Move[] }).moves[0]!;
      animator.preview(base, mv, progress);
    },
    scrambleSeed(seed: number) {
      const seq = generateScramble(22, mulberry32(seed));
      logical = Gear5State.solved().applySequence(seq);
      animator.jumpTo(logical);
      refresh();
      return formatSequence(seq);
    },
  };
}
