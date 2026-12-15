import { DISCLAIMER_HTML } from '../../ui/credits';
import {
  type AxisId,
  EDGE_MM,
  EDGE_ORDER,
  type EdgeId,
  FACE_ORDER,
  type FaceId,
  QUANTUM_VARIANTS,
  type QuantumVariant,
} from '../config';
import { formatMove } from '../notation';
import { type EdgeStop } from '../orient';
import { getPieceSet } from '../pieces';
import { type QuantumMove } from '../state';

export type QuantumStepMode = 'step' | 'quarter' | 'jumble' | 'half';
export type QuantumView = 'corner' | 'face' | 'edge';

export interface QuantumReport {
  readonly solved: boolean;
  readonly isCube: boolean;
  readonly unlockedFaceCount: number;
  readonly unlockedEdgeCount: number;
  readonly blockedAxes: ReadonlySet<AxisId>;
  readonly moves: readonly QuantumMove[];
  readonly redoable: readonly QuantumMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface QuantumPanelHandlers {
  onMode(mode: QuantumStepMode): void;
  onAxisButton(axis: AxisId, alternate: boolean): void;
  onHoverAxis(axis: AxisId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: QuantumView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface QuantumPanel {
  update(report: QuantumReport): void;
  setMode(mode: QuantumStepMode): void;
  setView(view: QuantumView): void;
  flashNote(msg: string): void;
}

const MODE_OPTIONS: readonly { mode: QuantumStepMode; label: string; title: string }[] = [
  { mode: 'step', label: '45°', title: 'Faces ±45° · Edges ±70.53° jumble (arccos 1/3)' },
  { mode: 'quarter', label: '90°', title: 'Faces ±90° · Edges ±90°' },
  { mode: 'jumble', label: '135°', title: 'Faces ±135° · Edges ±109.47° (arccos -1/3)' },
  { mode: 'half', label: '180°', title: 'Faces 180° · Edges 180°' },
];

const EDGE_ROWS: readonly { label: string; edges: readonly EdgeId[] }[] = [
  { label: 'Top', edges: ['UF', 'UR', 'UB', 'UL'] },
  { label: 'Mid', edges: ['FR', 'FL', 'BR', 'BL'] },
  { label: 'Bot', edges: ['DF', 'DR', 'DB', 'DL'] },
];

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg(
    '<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>',
  ),
  shuffle: svg(
    '<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>',
  ),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

export function faceStepsForMode(mode: QuantumStepMode, ccw: boolean): number {
  const s = ccw ? -1 : 1;
  switch (mode) {
    case 'step':
      return s * 1;
    case 'quarter':
      return s * 2;
    case 'jumble':
      return s * 3;
    case 'half':
      return 4;
  }
}

export function edgeStopForMode(mode: QuantumStepMode, ccw: boolean): EdgeStop {
  switch (mode) {
    case 'step':
      return ccw ? '1-' : '1+';
    case 'quarter':
      return ccw ? 'q-' : 'q+';
    case 'jumble':
      return ccw ? '2-' : '2+';
    case 'half':
      return '2';
  }
}

function faceBtnLabel(face: FaceId, mode: QuantumStepMode): string {
  switch (mode) {
    case 'step':
      return `${face}+`;
    case 'quarter':
      return face;
    case 'jumble':
      return `${face}3+`;
    case 'half':
      return `${face}2`;
  }
}

function edgeBtnLabel(edge: EdgeId, mode: QuantumStepMode): string {
  switch (mode) {
    case 'step':
      return `${edge}+`;
    case 'quarter':
      return `${edge}q`;
    case 'jumble':
      return `${edge}2+`;
    case 'half':
      return edge;
  }
}

/** Short description of each variant's cuts and bandaging, shown under the panel. */
const ABOUT: Record<QuantumVariant, string> = {
  v1: '6 face axes (45° stops) + 12 edge axes (90° and 180° turns, 70.53° and 109.47° jumbling), cut like the V2 but with one diagonal per face and no Central X. All edges are bandaged when solved, and more heavily than on V2: it takes about three face turns (for example <code>U F R</code>) to free one.',
  v2: '6 face axes (45° stops) + 12 edge axes (90° and 180° turns, 70.53° and 109.47° jumbling); the V4 without its Central-X cuts, so each face centre is one piece. All edges are bandaged when solved; a quarter turn of two opposite faces (<code>R L</code>, <code>U D</code> or <code>F B</code>) frees four of them.',
  v3: '6 face axes (45° stops) + 12 edge axes (90° and 180° turns, 70.53° and 109.47° jumbling): the V1 outer pattern (one diagonal per face) with the V4’s Central-X cuts. All edges are bandaged when solved; it takes about three face turns (for example <code>U F R</code>) to free one.',
  v4: '6 face axes (45° stops) + 12 edge axes (90° and 180° turns, 70.53° and 109.47° jumbling) with mf8 Quantum V4’s chiral D2 central-X cuts. All edges are bandaged when solved; a quarter turn of two opposite faces (<code>R L</code>, <code>U D</code> or <code>F B</code>) frees four of them.',
};

function template(variant: QuantumVariant): string {
  const info = QUANTUM_VARIANTS[variant];
  const set = getPieceSet(variant);
  const shapesPerFace = set.stickerCount / 6;
  const modeBtns = MODE_OPTIONS.map(
    ({ mode, label, title }) =>
      `<button type="button"${mode === 'quarter' ? ' class="is-on"' : ''} data-mode="${mode}" title="${title}">${label}</button>`,
  ).join('');

  const faceBtns = FACE_ORDER.map(
    (f) =>
      `<button type="button" class="mv mv--face" data-axis="${f}" title="${f} face (Shift-click or right-click for CCW)">${faceBtnLabel(f, 'quarter')}</button>`,
  ).join('');

  const edgeRows = EDGE_ROWS.map(
    ({ label, edges }) => `
      <div class="edge-row">
        <span class="edge-row__label">${label}</span>
        ${edges
          .map(
            (e) =>
              `<button type="button" class="mv mv--edge" data-axis="${e}" title="${e} edge (Shift-click or right-click for CCW)">${edgeBtnLabel(e, 'quarter')}</button>`,
          )
          .join('')}
      </div>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>mf8 · ${variant === 'v4' ? 'mf8-6-221' : 'Quantum Cube'}</span></p>
    <h1 class="brand__title">${info.title}</h1>
    <p class="brand__meta">${variant === 'v4' ? 'Huo Weifeng · ' : ''}${EDGE_MM} mm · ${set.surface.length} outer (${set.pieces.length} total) pieces · ${shapesPerFace} shapes/face</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">${modeBtns}</div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${faceBtns}</div>
    <div class="edge-grid" style="margin-top: 10px">${edgeRows}</div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag to orbit, scroll to zoom. Click a face or near an unlocked edge to turn it;
      Shift-click or right-click turns counter-clockwise. Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd>
      <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd> (+<kbd>Shift</kbd>), <kbd>M</kbd> cycles step.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">mixed as a cube, then shape-shifted</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="R L UR" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">Faces: <code>U+</code>/<code>U-</code> = ±45°, <code>U</code>/<code>U'</code> = ±90°, <code>U3+</code> = +135°, <code>U2</code> = 180°.
      Edges: <code>UF+</code>/<code>UF-</code> = ±70.53°, <code>UFq</code>/<code>UFq'</code> = ±90°, <code>UF2+</code>/<code>UF2-</code> = ±109.47°, <code>UF</code> = 180°.
      Try <code>U D UFq' R L2 B2 L2 R' UFq</code> (split center triangles) or <code>R L F+ B- UR F UR F3- B+ L' R'</code>.</p>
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
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show face labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">${ABOUT[variant]}</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createQuantumPanel(
  host: HTMLElement,
  h: QuantumPanelHandlers,
  variant: QuantumVariant = 'v4',
): QuantumPanel {
  host.innerHTML = template(variant);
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

  let currentMode: QuantumStepMode = 'quarter';
  let flashTimer = 0;
  let lastStatusText = '';

  const axisButtons = new Map<AxisId, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((b) => {
    const axis = b.dataset.axis as AxisId;
    axisButtons.set(axis, b);
    b.addEventListener('click', (e) => h.onAxisButton(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxisButton(axis, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverAxis(axis));
    b.addEventListener('pointerleave', () => h.onHoverAxis(null));
    b.addEventListener('focus', () => h.onHoverAxis(axis));
    b.addEventListener('blur', () => h.onHoverAxis(null));
  });

  const setMode = (mode: QuantumStepMode) => {
    currentMode = mode;
    host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.mode === mode),
    );
    for (const f of FACE_ORDER) {
      const btn = axisButtons.get(f);
      if (btn) btn.textContent = faceBtnLabel(f, mode);
    }
    for (const e of EDGE_ORDER) {
      const btn = axisButtons.get(e);
      if (btn) btn.textContent = edgeBtnLabel(e, mode);
    }
    switch (mode) {
      case 'step':
        modeNote.textContent =
          'Faces ±45° · Edges ±70.53° (arccos 1/3) jumble. Shift/right-click for CCW.';
        break;
      case 'quarter':
        modeNote.textContent =
          variant === 'v1' || variant === 'v3'
            ? 'Faces ±90° · Edges ±90°. Edges stay bandaged until a few face turns free one (for example U F R).'
            : 'Faces ±90° · Edges ±90°. Turn R and L to free UR, UL, DR, DL (likewise U D, F B).';
        break;
      case 'jumble':
        modeNote.textContent =
          'Faces ±135° · Edges ±109.47° (arccos -1/3) jumble. Shift/right-click for CCW.';
        break;
      case 'half':
        modeNote.textContent = '180° half turns on unlocked faces and edges.';
        break;
    }
  };

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = b.dataset.mode as QuantumStepMode;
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

  const setView = (view: QuantumView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as QuantumView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  setMode(currentMode);
  setView('corner');

  const formatStatus = (r: QuantumReport): string => {
    if (r.solved) return 'Solved ✓ · 6/6 faces free · all 12 edges bandaged';
    const shape = r.isCube ? 'Cube shape ✓' : 'Shape-shifted (Quantum jumble)';
    return `${shape} · ${r.unlockedFaceCount}/6 faces · ${r.unlockedEdgeCount}/12 edges free`;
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
    update(r: QuantumReport) {
      lastStatusText = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved || r.isCube);
      if (!statusEl.classList.contains('is-alert')) {
        statusEl.textContent = lastStatusText;
      }

      for (const [ax, btn] of axisButtons) {
        btn.classList.toggle('is-blocked', r.blockedAxes.has(ax));
      }

      undoBtn.disabled = !r.canUndo;
      redoBtn.disabled = !r.canRedo;
      scrambleBox.hidden = !r.scramble;
      scrambleText.textContent = r.scramble ?? '';
      count.textContent = String(r.moves.length);

      const chip = (m: QuantumMove, undone: boolean) => {
        const s = document.createElement('span');
        s.className = 'move' + (undone ? ' is-undone' : '');
        s.textContent = formatMove(m);
        return s;
      };
      if (r.moves.length === 0 && r.redoable.length === 0) {
        history.replaceChildren();
        const empty = document.createElement('span');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet';
        history.append(empty);
      } else {
        history.replaceChildren(
          ...r.moves.map((m) => chip(m, false)),
          ...r.redoable.map((m) => chip(m, true)),
        );
        history.scrollTop = history.scrollHeight;
      }
    },
  };
}
