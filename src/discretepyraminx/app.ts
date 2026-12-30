import { scrambleNow } from '../render/readyScrambles';
import { pace } from '../ui/scramblePace';
import * as THREE from 'three';
import type { AppContext } from '../apps/context';
import { MoveHistory } from '../puzzle/history';
import { mulberry32 } from '../puzzle/moves';
import { GestureControls } from '../render/controls';
import { createStage } from '../render/scene';
import { LOOK, MM, TIMING } from './config';
import { CUBE_NORMAL, EDGES, EDGE_NAMES, EDGE_OF_FACE, FACE_COLOR, HALVES, TIPS, WINGS, dirVec, faceAxis, faceSide, octantSigns } from './geometry';
import { type Notated, coreMove, edgeMove, invertNotated, parseAlgorithm } from './notation';
import { DiscreteAnimator } from './render/animator';
import { EdgeLabels } from './render/labels';
import { type Highlight, buildVisuals, setHighlight, setMarked } from './render/meshes';
import { JunctionDots, halfLabel } from './render/dots';
import { DiscretePicker, type PickTarget } from './render/picking';
import { layoutOf } from './bars';
import { generateScramble, lineUpMoves } from './scramble';
import { DiscreteState, type MoveCheck } from './state';
import { bindDiscreteKeyboard } from './ui/keyboard';
import { DISCRETE_VIEWS } from './views';
import { type DiscretePanel, type DiscreteStatus, createDiscretePanel } from './ui/panel';

