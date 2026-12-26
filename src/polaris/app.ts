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
import { PUZZLE_INFO, SCENE_SCALE, TIMING } from './config';
import { CORNERS, type TurnName, isSkewbTurn } from './geometry';
import {
  type AppliedTurn,
  type Notated,
  invertTurn,
  parseTurns,
  resolveAlgorithm,
  resolveTurn,
  turnFor,
} from './notation';
import { buildModel } from './pieces';
import { PolarisAnimator } from './render/animator';
import { buildAllShapeGeometries, defaultCsgOptions, loadManifold } from './render/csg';
import { PolarisTurnLabels } from './render/labels';
import { type PolarisVisual, buildCore, buildPolarisVisuals, setHighlight } from './render/meshes';
import { PolarisPicker, type PolarisTurnMode, mostlyMoving } from './render/picking';
import { generateScramble } from './scramble';
import { PolarisState } from './state';
import { bindPolarisKeyboard } from './ui/keyboard';
import { type PolarisStatus, type PolarisView, createPolarisPanel } from './ui/panel';

const IDENTITY_ROWS: ViewPreset['rows'] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

export const POLARIS_VIEWS: Readonly<Record<PolarisView, ViewPreset>> = {
  corner: { rows: IDENTITY_ROWS, azimuth: 45, elevation: 28 },
  face: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: 45 },
};

const MODES: readonly PolarisTurnMode[] = ['auto', 'corner', 'skewb'];

