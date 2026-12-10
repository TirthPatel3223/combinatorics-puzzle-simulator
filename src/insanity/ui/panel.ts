import { CALVINS, DAVID_PITCHER, DISCLAIMER_HTML } from '../../ui/credits';
import { type AxisFaceId, PUZZLE_INFO } from '../config';
import { type AppliedTurn, formatTurn } from '../notation';
import { QUUADOR_EDGE_SWAP } from '../scramble';

export type InsanityStopMode = 1 | 2 | 3 | 4;
export type InsanityView = 'corner' | 'face' | 'edge';

/** Axis buttons arranged symmetrically around the face order for clean control layout. */
const BUTTON_AXES: readonly AxisFaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

const AXIS_TITLE: Record<AxisFaceId, string> = {
  U: 'Up axis (Orange)',
  D: 'Down axis (Red)',
  F: 'Front axis (White)',
  B: 'Back axis (Yellow)',
  R: 'Right axis (Blue)',
  L: 'Left axis (Green)',
};

const STOP_NOTES: Record<InsanityStopMode, string> = {
  1: 'Click an axis for Stop 1 (82.8° CW · unlocks 1 adjacent axis); Shift/right-click turns CCW.',
  2: 'Click an axis for Stop 2 (138.6° CW · unlocks 2 adjacent axes); Shift/right-click turns CCW.',
  3: 'Click an axis for Stop 3 (221.4° CW · unlocks 2 adjacent axes); Shift/right-click turns CCW.',
  4: 'Click an axis for Stop 4 (277.2° CW · unlocks 1 adjacent axis); Shift/right-click turns CCW.',
};

