import { pace } from '../ui/scramblePace';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { FACE_AXIS, type Face, SLICE_NAME } from '../gear3/geometry';
import type { Gear3Move } from '../gear3/moves';
import { formatMove, invertMove, parseAlgorithm } from '../gear3/notation';
import { Gear3Animator } from '../gear3/render/animator';
import { Gear3FaceLabels } from '../gear3/render/labels';
import { type Gear3SceneAssets, buildGear3SceneAssets, setHighlight } from '../gear3/render/meshes';
import { Gear3Picker } from '../gear3/render/picking';
import { Gear3State } from '../gear3/state';
import { bindGear3Keyboard } from '../gear3/ui/keyboard';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { loadManifoldKernel } from '../render/manifold';
import { type ViewPreset, createStage } from '../render/scene';
import { TIMING } from './config';
import { GEAR_MEGAMINX_MODEL as model } from './model';
import { buildGearMegaminxGeometry } from './render/pieces';
import { gearMegaminxScramble } from './scramble';
import { type GearMegaminxView, createGearMegaminxPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const C = 1 / Math.hypot(1, (1 + Math.sqrt(5)) / 2);
const S = C * ((1 + Math.sqrt(5)) / 2);

export const VIEWS: Readonly<Record<GearMegaminxView, ViewPreset>> = {
  /** The corner white / blue / red towards the viewer. */
  corner: { rows: IDENTITY_ROWS, azimuth: 42, elevation: 27 },
  /** White straight on, its centre tile on top and the point of the pentagon down. */
  face: { rows: [[0, 1, 0], [-S, 0, C], [C, 0, S]], azimuth: 0, elevation: 0 },
  /** The white / yellow edge, where the F axis comes out. */
  edge: { rows: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], azimuth: 0, elevation: 0 },
};

/** Interactive LanLan Gear Megaminx (`?puzzle=lanlan-gear-megaminx`): the Gear Cube engine of src/gear3 with this puzzle's own solids. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;

  const history = new MoveHistory<Gear3Move>(invertMove);
  let speed = 1;
  let scrambleList: readonly string[] | null = null;
  let hovered: Face | null = null;
  let ready = false;
  let logical = Gear3State.solved(model);
  let assets!: Gear3SceneAssets;
  let animator!: Gear3Animator;
  let picker!: Gear3Picker;

  const stage = createStage(stageEl, VIEWS, 'corner');
  const labels = new Gear3FaceLabels(stage.root, 1.86);

  const panel = createGearMegaminxPanel(panelEl, {
    onFaceButton: (face, ccw) => turn(face, ccw),
    onHoverFace: (face) => hover(face, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => history.apply(() => {
      if (!ready) return 'Still building the gears…';
      if (!text.trim()) return `Type some moves first, e.g. ${model.spec.exampleAlg}.`;
      const p = parseAlgorithm(text, model);
      if (!p.ok) return p.error;
      for (const m of p.moves) enqueue(m);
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
  refreshStatus();

  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  assets = buildGear3SceneAssets(model, await baked('gearmegaminx', 'lanlan-gear-megaminx', async () => buildGearMegaminxGeometry(await loadManifoldKernel(wasmUrl), model)));
  for (const v of assets.visuals) {
    stage.root.add(v.baseGroup);
    if (v.cogGroup) stage.root.add(v.cogGroup);
  }
  stage.root.add(assets.coreMesh);
  animator = new Gear3Animator(assets.visuals, Gear3State.solved(model));
  ready = true;

  picker = new Gear3Picker(stage, assets.visuals, () => animator.visualState, {
    onHover: (face, x, y) => hover(face, { x, y }),
    onTurn: (face, alt) => turn(face, alt),
  });
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindGear3Keyboard({ onFace: turn, onUndo: undo, onRedo: redo, onStepPuzzle: () => {} });

  animator.onApplied = () => {
    panel.scrambleStep();
    picker.invalidate();
    if (hovered) hover(hovered, null);
  };

  refreshStatus();

  // ---------------------------------------------------------------- turning

  function turn(face: Face, ccw: boolean): void {
    if (ready) enqueue({ face, amount: ccw ? -2 : 2 });
  }

  function enqueue(m: Gear3Move, record = true): void {
    logical.apply(m);
    animator.enqueue(m, TIMING.moveMs / speed);
    if (record) history.push(m);
    hover(null, null);
    refreshStatus();
  }

  function undo(): void {
    if (!ready) return;
    const m = history.undo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function redo(): void {
    if (!ready) return;
    const m = history.redo();
    if (m) enqueue(m, false);
    else refreshStatus();
  }

  function reset(): void {
    if (!ready) return;
    logical = Gear3State.solved(model);
    animator.reset(Gear3State.solved(model));
    picker.invalidate();
    history.clear();
    scrambleList = null;
    hover(hovered, null);
    refreshStatus();
  }

  function scramble(): void {
    if (!ready) return;
    const moves = gearMegaminxScramble(mulberry32((Math.random() * 2 ** 32) >>> 0));
    logical = Gear3State.solved(model);
    animator.reset(Gear3State.solved(model));
    picker.invalidate();
    history.clear();
    for (const m of moves) {
      history.push(m); // so that undoing them all solves it
      logical.apply(m);
      animator.enqueue(m, TIMING.scrambleMoveMs / speed);
    }
    scrambleList = moves.map((m) => formatMove(m));
    refreshStatus();
  }

  // ---------------------------------------------------------------- feedback

  function hover(face: Face | null, at: { x: number; y: number } | null): void {
    hovered = face;
    if (!ready) return;
    if (!face || animator.busy) {
      for (const v of assets.visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const { layer, slice } = animator.visualState.movingParts(face);
    const inLayer = new Set(layer);
    const inSlice = new Set(slice);
    for (const v of assets.visuals) {
      setHighlight(v, inLayer.has(v.pieceId) ? 'layer' : inSlice.has(v.pieceId) ? 'slice' : 'none');
    }
    labels.setActive(face);
    if (at) {
      const m = { face, amount: 2 } as const;
      const label = formatMove(m);
      tipEl.textContent = `${label} · 180° (${SLICE_NAME[FACE_AXIS[face]]} slice 90°, its gears spin 300°)`;
      tipEl.classList.remove('is-blocked');
      const r = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - r.left + 14}px, ${at.y - r.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function refreshStatus(): void {
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
      status: ready ? { solved: logical.isSolved(), report: logical.shapeReport() } : null,
    });
  }

  Object.assign(window as unknown as Record<string, unknown>, {
    gearMegaminx: {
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
      play(text: string) {
        const p = parseAlgorithm(text, model);
        if (!p.ok) return p.error;
        for (const m of p.moves) enqueue(m);
        return 'ok';
      },
      /** Freeze one move part way, to look at the gears in mesh. */
      preview(text: string | null, t = 0.5) {
        if (text === null) return animator.previewAt(null);
        const p = parseAlgorithm(text, model);
        if (!p.ok || p.moves.length !== 1) return 'give one move';
        animator.previewAt(p.moves[0], t);
        return 'ok';
      },
    },
  });
}
