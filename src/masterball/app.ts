import type { AppContext } from '../apps/context';
import { type Move, formatMove, invertMove, parseSequence } from '../assorted/notation';
import { bindKeyboard } from '../assorted/ui/keyboard';
import { createPanel } from '../assorted/ui/panel';
import { viewsOf } from '../assorted/views';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { scrambleNow } from '../render/readyScrambles';
import { createStage } from '../render/scene';
import { pace } from '../ui/scramblePace';
import { INFO, TIMING, VIEWS } from './config';
import { TurnAnimator } from './render/animator';
import { buildVisuals } from './render/meshes';
import { Labels, Picker } from './render/stage';
import { scramble } from './scramble';
import { GRIPS, PIECES, State, type Turn } from './state';

/** What the shared panel and notation ask for. */
export const MODEL = { count: PIECES, spec: { ...INFO, grips: GRIPS } };
export const turnOf = (m: Move): Turn => ({ grip: m.grip, steps: -m.dir * m.steps });
export const moveOf = ({ grip, steps }: Turn): Move => ({ grip, steps: Math.abs(steps), stop: 0, dir: steps > 0 ? -1 : 1 });
export const scrambleText = (random?: () => number): string[] => scramble(random).map((t) => formatMove(MODEL, moveOf(t)));

/** Interactive 3D simulator of the Masterball. */
export function start(ctx: AppContext): void {
  document.title = `${INFO.name} · 3D simulator`;

  let state = State.solved();
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  let speed = 1;
  let hover: number | null = null;

  const stage = createStage(ctx.stageEl, viewsOf({ views: VIEWS }), 'corner');
  const labels = new Labels(stage.root);
  const picker = new Picker(stage);
  const assets = buildVisuals();
  stage.root.add(assets.root);
  const animator = new TurnAnimator(assets.pieces, state.clone());
  const everyGrip = new Set(GRIPS.keys());

  const report = () =>
    panel.update({
      loading: false,
      seeking: false,
      solved: state.isSolved(),
      inShape: true,
      free: everyGrip,
      moves: history.listed.map((m) => ({ name: formatMove(MODEL, m) })),
      redoable: history.redoableListed.map((m) => ({ name: formatMove(MODEL, m) })),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });

  const show = (move: Move, ms: number) => {
    state.apply(turnOf(move));
    animator.enqueue(turnOf(move), ms / speed);
  };
  const play = (move: Move) => {
    history.push(move);
    show(move, TIMING.turnMs);
  };
  const turnGrip = (grip: number, anticlockwise: boolean) => {
    play({ grip, steps: 1, stop: 0, dir: anticlockwise ? 1 : -1 });
    report();
  };
  const replay = (move: Move | null) => {
    if (!move) return;
    show(move, TIMING.turnMs);
    report();
  };
  const undo = () => replay(history.undo());
  const redo = () => replay(history.redo());
  const restart = () => {
    hover = null;
    history.clear();
    state = State.solved();
    animator.reset(state.clone());
  };

  const panel = createPanel(ctx.panelEl, MODEL, {
    onGrip: turnGrip,
    onHoverGrip: (g) => {
      hover = g;
    },
    onScramble: () => {
      restart();
      scrambleList = scrambleNow('masterball', () => scrambleText());
      for (const move of parseSequence(MODEL, scrambleList.join(' '))) {
        history.mix(move);
        show(move, TIMING.scrambleMs);
      }
      report();
    },
    onReset: () => {
      restart();
      scrambleList = null;
      report();
    },
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      let seq: Move[];
      try {
        seq = parseSequence(MODEL, text);
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid algorithm';
      }
      seq.forEach((move) => play(move));
      report();
      return null;
    },
    onView: (v) => {
      stage.setView(v, true);
      panel.setView(v);
    },
    onLabels: (on) => labels.setVisible(on),
    onStops: () => {},
    onSpeed: (f) => {
      speed = f;
    },
  });
  animator.onApplied = () => panel.scrambleStep();
  report();
  bindKeyboard({ onUndo: undo, onRedo: redo, onKey: (code, anticlockwise) => panel.key(code, anticlockwise) });

  const canvas = stage.renderer.domElement;
  new GestureControls(canvas, stage, {
    onTap: (x, y, alt) => {
      const g = picker.gripUnder(x, y);
      if (g !== null) turnGrip(g, alt);
    },
    onGestureStart: () => {
      hover = null;
    },
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!animator.busy) hover = picker.gripUnder(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
  });

  let lit = '';
  const updateHighlights = () => {
    const active = animator.busy ? null : hover;
    const key = `${active} ${active === null ? '' : animator.visualState.key()}`;
    if (key === lit) return;
    lit = key;
    const members = new Set(active === null ? [] : animator.visualState.members(active));
    labels.setActive(active);
    assets.pieces.forEach((mesh, i) => mesh.material.emissive.setHex(members.has(i) ? 0x1a2028 : 0x000000));
  };

  const tick = (now: number) => {
    pace.run(animator, now);
    updateHighlights();
    labels.update();
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
