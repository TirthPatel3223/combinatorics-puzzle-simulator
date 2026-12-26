import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { AXIS_NAMES, axisKind } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { ButterflowerAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildPieceVisuals, loadButterflowerShapes } from './render/meshes';
import { ButterflowerPicker } from './render/picking';
import { ButterflowerScrambler, createScrambleWorker } from './scrambler';
import { ButterflowerModel, ButterflowerState, type Turn, type TurnDir, invertTurn } from './state';
import { type TurnMode, bindButterflowerKeyboard } from './ui/keyboard';
import { type ButterflowerView, createPanel } from './ui/panel';

const VIEWS: Readonly<Record<ButterflowerView, ViewPreset>> = {
  corner: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
  face: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 0, elevation: 0 },
  edge: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 0 },
};

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D LanLan Butterflower Cube simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new ButterflowerModel();
  let state = ButterflowerState.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => ({
    turn: invertTurn(model, m.turn),
    name: formatMove(nameTurn(state, invertTurn(model, m.turn))),
  }));

  let mode: TurnMode = 'half';
  let scrambleList: readonly string[] | null = null;
  let speedFactor = 1;
  let hoverAxis: number | null = null;
  let flashAxis: number | null = null;
  let flashUntil = 0;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const picker = new ButterflowerPicker(stage);
  const labels = new AxisLabels(stage.root, stage.root);
  const scrambler = new ButterflowerScrambler(model, createScrambleWorker);

  let assets: ReturnType<typeof buildPieceVisuals> | null = null;
  let animator: ButterflowerAnimator | null = null;
  let loading = true;

  const duration = () => TIMING.turnMs / speedFactor;

  const report = () =>
    panel.update({
      loading,
      solved: state.isSolved(),
      cube: state.isCubeShape(),
      outOfShape: state.outOfShapeCount(),
      freeAxes: state.freeAxes(),
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });

  const enqueue = (t: Turn, recordName?: string) => {
    const move = recordName ?? formatMove(nameTurn(state, t));
    history.push({ turn: t, name: move });
    state.apply(t, false);
    animator?.enqueue(t, duration());
    report();
  };

  const turnAxis = (axis: number, alternate: boolean) => {
    if (loading) return;
    if (!state.canTurn(axis)) {
      flashAxis = axis;
      flashUntil = performance.now() + TIMING.blockMs;
      panel.flash(`${AXIS_NAMES[axis]} is blocked by overhanging pieces`);
      return;
    }
    const dir: TurnDir = alternate ? 1 : -1;
    const stops = state.stops(axis, dir);
    if (stops.length === 0) return;

    if (axisKind(axis) === 'C') {
      enqueue(stops[0].turn, formatMove(nameTurn(state, stops[0].turn, dir)));
      return;
    }

    if (mode === 'half') {
      const half = stops.find((s) => s.isFull) ?? stops[0];
      enqueue(half.turn, formatMove(nameTurn(state, half.turn, dir)));
    } else {
      const firstJumble = stops.find((s) => !s.isFull) ?? stops[0];
      enqueue(firstJumble.turn, formatMove(nameTurn(state, firstJumble.turn, dir)));
    }
  };

  const panel = createPanel(ctx.panelEl, {
    onMode: (m) => {
      mode = m;
    },
    onAxis: turnAxis,
    onHoverAxis: (a) => {
      hoverAxis = a;
    },
    onScramble: () => {
      if (loading) return;
      hoverAxis = null;
      flashAxis = null;
      scrambler.request((scram) => {
        history.clear();
        state = ButterflowerState.solved(model);
        animator?.reset(state.clone());
        scrambleList = scram.turns.map((t) => t.name);
        for (const t of scram.turns) {
          history.push({ turn: t, name: t.name });
          state.apply(t, false);
          animator?.enqueue(t, duration());
        }
        report();
      });
    },
    onReset: () => {
      if (loading) return;
      history.clear();
      scrambleList = null;
      state = ButterflowerState.solved(model);
      animator?.reset(state.clone());
      report();
    },
    onUndo: () => {
      if (loading) return;
      const m = history.undo();
      if (!m) return;
      state.apply(m.turn, false);
      animator?.enqueue(m.turn, duration());
      report();
    },
    onRedo: () => {
      if (loading) return;
      const m = history.redo();
      if (!m) return;
      state.apply(m.turn, false);
      animator?.enqueue(m.turn, duration());
      report();
    },
    onAlgorithm: (text) => history.apply(() => {
      if (loading) return 'Still building geometry…';
      let seq;
      try {
        seq = parseSequence(text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      if (seq.length === 0) return null;
      const test = state.clone();
      const turns: Array<{ turn: Turn; name: string }> = [];
      for (const move of seq) {
        const t = resolveMove(test, move);
        if (!t) return `Blocked at "${formatMove(move)}"`;
        const preferredDir: TurnDir = move.kind === 'half' ? -1 : move.dir;
        turns.push({ turn: t, name: formatMove(nameTurn(test, t, preferredDir)) });
        test.apply(t, false);
      }
      for (const item of turns) enqueue(item.turn, item.name);
      return null;
    }),
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      speedFactor = f;
    },
  });

  panel.setMode(mode);
  report();

  bindButterflowerKeyboard({
    onToggleMode: () => {
      mode = mode === 'half' ? 'jumble' : 'half';
      panel.setMode(mode);
    },
    onUndo: () => {
      if (loading) return;
      const m = history.undo();
      if (!m) return;
      state.apply(m.turn, false);
      animator?.enqueue(m.turn, duration());
      report();
    },
    onRedo: () => {
      if (loading) return;
      const m = history.redo();
      if (!m) return;
      state.apply(m.turn, false);
      animator?.enqueue(m.turn, duration());
      report();
    },
  });

  new GestureControls(stage.renderer.domElement, stage, {
    onTap: (x, y, alt) => {
      if (loading || !animator) return;
      const ax = picker.axisUnder(x, y, animator.visualState);
      if (ax !== null) turnAxis(ax, alt);
    },
    onGestureStart: () => {
      hoverAxis = null;
    },
  });

  stage.renderer.domElement.addEventListener('pointermove', (e) => {
    if (loading || !animator || animator.busy) return;
    hoverAxis = picker.axisUnder(e.clientX, e.clientY, animator.visualState);
  });
  stage.renderer.domElement.addEventListener('pointerleave', () => {
    hoverAxis = null;
  });

  void loadButterflowerShapes().then((shapes) => {
    assets = buildPieceVisuals(shapes);
    stage.root.add(assets.root);
    animator = new ButterflowerAnimator(assets.visuals, state.clone());
    animator.onApplied = () => panel.scrambleStep();
    loading = false;
    report();
  });

  let prevLit = false;
  const updateHighlights = (now: number) => {
    if (!assets || !animator) return;
    const isFlashing = flashAxis !== null && now < flashUntil;
    const active = animator.busy && !isFlashing ? null : isFlashing ? flashAxis : hoverAxis;
    if (!isFlashing) flashAxis = null;

    if (active === null) {
      if (!prevLit) return;
      prevLit = false;
      labels.setActive(null, false);
      for (const v of assets.visuals) {
        v.bodyMaterial.emissive.setHex(0x000000);
        for (const sm of v.stickerMaterials) {
          sm.emissive.setHex(0x000000);
          sm.emissiveIntensity = 0;
        }
      }
      return;
    }

    prevLit = true;
    const st = animator.visualState;
    const free = st.canTurn(active);
    const members = new Set(st.members(active));
    labels.setActive(active, !free);

    for (const v of assets.visuals) {
      const lit = members.has(v.id);
      const em = isFlashing && lit ? 0x6b1111 : lit ? (free ? 0x162436 : 0x421414) : 0x000000;
      v.bodyMaterial.emissive.setHex(em);
      for (const sm of v.stickerMaterials) {
        sm.emissive.setHex(em);
        sm.emissiveIntensity = lit ? 0.35 : 0;
      }
    }
  };

  let raf = 0;
  const tick = (now: number) => {
    if (animator) pace.run(animator, now);
    updateHighlights(now);
    labels.update(stage.camera);
    stage.frame(now);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  void raf;
}