/** The LimCube Discrete Pyraminx app. */
export async function start(ctx: AppContext): Promise<void> {
  const { stageEl, panelEl, tipEl } = ctx;
  document.title = 'LimCube Discrete Pyraminx · 3D simulator';

  const history = new MoveHistory<Notated>(invertNotated);
  let speed = 1;
  let scrambleMoves: readonly string[] | null = null;
  let scrambleLeft = 0;
  let hovered: number | null = null;
  /** The state after every queued move: new moves are checked against it. */
  let logical = DiscreteState.solved();

  const stage = createStage(stageEl, DISCRETE_VIEWS, 'corner');
  const labels = new EdgeLabels(stage.root);

  const { halves, wings, cells, core } = buildVisuals();
  stage.root.add(core);
  const animator = new DiscreteAnimator(stage.root, halves, wings, cells, DiscreteState.solved());

  let panel!: DiscretePanel;
  panel = createDiscretePanel(panelEl, {
    onMove: (label) => playLabel(label),
    onLineUp: (edge) => lineUp(edge),
    onHoverEdge: (e) => hover(e, null),
    onScramble: scramble,
    onReset: reset,
    onUndo: undo,
    onRedo: redo,
    onAlgorithm: (text) => {
      if (!text.trim()) return "Type some moves first, e.g. UR- UL+ FR+ FL- *UF.";
      const p = parseAlgorithm(text);
      if (!p.ok) return p.error;
      // Check the whole sequence against a copy first, so a blocked move leaves everything untouched.
      const probe = logical.clone();
      for (const n of p.moves) {
        const c = probe.check(n.move);
        if (!c.ok) return `${n.label} is blocked: ${describeBlockers(c, probe)}.`;
        probe.apply(n.move);
      }
      for (const n of p.moves) enqueue(n);
      return null;
    },
    onView: (view) => {
      stage.setView(view);
      panel.setView(view);
    },
    onLabels: (on) => labels.setVisible(on),
    onPick: (on) => {
      if (on && dots.visible) {
        dots.setVisible(false);
        refreshPlane();
      }
      picking = on;
      panel.setModes(dots.visible, picking);
      tipEl.hidden = true;
      refreshPick();
    },
    onPickClear: () => {
      for (const key of marks) markKey(key, false);
      marks.clear();
      refreshPick();
    },
    onPickCopy: () => {
      void navigator.clipboard?.writeText(pickReportText()).then(
        () => panel.flash('Piece list copied.'),
        () => panel.flash('Could not copy: select the list text instead.'),
      );
    },
    onDots: (on) => {
      if (on && picking) {
        picking = false;
        refreshPick();
      }
      panel.setModes(on, picking);
      dots.setVisible(on);
      if (on) dots.rebuild(animator.visualState);
      tipEl.hidden = true;
      refreshPlane();
    },
    onDotsClear: () => {
      dots.clear();
      refreshPlane();
    },
    onDotsCopy: () => {
      const text = planeReportText ?? 'Plane finder: no plane yet (select at least three dots).';
      void navigator.clipboard?.writeText(text).then(
        () => panel.flash('Plane report copied.'),
        () => panel.flash('Could not copy: select the report text instead.'),
      );
    },
    onSpeed: (f) => {
      speed = f;
    },
  });

  let lastStatus: DiscreteStatus = { loading: false, solved: true, pyramid: true, displaced: 0, coreFree: [], barFree: [] };
  refresh(lastStatus);
  requestAnimationFrame(function loop(now) {
    pace.run(animator, now);
    labels.update(stage.camera);
    stage.frame(now);
    requestAnimationFrame(loop);
  });

  const dots = new JunctionDots(stage.root);
  /** Piece picker: on/off and the marked parts ("h<half>:<part>" or "c<cell>"). */
  let picking = false;
  const marks = new Set<string>();
  let planeReportText: string | null = null;
  const picker = new DiscretePicker(stage, halves, wings, cells, () => dots.targets, () => animator.visualState, {
    onHover: (t, x, y) => {
      if (picking) return hoverPart(t, { x, y });
      if (dots.visible) return hoverDot(t?.kind === 'dot' ? t.index : -1, { x, y });
      if (t?.kind === 'core') hoverCore(t.octant, { x, y });
      else hover(t?.kind === 'bar' ? t.edge : null, { x, y });
    },
    onTurn: (t, alt) => {
      if (picking) {
        const key = t.kind === 'bar' ? `${t.piece === 'blade' ? 'b' : 'w'}${t.id}` : t.kind === 'core' ? `c${t.cell}` : null;
        if (!key) return;
        const on = !marks.has(key);
        if (on) marks.add(key);
        else marks.delete(key);
        markKey(key, on);
        refreshPick();
        return;
      }
      if (dots.visible) {
        if (t.kind === 'dot') {
          dots.toggle(t.index);
          refreshPlane();
        } else panel.flash('Plane finder is on: click the dots (switch it off to turn the puzzle by clicking).');
        return;
      }
      if (t.kind === 'bar') turnBar(t.edge, alt);
      else if (t.kind === 'core') turnCore(t.octant, alt);
    },
  });

  // ---------------------------------------------------------------- piece picker

  const COLOUR_WORD: Readonly<Record<string, string>> = { blue: 'blue', green: 'green', orange: 'orange', yellow: 'yellow' };
  const cellWord = (id: number) => (id < 4 ? `core cell with the ${FACE_COLOR[TIPS[id]]} centre cap` : `plain core cell (home under tip ${TIPS[id - 4]})`);

  /** A part's name: which piece it is (by its colours) and where it is now. */
  function partName(key: string, st: DiscreteState = animator.visualState): string {
    if (key.startsWith('c')) {
      const id = Number(key.slice(1));
      const o = st.cells.indexOf(id);
      const sg = octantSigns(o);
      return `${cellWord(id)}, now in octant (${sg.map((v) => (v > 0 ? '+' : '-')).join('')})`;
    }
    const id = Number(key.slice(1));
    if (key.startsWith('w')) {
      const w = WINGS[id];
      const half = HALVES[w.half];
      const s = st.wings[id];
      return `${COLOUR_WORD[w.color]} WING (home: beside the ${EDGE_NAMES[half.edge]} bar's ${half.tip}-end blade), now on the ${EDGE_NAMES[EDGE_OF_FACE[s.face]]} face beside slot (${dirVec(s.face, s.dir).join(',')})`;
    }
    const half = HALVES[id];
    return `${half.colors.map((c) => COLOUR_WORD[c]).join('/')} BLADE (home: ${EDGE_NAMES[half.edge]} bar, ${half.tip} end), now ${halfLabel(st, id)}`;
  }

  function markKey(key: string, on: boolean) {
    const id = Number(key.slice(1));
    setMarked(key[0] === 'c' ? cells[id] : key[0] === 'w' ? wings[id] : halves[id], 0, on);
  }

  function hoverPart(t: PickTarget | null, at: { x: number; y: number }) {
    if (!t || t.kind === 'dot') {
      tipEl.hidden = true;
      return;
    }
    const key = t.kind === 'bar' ? `${t.piece === 'blade' ? 'b' : 'w'}${t.id}` : `c${t.cell}`;
    showTip(`${marks.has(key) ? 'Unmark' : 'Mark'}: ${partName(key)}`, false, at);
  }

  function sortedMarks(): string[] {
    const order = 'bwc';
    return [...marks].sort((a, b) => (a[0] !== b[0] ? order.indexOf(a[0]) - order.indexOf(b[0]) : a.localeCompare(b, undefined, { numeric: true })));
  }

  function refreshPick() {
    if (!picking && marks.size === 0) {
      panel.setPickReport(null);
      return;
    }
    const list = sortedMarks();
    panel.setPickReport([
      `${list.length} part${list.length === 1 ? '' : 's'} marked${picking ? '' : ' (picker off: marks stay on the pieces)'}:`,
      ...list.map((k) => `• ${partName(k)}`),
    ]);
  }

  function pickReportText(): string {
    const list = sortedMarks();
    return [
      'Discrete Pyraminx piece picker',
      `Moves played: ${history.moves.map((m) => m.label).join(' ') || '(none)'}`,
      `Marked parts (${list.length}), keys ${list.join(' ')}:`,
      ...list.map((k) => `- ${partName(k)}`),
    ].join('\n');
  }

  function hoverDot(i: number, at: { x: number; y: number }) {
    dots.setHover(i);
    if (i < 0) {
      tipEl.hidden = true;
      return;
    }
    showTip(`Junction dot · click to ${'select or drop'} it`, false, at);
  }

  /** Fit the plane through the selected dots and show which pieces lie on which side. */
  function refreshPlane() {
    if (!dots.visible) {
      highlightAll(() => 'none');
      panel.setPlaneReport(null);
      planeReportText = null;
      return;
    }
    const st = animator.visualState;
    const f = dots.fit(st);
    if (!f) {
      highlightAll(() => 'none');
      const k = dots.selection.length;
      panel.setPlaneReport([`${k} of ${dots.count} dots selected${k < 3 ? ` · select ${3 - k} more for a plane` : ' · they lie on a line: add one off it'}.`]);
      planeReportText = null;
      return;
    }
    highlightAll(
      (id) => (f.halves[id] === 'beyond' ? 'moving' : f.halves[id] === 'cut' ? 'blocker' : 'none'),
      (id) => (f.cells[id] === 'beyond' ? 'moving' : f.cells[id] === 'cut' ? 'blocker' : 'none'),
      (id) => (f.wings[id] === 'beyond' ? 'moving' : f.wings[id] === 'cut' ? 'blocker' : 'none'),
    );
    const fmt = (v: number) => v.toFixed(3);
    const mm = (v: number) => (v / MM).toFixed(1);
    const beyond = HALVES.filter((h) => f.halves[h.id] === 'beyond').map((h) => halfLabel(st, h.id));
    const cut = HALVES.filter((h) => f.halves[h.id] === 'cut').map((h) => `blade ${halfLabel(st, h.id)} (${f.cutDepthMm[h.id].toFixed(1)} mm)`);
    const wingName = (w: number) => `${WINGS[w].color} wing on ${EDGE_NAMES[EDGE_OF_FACE[st.wings[w].face]]}`;
    const wingsBeyond = WINGS.filter((w) => f.wings[w.id] === 'beyond').map((w) => wingName(w.id));
    const wingsCut = WINGS.filter((w) => f.wings[w.id] === 'cut').map((w) => `${wingName(w.id)} (${f.wingCutMm[w.id].toFixed(1)} mm)`);
    const cellName = (id: number) => (id < 4 ? `cap cell of face opposite ${TIPS[id]}` : `cell under tip ${TIPS[id - 4]}`);
    const cellsBeyond = f.cells.flatMap((s2, id) => (s2 === 'beyond' ? [cellName(id)] : []));
    const cellsCut = f.cells.flatMap((s2, id) => (s2 === 'cut' ? [cellName(id)] : []));
    const lines = [
      `${dots.selection.length} dots selected · they fit the plane within ${f.errMm.toFixed(1)} mm.`,
      `Plane: normal (${fmt(f.n[0])}, ${fmt(f.n[1])}, ${fmt(f.n[2])}), ${mm(f.d)} mm from the centre.`,
      `Closest standard plane: ${f.nearest.name} (${f.nearest.angle.toFixed(1)}° off, ${f.nearest.offsetMm.toFixed(1)} mm apart).`,
      `Far side, blue: ${beyond.length} blades: ${beyond.join(', ') || 'none'}; ${wingsBeyond.length} wings: ${wingsBeyond.join(', ') || 'none'}.`,
      `Cut by the plane, red (depth on the shorter side): ${[...cut, ...wingsCut].join(', ') || 'nothing'}.`,
      `Core cells on the far side: ${cellsBeyond.join(', ') || 'none'}; cut: ${cellsCut.join(', ') || 'none'}.`,
    ];
    panel.setPlaneReport(lines);
    planeReportText = [
      `Discrete Pyraminx plane finder`,
      `Moves played: ${history.moves.map((m) => m.label).join(' ') || '(none)'}`,
      `Selected dots (model units): ${dots.selection.map((p) => `(${fmt(p[0])}, ${fmt(p[1])}, ${fmt(p[2])})`).join(' ')}`,
      ...lines,
    ].join('\n');
  }
  new GestureControls(stageEl, stage, {
    onTap: (x, y, alt) => picker.tap(x, y, alt),
    onGestureStart: () => picker.clearHover(),
  });
  bindDiscreteKeyboard({ onMove: (label) => playLabel(label), onUndo: undo, onRedo: redo });

  animator.onApplied = () => {
    if (marks.size) refreshPick();
    if (dots.visible) {
      dots.rebuild(animator.visualState);
      refreshPlane();
    }
    if (scrambleLeft > 0) {
      scrambleLeft--;
      panel.setPlayed((scrambleMoves?.length ?? 0) - scrambleLeft);
    }
    if (hovered !== null) hover(hovered, null);
  };

  // ---------------------------------------------------------------- moves

  const barNames = (ids: readonly number[], st: DiscreteState, wingIds: readonly number[] = []) => [
    ...new Set([...ids.map((id) => st.halves[id].face), ...wingIds.map((w) => st.wings[w].face)].map((f) => EDGE_NAMES[EDGE_OF_FACE[f]])),
  ];
  const list = (xs: readonly string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);

  function describeBlockers(c: MoveCheck & { ok: false }, st: DiscreteState = logical): string {
    const names = barNames(c.blockers, st);
    if (c.reason === 'align')
      return `the ${list(names)} bar${names.length > 1 ? 's lie' : ' lies'} across the axis: turn ${names.length > 1 ? 'them' : 'it'} 45° first (Line up does it)`;
    if (c.reason === 'collide') {
      const parts = barNames(c.blockers, st, c.blockerWings ?? []).map((n) => `the ${n} bar`);
      if (c.blockerCells?.length) parts.push('a centre cap');
      if (!parts.length) return 'the small wings would have no room afterwards';
      return `${list(parts)} ${parts.length > 1 ? 'are' : 'is'} in the way`;
    }
    return 'nothing to turn';
  }

  /** The core half turn (90 degrees, or back) that a click on the cell in `octant` makes, if its axis is free. */
  function coreTurnAt(st: DiscreteState, octant: number, alt: boolean): Notated | null {
    const signs = octantSigns(octant);
    for (let axis = 0; axis < 3; axis++) {
      const face = CUBE_NORMAL.findIndex((_, f) => faceAxis(f) === axis && faceSide(f) === signs[axis]);
      const n = coreMove(EDGE_OF_FACE[face], alt ? -1 : 1);
      if (st.canMove(n.move)) return n;
    }
    return null;
  }

  const LOCKED = 'The core is locked: no bar around an axis may lie across it (turn them 45°, or use Line up in Core half turns)';

  function turnCore(octant: number, alt: boolean) {
    const n = coreTurnAt(logical, octant, alt);
    if (n) enqueue(n);
    else panel.flash(LOCKED + '.');
  }

  /**
   * The core half turn a click on a bar makes instead of a bar turn: when the bar is locked both ways and its own
   * core half is free (with the four bars around it lined up, the bar on each end face is always locked).
   */
  function barCoreTurn(st: DiscreteState, edge: number, alt: boolean): Notated | null {
    if (st.canMove(edgeMove(edge, 1).move) || st.canMove(edgeMove(edge, -1).move)) return null;
    const n = coreMove(edge, alt ? -1 : 1);
    return st.canMove(n.move) ? n : null;
  }

  function turnBar(edge: number, alt: boolean) {
    const core = barCoreTurn(logical, edge, alt);
    if (core) enqueue(core);
    else playMove(edgeMove(edge, alt ? -1 : 1));
  }

  function lineUp(edge: number) {
    const axis = faceAxis(EDGES[edge].face);
    const moves = lineUpMoves(logical, axis);
    if (!moves) {
      panel.flash(
        layoutOf(logical)
          ? `The bars can't be lined up for *${EDGE_NAMES[edge]} from here.`
          : `A bar is bent (its halves don't point opposite ways): Line up only plans from straight bars.`,
      );
      return;
    }
    if (!moves.length) {
      panel.flash(`Already lined up: *${EDGE_NAMES[edge]} can turn (click the core, or the buttons).`);
      return;
    }
    for (const n of moves) playMove(n);
  }

  function playLabel(label: string) {
    const p = parseAlgorithm(label);
    if (p.ok && p.moves[0]) playMove(p.moves[0]);
  }

  function playMove(n: Notated) {
    const c = logical.check(n.move);
    if (!c.ok) {
      panel.flash(`${n.label} can't turn: ${describeBlockers(c)}.`);
      flashBlockers(c.blockers, c.blockerCells ?? [], c.blockerWings ?? []);
      return;
    }
    enqueue(n);
  }

  function enqueue(n: Notated, record = true) {
    logical.apply(n.move);
    animator.enqueue(n, TIMING.moveMs / speed);
    if (record) history.push(n);
    scheduleStatus();
  }

  function undo() {
    const m = history.undo();
    if (m) enqueue(m, false);
  }

  function redo() {
    const m = history.redo();
    if (m) enqueue(m, false);
  }

  function restart() {
    logical = DiscreteState.solved();
    animator.reset(DiscreteState.solved());
    history.clear();
    scrambleMoves = null;
    scrambleLeft = 0;
  }

  function reset() {
    restart();
    hover(hovered, null);
    scheduleStatus();
  }

  function scramble() {
    const s = scrambleNow('discretepyraminx', () => ({ moves: generateScramble(mulberry32((Math.random() * 2 ** 32) >>> 0)).moves }));
    restart();
    // Every scramble move is played and listed; the state never jumps.
    for (const n of s.moves) {
      logical.apply(n.move);
      animator.enqueue(n, TIMING.scrambleMs / speed);
    }
    scrambleMoves = s.moves.map((n) => n.label);
    scrambleLeft = s.moves.length;
    scheduleStatus();
    panel.setPlayed(0);
  }

  // ---------------------------------------------------------------- feedback

  let flashUntil = 0;
  function highlightAll(f: (id: number) => Highlight, g: (id: number) => Highlight = () => 'none', w: (id: number) => Highlight = () => 'none') {
    halves.forEach((v, id) => setHighlight(v, f(id)));
    wings.forEach((v, id) => setHighlight(v, w(id)));
    cells.forEach((v, id) => setHighlight(v, g(id)));
  }

  /** Highlight what a checked move turns. */
  function highlightMove(st: DiscreteState, c: MoveCheck) {
    const hs = new Set(c.ok ? c.halves : []);
    const ws = new Set(c.ok ? c.wings : []);
    const cs = new Set(c.ok ? c.cells.map((o) => st.cells[o]) : []);
    highlightAll(
      (id) => (hs.has(id) ? 'moving' : 'none'),
      (id) => (cs.has(id) ? 'moving' : 'none'),
      (id) => (ws.has(id) ? 'moving' : 'none'),
    );
  }

  function flashBlockers(blockers: readonly number[], blockerCells: readonly number[] = [], blockerWings: readonly number[] = []) {
    const set = new Set(blockers);
    const cellSet = new Set(blockerCells);
    const wingSet = new Set(blockerWings);
    highlightAll(
      (id) => (set.has(id) ? 'blocker' : 'none'),
      (id) => (cellSet.has(id) ? 'blocker' : 'none'),
      (id) => (wingSet.has(id) ? 'blocker' : 'none'),
    );
    flashUntil = performance.now() + 1400;
    window.setTimeout(() => {
      if (performance.now() >= flashUntil) hover(hovered, null);
    }, 1450);
  }

  function hover(edge: number | null, at: { x: number; y: number } | null) {
    hovered = edge;
    if (dots.visible || picking) return;
    if (performance.now() < flashUntil) return;
    if (edge === null || animator.busy) {
      highlightAll(() => 'none');
      labels.setActive(null);
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const core = barCoreTurn(st, edge, false);
    if (core) {
      // A locked end bar: the click turns its core half through the centre.
      highlightMove(st, st.check(core.move));
      labels.setActive(edge);
      if (at) showTip(`${EDGE_NAMES[edge]} bar is locked · click: core half ${core.label} through the centre (Shift: back)`, false, at);
      return;
    }
    const face = EDGES[edge].face;
    const on = new Set(st.onFace(face));
    const onW = new Set(st.wingsOnFace(face));
    highlightAll(
      (id) => (on.has(id) ? 'moving' : 'none'),
      () => 'none',
      (id) => (onW.has(id) ? 'moving' : 'none'),
    );
    labels.setActive(edge);
    if (at) {
      const name = EDGE_NAMES[edge];
      const fwd = st.canMove(edgeMove(edge, 1).move);
      const back = st.canMove(edgeMove(edge, -1).move);
      tipEl.textContent =
        fwd && back
          ? `${name} bar · +45° (Shift: −45°)`
          : fwd
            ? `${name} bar · +45° (−45° is blocked)`
            : back
              ? `${name} bar · Shift: −45° (+45° is blocked)`
              : `${name} bar · blocked both ways`;
      tipEl.classList.toggle('is-blocked', !fwd && !back);
      const box = stageEl.getBoundingClientRect();
      tipEl.style.transform = `translate(${at.x - box.left + 14}px, ${at.y - box.top + 16}px)`;
      tipEl.hidden = false;
    }
  }

  function showTip(text: string, blocked: boolean, at: { x: number; y: number }) {
    tipEl.textContent = text;
    tipEl.classList.toggle('is-blocked', blocked);
    const box = stageEl.getBoundingClientRect();
    tipEl.style.transform = `translate(${at.x - box.left + 14}px, ${at.y - box.top + 16}px)`;
    tipEl.hidden = false;
  }

  function hoverCore(octant: number, at: { x: number; y: number }) {
    hovered = null;
    if (performance.now() < flashUntil) return;
    if (animator.busy) {
      highlightAll(() => 'none');
      tipEl.hidden = true;
      return;
    }
    const st = animator.visualState;
    const n = coreTurnAt(st, octant, false);
    labels.setActive(null);
    if (n) {
      highlightMove(st, st.check(n.move));
      showTip(`Core half ${n.label} · 90° through the centre (Shift: back)`, false, at);
    } else {
      highlightAll(() => 'none');
      showTip('Core locked · a bar lies across every axis', true, at);
    }
  }

  // ---------------------------------------------------------------- status

  let statusTimer = 0;
  function scheduleStatus() {
    refresh(lastStatus);
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      lastStatus = computeStatus(logical);
      refresh(lastStatus);
    }, 30);
  }

  function computeStatus(st: DiscreteState): DiscreteStatus {
    const coreFree = EDGE_NAMES.filter((_, e) => st.canMove(coreMove(e, 1).move)).map((n) => '*' + n);
    const barFree = EDGE_NAMES.flatMap((_, e) =>
      [1, -1, 2, -2, 4].map((k) => edgeMove(e, k)).filter((n) => st.canMove(n.move)).map((n) => n.label),
    );
    return { solved: st.isSolved(), pyramid: st.isPyramid(), displaced: st.displaced(), coreFree, barFree };
  }

  function refresh(status: DiscreteStatus) {
    panel.update({
      moves: history.listed,
      redoable: history.redoableListed,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
      scramble: scrambleMoves,
      status,
    });
  }

  scheduleStatus();

  // Handy for debugging in the browser console.
  Object.assign(window as unknown as Record<string, unknown>, {
    discrete: {
      stage,
      THREE,
      get state() {
        return animator.visualState;
      },
      get logical() {
        return logical;
      },
      get busy() {
        return animator.busy;
      },
      /** The plane finder: discrete.selectDots(i, j, k) toggles dots by number (see discrete.dots.all). */
      dots,
      selectDots(...ids: number[]) {
        for (const i of ids) dots.toggle(i);
        refreshPlane();
        return planeReportText;
      },
      /**
       * Show a separation plane: the plane n . p = 1 for the corner direction n (a cube corner, e.g. [1,1,-1]),
       * drawn as a translucent disc, with the half edges whose blade lies beyond it highlighted. null clears it.
       */
      showPlane(corner: [number, number, number] | null, offset = 1) {
        const old = stage.root.getObjectByName('separation-plane');
        if (old) stage.root.remove(old);
        if (!corner) {
          highlightAll(() => 'none');
          return 'cleared';
        }
        const n = new THREE.Vector3(...corner).normalize();
        const g = new THREE.Group();
        g.name = 'separation-plane';
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(2.1, 96),
          new THREE.MeshBasicMaterial({ color: '#ff2fb0', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
        );
        const ring = new THREE.Mesh(new THREE.RingGeometry(2.08, 2.12, 96), new THREE.MeshBasicMaterial({ color: '#ff2fb0', side: THREE.DoubleSide }));
        g.add(disc, ring);
        g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        // the plane c . p = offset (offset 1: through the three edge midpoints / a face; 0: through the centre)
        g.position.copy(n.clone().multiplyScalar(offset / Math.sqrt(3)));
        stage.root.add(g);
        // blades: from the bar's midpoint (the cube face centre) to its tip; classify by which side they lie
        const c = new THREE.Vector3(...corner);
        const side = animator.visualState.halves.map((sl) => {
          const mid = new THREE.Vector3(...CUBE_NORMAL[sl.face]).dot(c);
          const tip = new THREE.Vector3(...CUBE_NORMAL[sl.face]).add(new THREE.Vector3(...dirVec(sl.face, sl.dir))).dot(c);
          return Math.min(mid, tip) >= offset - 1e-9 ? 'beyond' : Math.max(mid, tip) <= offset + 1e-9 ? 'below' : 'cut';
        });
        highlightAll((id) => (side[id] === 'beyond' ? 'moving' : side[id] === 'cut' ? 'blocker' : 'none'));
        return side.map((s2, id) => `${id}:${s2}`).join(' ');
      },
      /** Play an algorithm, e.g. discrete.play("UR+ UL- FR+ FL- *UF"). */
      play(text: string) {
        const p = parseAlgorithm(text);
        if (!p.ok) return p.error;
        for (const n of p.moves) playMove(n);
        return 'ok';
      },
    },
  });
  void LOOK;
}
