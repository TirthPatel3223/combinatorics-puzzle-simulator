import { markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import {
  EDGE_MM,
  FACE_ORDER,
  PUPPET_VARIANTS,
  type PuppetVariantId,
  SLICE_ORDER,
  type TurnAxisId,
} from '../config';
import { formatMove } from '../notation';
import { V1_BB_SWAP, V1_LB_SWAP, V2_EDGE_CW, V2_EDGE_FLIP } from '../scramble';
import { type LayerMode, type PuppetMove } from '../state';

export type PuppetStepMode = 1 | 2;
export type PuppetView = 'corner' | 'face' | 'edge';

const AXIS_TITLE: Record<TurnAxisId, string> = {
  U: 'Up (Blue)',
  D: 'Down (Green)',
  F: 'Front (White)',
  B: 'Back (Yellow)',
  R: 'Right (Red)',
  L: 'Left (Orange)',
  M: 'Middle X slice (same direction as L)',
  E: 'Equatorial Y slice (same direction as D)',
  S: 'Standing Z slice (same direction as F)',
};

const LAYER_NOTES: Record<LayerMode, string> = {
  auto: 'Auto turns 1 outer layer if free, or widens to 2 layers when bandaged by the core block.',
  outer: 'Outer (1) turns strictly the outer 1/4 layer (plus attached corner skirts).',
  wide: 'Wide (2) turns the outer layer together with the adjacent middle slice (Uw, Rw, …).',
  slice: 'Slice turns only the middle slice (M, E, S) around the offset 3×3 core.',
};

export interface PuppetReport {
  readonly solved: boolean;
  readonly isCube: boolean;
  readonly protruding: number;
  readonly blockedAxes: ReadonlySet<TurnAxisId>;
  /** Those that cannot turn anticlockwise. */
  readonly blockedBack: ReadonlySet<TurnAxisId>;
  readonly moves: readonly PuppetMove[];
  readonly redoable: readonly PuppetMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface PuppetPanelHandlers {
  onLayerMode(mode: LayerMode): void;
  onStepMode(step: PuppetStepMode): void;
  onAxisButton(axis: TurnAxisId, alternate: boolean): void;
  onHoverAxis(axis: TurnAxisId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: PuppetView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface PuppetPanel {
  update(report: PuppetReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setLayerMode(mode: LayerMode): void;
  setStepMode(step: PuppetStepMode): void;
  setView(view: PuppetView): void;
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

function buttonLabel(ax: TurnAxisId, layerMode: LayerMode, stepMode: PuppetStepMode): string {
  const isSlice = ax === 'M' || ax === 'E' || ax === 'S';
  const base = !isSlice && layerMode === 'wide' ? `${ax}w` : ax;
  return stepMode === 2 ? `${base}2` : base;
}

function template(variant: PuppetVariantId): string {
  const def = PUPPET_VARIANTS[variant];
  const siblingHref = variant === 'v1' ? '?puzzle=moyu-puppet-cube-2' : '?puzzle=moyu-puppet-cube-1';
  const siblingLabel = variant === 'v1' ? 'Switch to Puppet Cube II' : 'Switch to Puppet Cube I';

  const layerModes: Array<{ id: LayerMode; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: 'outer', label: '1-Layer' },
    { id: 'wide', label: 'Wide (2)' },
    { id: 'slice', label: 'Slice' },
  ];
  const layerBtns = layerModes
    .map(
      (m) =>
        `<button type="button"${m.id === 'auto' ? ' class="is-on"' : ''} data-lmode="${m.id}">${m.label}</button>`,
    )
    .join('');

  const stepBtns = ([1, 2] as const)
    .map(
      (s) =>
        `<button type="button"${s === 1 ? ' class="is-on"' : ''} data-smode="${s}">${s === 1 ? '90°' : '180°'}</button>`,
    )
    .join('');

  const faceBtns = FACE_ORDER.map(
    (f) => `<button type="button" class="mv mv--face" data-axis="${f}" title="${AXIS_TITLE[f]}">${f}</button>`,
  ).join('');

  const sliceBtns = SLICE_ORDER.map(
    (s) => `<button type="button" class="mv mv--face" data-axis="${s}" title="${AXIS_TITLE[s]}">${s}</button>`,
  ).join('');

  const sampleAlg = variant === 'v1' ? V1_BB_SWAP : V2_EDGE_CW;
  const algHint =
    variant === 'v1'
      ? `Supports <code>U R F B L D</code>, wide <code>Uw Rw</code>, <code>'</code>, <code>2</code>. Try Big Block Swap: <code>${V1_BB_SWAP}</code> or L-Block Swap: <code>${V1_LB_SWAP}</code>.`
      : `Supports <code>U R F B L D</code>, wide <code>Uw Rw</code>, slices <code>M E S</code>, <code>'</code>, <code>2</code>. Try 3-Edge Cycle: <code>${V2_EDGE_CW}</code> or Edge Flip: <code>${V2_EDGE_FLIP}</code>.`;

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>MoYu MeiLong · ${def.itemNo}</span></p>
    <h1 class="brand__title">${def.name}</h1>
    <p class="brand__meta">${def.year} · ${EDGE_MM} mm · ${def.movingPieces} pieces + core · ${def.exteriorStickers} outer (${def.totalStickers} total) stickers · <a class="credit-link" href="${siblingHref}">${siblingLabel}</a></p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('offset-core bandaged')}

  <section class="card" aria-labelledby="h-turn" data-cube-axes>
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turns</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">${stepBtns}</div>
    </div>
    <div class="seg" role="group" aria-label="Turn layer mode" style="margin-bottom: 0.45rem;">${layerBtns}</div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${faceBtns}</div>
    <div class="face-grid" style="grid-template-columns: repeat(3, 1fr); margin-top: 0.35rem;">${sliceBtns}</div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag or swipe to orbit, pinch to zoom. Click a face to turn (Shift/right-click = CCW).
      Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd>,
      <kbd>M</kbd> <kbd>E</kbd> <kbd>S</kbd>, <kbd>1</kbd>/<kbd>2</kbd> for 90°/180°, <kbd>W</kbd> for wide.</p>
    </details>
  </section>

  <section class="card" aria-labelledby="h-moves">
    <div class="card__head">
      <h2 id="h-moves" class="eyebrow eyebrow--flush">Moves</h2>
      <span class="count" data-ref="count">0</span>
    </div>
    <div class="history" data-ref="history" aria-live="polite"></div>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${sampleAlg}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">${algHint}</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show face labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">${def.about}</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPuppetPanel(
  host: HTMLElement,
  variant: PuppetVariantId,
  h: PuppetPanelHandlers,
): PuppetPanel {
  host.innerHTML = template(variant);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const modeNote = ref('modeNote');
  const scrambleBox = createScrambleBox(host);
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let currentLayerMode: LayerMode = 'auto';
  let currentStepMode: PuppetStepMode = 1;
  let flashTimer = 0;
  let lastStatusText = '';

  const axisButtons = new Map<TurnAxisId, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((b) => {
    const ax = b.dataset.axis as TurnAxisId;
    axisButtons.set(ax, b);
    b.addEventListener('click', (e) => h.onAxisButton(ax, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxisButton(ax, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverAxis(ax));
    b.addEventListener('pointerleave', () => h.onHoverAxis(null));
    b.addEventListener('focus', () => h.onHoverAxis(ax));
    b.addEventListener('blur', () => h.onHoverAxis(null));
  });

  const refreshButtonLabels = () => {
    for (const [ax, btn] of axisButtons) {
      btn.textContent = buttonLabel(ax, currentLayerMode, currentStepMode);
    }
    modeNote.textContent = LAYER_NOTES[currentLayerMode];
  };

  const setLayerMode = (mode: LayerMode) => {
    currentLayerMode = mode;
    host.querySelectorAll<HTMLButtonElement>('[data-lmode]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.lmode === mode),
    );
    refreshButtonLabels();
  };

  const setStepMode = (step: PuppetStepMode) => {
    currentStepMode = step;
    host.querySelectorAll<HTMLButtonElement>('[data-smode]').forEach((b) =>
      b.classList.toggle('is-on', Number(b.dataset.smode) === step),
    );
    refreshButtonLabels();
  };

  host.querySelectorAll<HTMLButtonElement>('[data-lmode]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = b.dataset.lmode as LayerMode;
      setLayerMode(m);
      h.onLayerMode(m);
    }),
  );

  host.querySelectorAll<HTMLButtonElement>('[data-smode]').forEach((b) =>
    b.addEventListener('click', () => {
      const s = Number(b.dataset.smode) as PuppetStepMode;
      setStepMode(s);
      h.onStepMode(s);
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

  const setView = (view: PuppetView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as PuppetView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  refreshButtonLabels();
  setView('corner');

  const formatStatus = (r: PuppetReport): string => {
    if (r.solved) return 'Solved ✓';
    const shape = r.isCube ? 'Cube shape ✓' : `Shapeshifted · ${r.protruding} protruding`;
    const faceBlocked = FACE_ORDER.filter((f) => r.blockedAxes.has(f)).length;
    return `${shape} · ${faceBlocked === 0 ? 'all 6 faces free' : `${faceBlocked}/6 faces bandaged`}`;
  };

  return {
    scrambleStep: scrambleBox.step,
    setLayerMode,
    setStepMode,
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
    update(r: PuppetReport) {
      lastStatusText = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved || r.isCube);
      if (!statusEl.classList.contains('is-alert')) statusEl.textContent = lastStatusText;

      for (const [ax, btn] of axisButtons) {
        const blocked = r.blockedAxes.has(ax);
        markBlocked(btn, blocked, r.blockedBack.has(ax));
        btn.title = blocked ? `${AXIS_TITLE[ax]} (bandaged)` : AXIS_TITLE[ax];
      }

      count.textContent = String(r.moves.length);
      history.replaceChildren(
        ...r.moves.map((m) => chip(formatMove(m), false)),
        ...r.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (r.moves.length + r.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Click a face or type an algorithm below.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.show(r.scramble);
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}
