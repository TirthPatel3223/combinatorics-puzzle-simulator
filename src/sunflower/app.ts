import { pace } from '../ui/scramblePace';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { PUZZLE_INFO, TIMING } from './config';
import { AXIS_NAMES } from './geometry';
import { formatMove, nameTurn, parseSequence, resolveMove } from './notation';
import { SunflowerAnimator } from './render/animator';
import { AxisLabels } from './render/labels';
import { buildPieceVisuals, loadSunflowerShapes } from './render/meshes';
import { SunflowerPicker } from './render/picking';
import { SunflowerScrambler, createScrambleWorker } from './scrambler';
import { SunflowerModel, SunflowerState, type Turn, type TurnDir, invertTurn } from './state';
import { type StopChoice, bindSunflowerKeyboard } from './ui/keyboard';
import { type SunflowerView, createPanel } from './ui/panel';

const VIEWS: Readonly<Record<SunflowerView, ViewPreset>> = {
  corner: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 38, elevation: 28 },
  face: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 0, elevation: 0 },
  edge: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 45, elevation: 0 },
};

interface RecordedMove {
  readonly turn: Turn;
  readonly name: string;
}

/** Interactive 3D LanLan Sunflower Cube simulator. */
export function start(ctx: AppContext): void {
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = new SunflowerModel();
  let state = SunflowerState.solved(model);
  const history = new MoveHistory<RecordedMove>((m) => ({
    turn: invertTurn(model, m.turn),
    name: m.name.endsWith("'") ? m.name.slice(0, -1) : `${m.name}'`,
  }));

  let stopChoice: StopChoice = '2';
  let scrambleList: readonly string[] | null = null;
  let speedFactor = 1;
  let hoverAxis: number | null = null;
  let flashAxis: number | null = null;
  let flashUntil = 0;

  const stage = createStage(ctx.stageEl, VIEWS, 'corner');
  const picker = new SunflowerPicker(stage);
  const labels = new AxisLabels(stage.root, stage.root);
  const scrambler = new SunflowerScrambler(model, createScrambleWorker);

  let assets: ReturnType<typeof buildPieceVisuals> | null = null;
  let animator: SunflowerAnimator | null = null;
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
    const picked =
      stopChoice === '1'
        ? (stops.find((s) => s.isShallow) ?? stops[0])
        : (stops.find((s) => !s.isShallow) ?? stops[0]);
    enqueue(picked.turn, formatMove(nameTurn(state, picked.turn, dir)));
  };

  const panel = createPanel(ctx.panelEl, {
    onStop: (c) => {
      stopChoice = c;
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
        state = SunflowerState.solved(model);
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
      state = SunflowerState.solved(model);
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
        turns.push({ turn: t, name: formatMove(nameTurn(test, t, move.dir)) });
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

  panel.setStop(stopChoice);
  report();

  bindSunflowerKeyboard({
    onStop: (c) => {
      stopChoice = c;
      panel.setStop(c);
    },
    onToggle: () => {
      stopChoice = stopChoice === '1' ? '2' : '1';
      panel.setStop(stopChoice);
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

  void loadSunflowerShapes().then((shapes) => {
    assets = buildPieceVisuals(shapes);
    stage.root.add(assets.root);
    animator = new SunflowerAnimator(assets.visuals, state.clone());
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