export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = `${PUZZLE_INFO.name} · 3D simulator`;

  const model = buildModel();
  const history = new MoveHistory<AppliedTurn>(invertTurn);
  let mode: PolarisTurnMode = 'auto';
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambleLeft = 0;
  let hovered: TurnName | null = null;
  let flashUntil = 0;
  let statusTimer = 0;
  let logical = PolarisState.solved(model);
  let ready = false;
  let animator!: PolarisAnimator;
  let visuals!: PolarisVisual[];
  let picker!: PolarisPicker;

  const stage = createStage(stageEl, POLARIS_VIEWS, 'corner');
  const puzzleGroup = new THREE.Group();
  puzzleGroup.scale.setScalar(SCENE_SCALE);
  stage.root.add(puzzleGroup);

  const labels = new PolarisTurnLabels(puzzleGroup);
  labels.setModeCase(mode);

  const panel = createPolarisPanel(panelEl, {
    onMode: setMode,
    onTurnButton: (turn, alt) => playTurn(turn, alt),
    onHoverTurn: (turn) => hover(turn, null),
    onSkewAll: skewOrUnskewAll,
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
  });

  let lastStatus: PolarisStatus = {
    solved: true,
    cubeShape: true,
    skewbReady: false,
    skewedCorners: 0,
    unsolvedEdges: 0,
    blockedSkewb: CORNERS.map((c) => c.name),
    skewedSeats: CORNERS.map(() => false),
  };
  refresh({ ...lastStatus, loading: true });

  requestAnimationFrame(function loop(now) {
    if (ready) pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });
  window.addEventListener('resize', () => stage.resize());

  // Load Manifold WASM and build the 3 unique CSG shapes (Star Center, Corner, Edge Triangle).
  const geos = await baked('polaris', 'mfjs-meilong-polaris', async () => buildAllShapeGeometries(await loadManifold(wasmUrl), defaultCsgOptions()));
  visuals = buildPolarisVisuals(model, geos);
  for (const v of visuals) puzzleGroup.add(v.group);
  puzzleGroup.add(buildCore());

  animator = new PolarisAnimator(puzzleGroup, visuals, PolarisState.solved(model));
  picker = new PolarisPicker(stage, puzzleGroup, visuals, () => animator.visualState, {
    onHover: (turn, x, y) => hover(turn, turn ? { x, y } : null),
    onTurn: (turn, alt) => playTurn(turn, alt),
  });
  picker.setMode(mode);

  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => {
      picker.clearHover();
      hover(null, null);
    },
  });

  bindPolarisKeyboard({
    onCornerKey: (c, alt) => playTurn(mode === 'skewb' ? c.name : c.twistName, alt),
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

  // ------------------------------------------------------------------ actions

  function notatedFor(turn: TurnName, alternate: boolean): Notated {
    return {
      turn,
      dir: alternate ? -1 : 1,
      degrees: isSkewbTurn(turn) ? 120 : 60,
    };
  }

  function applyAlg(text: string): string | null {
    if (!ready) return 'Still building the 38 pieces…';
    if (!text.trim()) return "Type some moves first, e.g. ufr UFL' ufr'.";
    const p = parseTurns(text);
    if (!p.ok) return p.error;
    const r = resolveAlgorithm(logical, p.turns);
    if (!r.ok) return r.error;
    for (const t of r.turns) enqueue(t);
    return null;
  }

  function playTurn(turn: TurnName, alternate: boolean): void {
    if (!ready) return;
    const r = resolveTurn(logical, notatedFor(turn, alternate));
    if (!r.ok) {
      const names = r.blockingCorners.map((ci) => CORNERS[ci].twistName).join(', ');
      panel.flash(`${turn} blocked: twist ${names} to 60° first.`);
      flashBlockers(r.blockers);
      return;
    }
    enqueue(r.turn);
  }

  function skewOrUnskewAll(unskew: boolean): void {
    if (!ready) return;
    const moves: AppliedTurn[] = [];
    for (const c of CORNERS) {
      const skewed = logical.isCornerSkewed(c.id);
      if (unskew && skewed) {
        // Check whether +60° or -60° returns corner cap `c.id` to cube-aligned (orient < 24)
        const cw = turnFor(c.twistName, 1, 60);
        const test = logical.clone();
        test.apply(cw);
        moves.push(test.isCornerSkewed(c.id) ? turnFor(c.twistName, -1, 60) : cw);
      } else if (!unskew && !skewed) {
        moves.push(turnFor(c.twistName, 1, 60));
      }
    }
    for (const m of moves) enqueue(m);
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
    logical = PolarisState.solved(model);
    animator.reset(visuals, PolarisState.solved(model));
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
    const s = scrambleNow('polaris', () => generateScramble(model, mulberry32((Math.random() * 2 ** 32) >>> 0)));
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

  function setMode(m: PolarisTurnMode): void {
    mode = m;
    if (ready) picker.setMode(m);
    labels.setModeCase(m);
    hover(hovered, null);
    refresh(lastStatus);
  }

  // ------------------------------------------------------------------ feedback

  function flashBlockers(blockers: readonly number[]): void {
    const set = new Set(blockers);
    for (const v of visuals) setHighlight(v, set.has(v.pieceId) ? 'blocker' : 'none');
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(turn: TurnName | null, at: { x: number; y: number } | null): void {
    hovered = turn;
    if (!ready) return;
    if (performance.now() < flashUntil) return;
    if (!turn || animator.busy) {
      for (const v of visuals) setHighlight(v, 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const check = st.turnCheck(turn);
    const moving = new Set(mostlyMoving(st, turn));
    const blockers = new Set(check.ok ? [] : check.blockers);
    for (const v of visuals) {
      setHighlight(v, blockers.has(v.pieceId) ? 'blocker' : moving.has(v.pieceId) ? 'turn' : 'none');
    }
    labels.setActive(turn, !check.ok);

    if (at) {
      const tipText = check.ok
        ? isSkewbTurn(turn)
          ? `${turn} · 120° Skewb turn (click CW / Shift CCW)`
          : `${turn} · 60° corner cap twist (click CW / Shift CCW)`
        : `${turn} blocked by ${check.blockingCorners.map((ci) => CORNERS[ci].twistName).join(', ')}`;
      tipEl.textContent = tipText;
      tipEl.classList.toggle('is-blocked', !check.ok);
      const box = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - box.left + 14}px, ${at.y - box.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  // ------------------------------------------------------------------ status

  function scheduleStatus(): void {
    refresh(lastStatus);
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      lastStatus = computeStatus(logical);
      refresh(lastStatus);
    }, 30);
  }

  function computeStatus(st: PolarisState): PolarisStatus {
    const skewedSeats = CORNERS.map((c) => st.isCornerSkewed(c.id));
    const skewedCorners = skewedSeats.filter(Boolean).length;
    const blockedSkewb = CORNERS.map((c) => c.name).filter((n) => !st.canTurn(n));
    return {
      solved: st.isSolved(),
      cubeShape: st.isCubeShape(),
      skewbReady: st.isSkewbReady(),
      skewedCorners,
      unsolvedEdges: st.unsolvedEdges(),
      blockedSkewb,
      skewedSeats,
    };
  }

  function refresh(status: PolarisStatus): void {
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
    polaris: {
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
