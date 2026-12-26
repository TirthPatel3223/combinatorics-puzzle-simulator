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
import { FACE_AXIS, FACES, type Face, RING_NAME } from './geometry';
import { type Move, formatMove, invertMove, parseAlgorithm } from './notation';
import { GearedMixupAnimator } from './render/animator';
import { type MixupVisual, buildCoreMesh, buildMixupVisuals, setHighlight } from './render/meshes';
import { GearedMixupPicker } from './render/picking';
import { buildGearedMixupGeometry, defaultFillet } from './render/pieces';
import { generateScramble } from './scramble';
import { GearedMixupState } from './state';
import { type MixupStatus, type MixupView, createMixupPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const MIXUP_VIEWS: Readonly<Record<MixupView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'Geared Mixup · 3D simulator';

  const history = new MoveHistory<Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: Face | null = null;
  let logical = GearedMixupState.solved();
  let ready = false;
  let animator!: GearedMixupAnimator;
  let visuals!: MixupVisual[];
  let picker!: GearedMixupPicker;

  const stage = createStage(stageEl, MIXUP_VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, 1.24);

  const panel = createMixupPanel(panelEl, {
    onFaceButton: (face, ccw) => turn(face, ccw),
    onHoverFace: (face) => hover(face, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building pieces…';
      if (!text.trim()) return "Type some moves first, e.g. (R4 U R4 U')3.";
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

  refresh({ loading: true, solved: true, cube: true, shape: logical.shapeReport() });
  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const round = new URLSearchParams(location.search).get('round') !== '0';
  const geo = await baked('geared-mixup', round ? 'geared-mixup' : null, async () => buildGearedMixupGeometry(await loadManifoldKernel(wasmUrl), round ? defaultFillet() : null));
  visuals = buildMixupVisuals(geo);
  for (const v of visuals) stage.root.add(v.group);
  stage.root.add(buildCoreMesh(geo));
  animator = new GearedMixupAnimator(visuals, GearedMixupState.solved());
  ready = true;

  picker = new GearedMixupPicker(stage, visuals, {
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

  animator.onApplied = () => {
    panel.scrambleStep();
    picker.invalidate();
    if (hovered) hover(hovered, null);
  };

  function turn(face: Face, ccw: boolean) {
    if (!ready) return;
    enqueue({ face, amount: ccw ? -1 : 1 });
  }

  function enqueue(m: Move, record = true) {
    logical.apply(m);
    animator.enqueue(m, TIMING.moveMs / speed);
    if (record) history.push(m);
    refreshStatus();
  }

  function undo() {
    if (!ready) return;
    const m = history.undo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function redo() {
    if (!ready) return;
    const m = history.redo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function reset() {
    if (!ready) return;
    logical = GearedMixupState.solved();
    animator.reset(GearedMixupState.solved());
    picker.invalidate();
    history.clear();
    scrambleList = null;
    hover(hovered, null);
    refreshStatus();
  }

  function scramble() {
    if (!ready) return;
    const moves = generateScramble(mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = GearedMixupState.solved();
    animator.reset(GearedMixupState.solved());
    picker.invalidate();
    history.clear();
    for (const m of moves) {
      logical.apply(m);
      animator.enqueue(m, TIMING.fastMoveMs / speed);
    }
    scrambleList = moves.map(formatMove);
    refreshStatus();
  }

  function hover(face: Face | null, at: { x: number; y: number } | null) {
    hovered = face;
    if (!ready) return;
    if (!face || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const { layer, ring } = animator.visualState.movingParts(face);
    const inLayer = new Set(layer);
    const inRing = new Set(ring);
    for (const v of visuals) setHighlight(v, inLayer.has(v.pieceId) ? 'layer' : inRing.has(v.pieceId) ? 'ring' : 'none');
    labels.setActive(face);
    if (at) {
      tipEl.textContent = `${formatMove({ face, amount: 1 })} · 90° (${RING_NAME[FACE_AXIS[face]]} ring 45°, 8 gears spin 180°)`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function refreshStatus() {
    refresh({ solved: logical.isSolved(), cube: logical.isCubeShape(), shape: logical.shapeReport() });
  }

  function refresh(status: MixupStatus) {
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status,
    });
  }

  refreshStatus();

  Object.assign(window as unknown as Record<string, unknown>, {
    gearedMixup: {
      stage,
      get state() {
        return animator.visualState;
      },
      play(text: string) {
        const p = parseAlgorithm(text);
        if (!p.ok) return p.error;
        for (const m of p.moves) enqueue(m);
        return 'ok';
      },
      preview(text: string | null, t = 0.5) {
        if (text === null) return animator.previewAt(null);
        const p = parseAlgorithm(text);
        if (!p.ok || p.moves.length !== 1) return 'give one move';
        animator.previewAt(p.moves[0], t);
        return 'ok';
      },
    },
  });
}