export interface InsanityReport {
  readonly solved: boolean;
  readonly isCubic: boolean;
  readonly protruding: number;
  readonly blockedAxes: ReadonlySet<AxisFaceId>;
  /** Clockwise / anticlockwise stop counts of an axis; evaluated on demand (it is the slow part of a refresh). */
  readonly stopCounts: (axis: AxisFaceId) => readonly number[];
  readonly moves: readonly AppliedTurn[];
  readonly redoable: readonly AppliedTurn[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface InsanityPanelHandlers {
  onMode(mode: InsanityStopMode): void;
  onAxisButton(axis: AxisFaceId, alternate: boolean): void;
  onHoverAxis(axis: AxisFaceId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: InsanityView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface InsanityPanel {
  update(report: InsanityReport): void;
  setMode(mode: InsanityStopMode): void;
  setView(view: InsanityView): void;
  flashNote(msg: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

function buttonLabel(ax: AxisFaceId, mode: InsanityStopMode): string {
  return mode === 1 ? ax : `${ax}${mode}`;
}

function template(): string {
  const modeBtns = ([1, 2, 3, 4] as const)
    .map(
      (m) =>
        `<button type="button"${m === 1 ? ' class="is-on"' : ''} data-mode="${m}" title="Stop ${m} (key ${m})">${m}</button>`,
    )
    .join('');

  const faceBtns = BUTTON_AXES.map(
    (ax) =>
      `<button type="button" class="mv mv--face" data-axis="${ax}" title="${AXIS_TITLE[ax]}">${ax}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${CALVINS} · design by ${DAVID_PITCHER}</span></p>
    <h1 class="brand__title">${PUZZLE_INFO.name}</h1>
    <p class="brand__meta">${PUZZLE_INFO.year} · ${PUZZLE_INFO.edgeMm} mm · ${PUZZLE_INFO.movingPieces} pieces + core · ${PUZZLE_INFO.stickersPerFace} stickers per face</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn Stop</h2>
      <div class="seg seg--sm" role="group" aria-label="Stop index">${modeBtns}</div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${faceBtns}</div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a piece to turn its nearest axis;
      Shift-click or right-click turns counter-clockwise. Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd>
      <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd>, <kbd>1</kbd>–<kbd>4</kbd> select stop, <kbd>M</kbd> cycles.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">algorithms + jumbling</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${QUUADOR_EDGE_SWAP}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">
      Supports stop notation (<code>U</code>, <code>U2</code>, <code>U3'</code>) and Quuador target notation
      (<code>U'R</code> = turn U' until R aligns, <code>Uc</code> = return cap to cube). Try the 11-move
      edge-swap parity fix: <code>${QUUADOR_EDGE_SWAP}</code>.
    </p>
  </section>

  <section class="card" aria-labelledby="h-moves">
    <div class="card__head">
      <h2 id="h-moves" class="eyebrow eyebrow--flush">Moves</h2>
      <span class="count" data-ref="count">0</span>
    </div>
    <div class="history" data-ref="history" aria-live="polite"></div>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Pinch</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show axis labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">
    6 skewed D₃-symmetric axes tilted ≈24.2° from the cube faces divide the puzzle into 17 moving pieces
    and a 5-vertex trigonal-bipyramid core whose equatorial tips meet at three alternating cube edges.
    Each axis has 4 asymmetrical stop angles (82.8°, 138.6°, 221.4°, 277.2°) obeying David Pitcher's
    1–2–2–1 adjacent-turn rule and shapeshifting rapidly into non-cubic bandaged configurations.
  </footer>
  ${DISCLAIMER_HTML}
`;
}

export function createInsanityPanel(host: HTMLElement, h: InsanityPanelHandlers): InsanityPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let currentMode: InsanityStopMode = 1;
  let flashTimer = 0;
  let lastStatusText = '';
  let lastReport: InsanityReport | null = null;

  const axisButtons = new Map<AxisFaceId, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((b) => {
    const ax = b.dataset.axis as AxisFaceId;
    axisButtons.set(ax, b);
    b.addEventListener('click', (e) => h.onAxisButton(ax, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxisButton(ax, true);
    });
    // The stop counts in the tooltip are worked out when the button is approached, not on every move.
    const showStops = () => {
      if (!lastReport || lastReport.blockedAxes.has(ax)) return;
      const [cw, ccw] = lastReport.stopCounts(ax);
      b.title = `${AXIS_TITLE[ax]} (${cw} CW / ${ccw} CCW stops)`;
    };
    b.addEventListener('pointerenter', () => {
      showStops();
      h.onHoverAxis(ax);
    });
    b.addEventListener('pointerleave', () => h.onHoverAxis(null));
    b.addEventListener('focus', () => {
      showStops();
      h.onHoverAxis(ax);
    });
    b.addEventListener('blur', () => h.onHoverAxis(null));
  });

  const setMode = (mode: InsanityStopMode) => {
    currentMode = mode;
    host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.classList.toggle('is-on', Number(b.dataset.mode) === mode),
    );
    for (const [ax, btn] of axisButtons) btn.textContent = buttonLabel(ax, mode);
    modeNote.textContent = STOP_NOTES[mode];
  };

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = Number(b.dataset.mode) as InsanityStopMode;
      setMode(m);
      h.onMode(m);
    }),
  );

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
  };
  host.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) =>
    b.addEventListener('click', () => actions[b.dataset.action!]()),
  );

  algForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = h.onAlgorithm(alg.value);
    algError.hidden = !err;
    algError.textContent = err ?? '';
    alg.classList.toggle('is-invalid', !!err);
    if (!err) alg.value = '';
  });
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: InsanityView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as InsanityView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  setMode(currentMode);
  setView('corner');

  const formatStatus = (r: InsanityReport): string => {
    if (r.solved) return 'Solved ✓ · all 6 axes free';
    const shape = r.isCubic ? 'Cubic shape ✓' : `Jumbled · ${r.protruding} protruding`;
    const blocked =
      r.blockedAxes.size === 0 ? 'all 6 axes free' : `${r.blockedAxes.size}/6 bandaged`;
    return `${shape} · ${blocked}`;
  };

  return {
    setMode,
    setView,
    flashNote(msg: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = msg;
      statusEl.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-alert');
        statusEl.textContent = lastStatusText;
      }, 2200);
    },
    update(r: InsanityReport) {
      lastReport = r;
      lastStatusText = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved || r.isCubic);
      if (!statusEl.classList.contains('is-alert')) statusEl.textContent = lastStatusText;

      for (const [ax, btn] of axisButtons) {
        const blocked = r.blockedAxes.has(ax);
        btn.classList.toggle('is-blocked', blocked);
        btn.title = blocked ? `${AXIS_TITLE[ax]} (bandaged)` : AXIS_TITLE[ax];
      }

      count.textContent = String(r.moves.length);
      history.replaceChildren(
        ...r.moves.map((m) => chip(formatTurn(m), false)),
        ...r.redoable.map((m) => chip(formatTurn(m), true)),
      );
      if (r.moves.length + r.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn an axis, or type an algorithm above.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      if (r.scramble) scrambleText.textContent = r.scramble;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}
