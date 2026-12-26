import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import * as THREE from 'three';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { baked } from '../render/baked';
import { GestureControls } from '../render/controls';
import { type ViewPreset, createStage } from '../render/scene';
import { type MixupVariant, SCENE_SCALE, TIMING, VARIANT_INFO } from './config';
import { CORNERS, isCircleTurn } from './geometry';
import {
  type AppliedTurn,
  type Notated,
  invertTurn,
  parseTurns,
  resolveAlgorithm,
  resolveTurn,
} from './notation';
import { buildModel } from './pieces';
import { Mixup1Animator } from './render/animator';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from './render/csg';
import { Mixup1TurnLabels } from './render/labels';
import { type Mixup1Visual, buildCore, buildMixup1Visuals, setHighlight } from './render/meshes';
import { Mixup1Picker, type Mixup1TurnMode, type PickTarget, mostlyMoving } from './render/picking';
import { generateScramble } from './scramble';
import { Mixup1State } from './state';
import { bindMixup1Keyboard } from './ui/keyboard';
import { type Mixup1Status, type Mixup1View, createMixup1Panel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const MIXUP1_VIEWS: Readonly<Record<Mixup1View, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const MODES: readonly Mixup1TurnMode[] = ['auto', 'skewb', 'half'];

export async function start(ctx: AppContext, variant: MixupVariant = 1): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  const info = VARIANT_INFO[variant];
  document.title = `${info.name} · 3D simulator`;

  const model = buildModel(variant);
  const history = new MoveHistory<AppliedTurn>((t) => invertTurn(t, variant));
  let mode: Mixup1TurnMode = 'auto';
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambleLeft = 0;
  let hovered: PickTarget | null = null;
  let flashUntil = 0;
  let statusTimer = 0;
  let logical = Mixup1State.solved(model);
  let ready = false;
  let animator!: Mixup1Animator;
  let visuals!: Mixup1Visual[];
  let picker!: Mixup1Picker;

  const stage = createStage(stageEl, MIXUP1_VIEWS, 'corner');
  const puzzleGroup = new THREE.Group();
  puzzleGroup.scale.setScalar(SCENE_SCALE);
  stage.root.add(puzzleGroup);

  const labels = new Mixup1TurnLabels(puzzleGroup);

  const panel = createMixup1Panel(
    panelEl,
    {
      onMode: setMode,
      onTurnButton: (turn, degrees, alt) => playTurn({ turn, degrees }, alt),
      onHoverTurn: (turn, degrees) => hover(turn ? { turn, degrees: degrees ?? 120 } : null, null),
      onExample: (alg) => {
        const err = applyAlg(alg);
        if (err) panel.flash(err);
      },
      onScramble: scramble,
      onReset: reset,
      onUndo: undo,
      onRedo: redo,
      onAlgorithm: (text) => history.apply(() => applyAlg(text)),
      onView: (view) => {
        stage.setView(view);
        panel.setView(view);
      },
      onLabels: (on) => labels.setVisible(on),
      onSpeed: (f) => {
        speed = f;
      },
    },
    variant,
  );

  let lastStatus: Mixup1Status = {
    solved: true,
    cubeShape: true,
    skewbAligned: true,
    protrudingSectors: 0,
    activeCorner: null,
    alignedCircles: [],
    unsolvedHalves: 0,
    blockedSkewb: [],
  };
  refresh({ ...lastStatus, loading: true });

  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });
  window.addEventListener('resize', () => stage.resize());

  const geos = await baked('skewbmixup1', `mfjs-meilong-skewb-mixup-${variant}`, async () => buildAllShapeGeometries(await loadManifold(wasmUrl), defaultCsgOptions(), variant));
  visuals = buildMixup1Visuals(model, geos);
  for (const v of visuals) puzzleGroup.add(v.group);
  puzzleGroup.add(buildCore());

  animator = new Mixup1Animator(puzzleGroup, visuals, Mixup1State.solved(model));
  picker = new Mixup1Picker(stage, puzzleGroup, visuals, () => animator.visualState, {
    onHover: (target, x, y) => hover(target, target ? { x, y } : null),
    onTurn: (target, alt) => playTurn(target, alt),
  });
  picker.setMode(mode);

  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => {
      picker.clearHover();
      hover(null, null);
    },
  });

  bindMixup1Keyboard({
    onCornerKey: (c, alt) => playTurn({ turn: c.name, degrees: mode === 'half' ? 60 : 120 }, alt),
    onCycleMode: () => setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]),
    onUndo: undo,
    onRedo: redo,
  });

  animator.onApplied = () => {
    if (scrambleLeft > 0) {
      scrambleLeft--;
      panel.setPlayed((scrambleMoves?.length ?? 0) - scrambleLeft);
    }
    if (!animator.busy) hover(hovered, null);
  };

  ready = true;
  scheduleStatus();

  function notatedFor(target: PickTarget, alternate: boolean): Notated {
    return {
      turn: target.turn,
      dir: alternate ? -1 : 1,
      degrees: target.degrees,
    };
  }

  function applyAlg(text: string): string | null {
    if (!ready) return `Still building the ${info.movingPieces} pieces…`;
    if (!text.trim()) return 'Type some moves first, e.g. UFR+60 UB UFR-60.';
    const p = parseTurns(text, variant);
    if (!p.ok) return p.error;
    const r = resolveAlgorithm(logical, p.turns);
    if (!r.ok) return r.error;
    for (const t of r.turns) enqueue(t);
    return null;
  }

  function playTurn(target: PickTarget, alternate: boolean): void {
    if (!ready) return;
    const r = resolveTurn(logical, notatedFor(target, alternate));
    if (!r.ok) {
      panel.flash(r.reason);
      flashBlockers(r.blockers);
      return;
    }
    enqueue(r.turn);
  }

  function enqueue(t: AppliedTurn, record = true): void {
    panel.clearFlash();
    logical.apply(t);
    animator.enqueue(t, TIMING.turnMs / speed);
    if (record) history.push(t);
    scheduleStatus();
  }

  function undo(): void {
    if (!ready) return;
    const m = history.undo();
    if (m) enqueue(m, false);
  }

  function redo(): void {
    if (!ready) return;
    const m = history.redo();
    if (m) enqueue(m, false);
  }

  function restart(): void {
    logical = Mixup1State.solved(model);
    animator.reset(visuals, Mixup1State.solved(model));
    history.clear();
    scrambleMoves = null;
    scrambleLeft = 0;
  }

  function reset(): void {
    if (!ready) return;
    restart();
    hover(hovered, null);
    scheduleStatus();
  }

  function scramble(): void {
    if (!ready) return;
    const s = scrambleNow('skewbmixup1', () => generateScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0)));
    restart();
    for (const t of s.turns) {
      logical.apply(t);
      animator.enqueue(t, TIMING.scrambleMoveMs / speed);
    }
    scrambleMoves = s.turns.map((t) => t.label);
    scrambleLeft = s.turns.length;
    scheduleStatus();
    panel.setPlayed(0);
  }

  function setMode(m: Mixup1TurnMode): void {
    mode = m;
    if (ready) picker.setMode(m);
    hover(hovered, null);
    refresh(lastStatus);
  }

  function flashBlockers(blockers: readonly number[]): void {
    const set = new Set(blockers);
    for (const v of visuals) setHighlight(v, set.has(v.pieceId) ? 'blocker' : 'none');
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(target: PickTarget | null, at: { x: number; y: number } | null): void {
    hovered = target;
    if (!ready) return;
    if (performance.now() < flashUntil) return;
    if (!target || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const steps60 = isCircleTurn(target.turn) ? Math.round(target.degrees / 60) : Math.round(target.degrees / 60);
    const check = st.turnCheck(target.turn, steps60);
    const moving = new Set(mostlyMoving(st, target.turn, target.degrees));
    const blockers = new Set(check.ok ? [] : check.blockers);
    for (const v of visuals) {
      setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : moving.has(v.pieceId) ? 'turn' : 'none');
    }
    labels.setActive(target.turn, !check.ok);

    if (at) {
      const tipText = check.ok
        ? isCircleTurn(target.turn)
          ? `${target.turn} · ${target.degrees}° circle turn${variant > 1 ? ' (click CW / Shift CCW)' : ''}`
          : `${target.turn} · ${target.degrees}° Skewb turn (click CW / Shift CCW)`
        : (check.reason ?? `${target.turn} blocked`);
      tipEl.textContent = tipText;
      tipEl.classList.toggle('is-blocked', !check.ok);
      const box = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - box.left + 14}px, ${at.y - box.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function scheduleStatus(): void {
    refresh(lastStatus);
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      lastStatus = computeStatus(logical);
      refresh(lastStatus);
    }, 30);
  }

  function computeStatus(st: Mixup1State): Mixup1Status {
    const activeCorner = st.activeSkewedCorner();
    const alignedCircles = st.alignedCircles().map((c) => c.name);
    const blockedSkewb = CORNERS.map((c) => c.name).filter((n) => !st.canTurn(n));
    return {
      solved: st.isSolved(),
      cubeShape: st.isCubeShape(),
      skewbAligned: st.isSkewbAligned(),
      protrudingSectors: st.protrudingSectors(),
      activeCorner,
      alignedCircles,
      unsolvedHalves: st.unsolvedSectors(),
      blockedSkewb,
    };
  }

  function refresh(status: Mixup1Status): void {
    panel.update({
      mode,
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleMoves,
      status,
    });
  }

  Object.assign(window as unknown as Record<string, unknown>, {
    skewbmixup1: {
      variant,
      model,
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
        return applyAlg(text) ?? 'ok';
      },
    },
  });
}
