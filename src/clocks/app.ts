import { pace } from '../ui/scramblePace';
import * as THREE from 'three';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import type { ClockId } from './ids';
import { FLIP, allMove, parseMoves, pushMoves, turnMove } from './notation';
import { ClockAnimator } from './render/animator';
import { ClockLabels } from './render/labels';
import { ClockModel, type Hit } from './render/meshes';
import { scramble } from './scramble';
import { specOf } from './specs';
import { Clock, type Move, type Train, invertMove } from './state';
import { bindKeyboard } from './ui/keyboard';
import { createPanel } from './ui/panel';
import { CLOCK_VIEWS } from './views';

/** Interactive 3D simulator of the clock `id` (specs.ts). */
export function start(ctx: AppContext, id: ClockId): void {
  const spec = specOf(id);
  document.title = `${spec.name} · 3D simulator`;

  let clock = Clock.solved(spec);
  const history = new MoveHistory<Move>(invertMove);
  let scrambleList: readonly string[] | null = null;
  let wheel = 0;
  let hover: Hit | null = null;
  let hoverTurn = false;

  const stage = createStage(ctx.stageEl, CLOCK_VIEWS, 'front');
  const model = new ClockModel(spec);
  // Turning the clock over (y2) turns this group, so that the camera stays where it is.
  const over = new THREE.Group();
  over.add(model.root);
  stage.root.add(over);
  const labels = new ClockLabels(model);
  const animator = new ClockAnimator(clock.clone());

  const report = () =>
    panel.update({
      solved: clock.isSolved(),
      sides: [clock.faceSolved(clock.front), clock.faceSolved(clock.back)],
      up: clock.up.filter((u) => u !== clock.flipped).length,
      flipped: clock.flipped,
      moves: history.listed.map((m) => m.name),
      redoable: history.redoableListed.map((m) => m.name),
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleList,
    });

  const play = (moves: readonly Move[], record: 'push' | 'mix' | null = 'push') => {
    for (const m of moves) {
      clock.play(m);
      if (record) history[record](m);
    }
    animator.enqueue(moves);
    report();
  };
  const replay = (move: Move | null) => {
    if (move) play([move], null);
  };
  const turn = (hours: number) => play([turnMove(clock, wheel, hours)]);
  const chooseWheel = (w: number) => {
    if (w >= spec.wheels.length) return;
    wheel = w;
    panel.setWheel(w);
  };
  const restart = () => {
    hover = null;
    history.clear();
    clock = Clock.solved(spec);
    animator.reset(clock.clone());
  };

  const panel = createPanel(ctx.panelEl, spec, {
    onTurn: turn,
    onWheel: chooseWheel,
    onHoverTurn: (on) => {
      hoverTurn = on;
    },
    onAll: (up) => {
      const m = allMove(clock, up);
      if (m) play([m]);
    },
    onFlip: () => play([FLIP]),
    onScramble: () => {
      const moves = scramble(spec);
      restart();
      scrambleList = moves.map((m) => m.name);
      play(moves, 'mix');
    },
    onReset: () => {
      restart();
      scrambleList = null;
      report();
    },
    onUndo: () => replay(history.undo()),
    onRedo: () => replay(history.redo()),
    onAlgorithm: (text) => {
      try {
        play(parseMoves(clock, text));
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : 'Invalid moves';
      }
    },
    onView: (v) => {
      stage.setView('front', true);
      // Pins and wheels are named as seen, so looking at the other side means turning the clock over. It is no move to undo.
      if (clock.flipped !== (v === 'back')) play([FLIP], null);
    },
    onLabels: (on) => labels.setVisible(on),
    onSpeed: (f) => {
      animator.speed = f;
    },
  });
  animator.onApplied = () => panel.scrambleStep();
  report();
  bindKeyboard({ onUndo: () => replay(history.undo()), onRedo: () => replay(history.redo()), onTurn: turn, onWheel: chooseWheel, onFlip: () => play([FLIP]) });

  const canvas = stage.renderer.domElement;
  const pointer = new THREE.Vector2();
  const under = (x: number, y: number): Hit | null => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    return model.pick(pointer, stage.camera);
  };
  new GestureControls(canvas, stage, {
    onTap: (x, y, alternate) => {
      // While a scramble plays, what is seen is not yet what a click would move.
      if (animator.waiting > 2) return;
      const hit = under(x, y);
      if (!hit) return;
      if ('pin' in hit) play(pushMoves(clock, [hit.pin]));
      else if ('wheel' in hit) {
        chooseWheel(hit.wheel);
        // Clockwise as seen from the side that was clicked.
        const cw = hit.side > 0 !== clock.flipped;
        play([turnMove(clock, hit.wheel, cw !== alternate ? 1 : -1)]);
      } else panel.flash(spec.wheels.length === 1 ? 'Only the dial at the slot in the rim turns by hand' : 'Only the dials at the wheels turn by hand');
    },
    onGestureStart: () => {
      hover = null;
    },
  });
  canvas.addEventListener('pointermove', (e) => {
    hover = e.buttons || e.pointerType === 'touch' ? null : under(e.clientX, e.clientY);
    canvas.style.cursor = hover && !('dial' in hover) ? 'pointer' : '';
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
  });

  let lit = '';
  const light = () => {
    const seen = animator.seen;
    const w = hoverTurn ? wheel : hover && 'wheel' in hover ? hover.wheel : null;
    const pin = hover && 'pin' in hover ? hover.pin : null;
    const quiet = animator.waiting > 2;
    const key = quiet ? '' : `${w} ${pin} ${w === null ? '' : seen.up.map(Number).join('')}`;
    if (key === lit) return;
    lit = key;
    const train: Train | null = quiet || w === null ? null : seen.train(w);
    model.light(train, quiet ? null : pin);
  };

  let still = false;
  const tick = (now: number) => {
    const moving = animator.busy;
    const at = pace.run(animator, now);
    if (moving || !still || animator.seen !== drawn) {
      const pose = animator.pose(at);
      model.update(pose);
      over.rotation.y = pose.over * Math.PI;
      drawn = animator.seen;
      still = !moving;
    }
    light();
    stage.root.updateMatrixWorld(true);
    labels.update(animator.seen, stage.camera);
    stage.frame(now);
    requestAnimationFrame(tick);
  };
  let drawn: Clock | null = null;
  requestAnimationFrame(tick);
}
