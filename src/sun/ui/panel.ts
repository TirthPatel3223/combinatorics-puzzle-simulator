import { DISCLAIMER_HTML } from '../../ui/credits';
import {
  EDGE_MM,
  FACE_ORDER,
  type FaceId,
  SUN_VARIANTS,
  type SunVariantDef,
} from '../config';
import { formatMove } from '../notation';
import type { SunMove } from '../state';

export type SunStepMode = 1 | 2 | 4;
export type SunView = 'corner' | 'face' | 'edge';

export interface SunReport {
  readonly solved: boolean;
  readonly isCube: boolean;
  readonly blockedFaces: ReadonlySet<FaceId>;
  readonly moves: readonly SunMove[];
  readonly redoable: readonly SunMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface SunPanelHandlers {
  onMode(mode: SunStepMode): void;
  onFaceButton(face: FaceId, alternate: boolean): void;
  onHoverFace(face: FaceId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: SunView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface SunPanel {
  update(report: SunReport): void;
  setMode(mode: SunStepMode): void;
  setView(view: SunView): void;
  flashNote(msg: string): void;
}

const MODE_OPTIONS: readonly { mode: SunStepMode; label: string; title: string }[] = [
  { mode: 1, label: '45° (±)', title: '45° jumbling step (M cycles)' },
  { mode: 2, label: '90°', title: '90° quarter turn (M cycles)' },
  { mode: 4, label: '180°', title: '180° half turn (M cycles)' },
];

const FACE_TITLE: Record<FaceId, string> = {
  U: 'Up (top)',
  D: 'Down (bottom)',
  F: 'Front',
  B: 'Back',
  R: 'Right',
  L: 'Left',
};

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

function faceButtonLabel(face: FaceId, mode: SunStepMode): string {
  if (mode === 1) return `${face}+`;
  if (mode === 4) return `${face}2`;
  return face;
}

function template(def: SunVariantDef): string {
  const modeBtns = MODE_OPTIONS.map(
    ({ mode, label, title }) =>
      `<button type="button"${mode === 1 ? ' class="is-on"' : ''} data-mode="${mode}" title="${title}">${label}</button>`,
  ).join('');

  const faceBtns = FACE_ORDER.map(
    (f) =>
      `<button type="button" class="mv mv--face" data-face="${f}" title="${FACE_TITLE[f]} face (Shift-click or right-click for counter-clockwise)">${faceButtonLabel(f, 1)}</button>`,
  ).join('');

  const algPlaceholder = def.bandaged
    ? 'F+ B+ U2 D2 F- B- U2 D2'
    : "U+ L' U- F2 L' U L F2 U+ L U-";

  const algHint = def.bandaged
    ? `<code>U+</code> / <code>U-</code> = 45° CW / CCW, <code>U</code> / <code>U'</code> = 90°,
      <code>U2</code> = 180°. From solved, <code>F+</code> unlocks <code>U/D</code> and <code>F-</code> unlocks <code>R/L</code>.
      Try <code>F+ B+ U2 D2 F- B- U2 D2</code> or <code>F+ U2 F-</code>.`
    : `<code>U+</code> / <code>U-</code> = 45° CW / CCW, <code>U</code> / <code>U'</code> = 90°,
      <code>U2</code> = 180°. Try <code>U+ L' U- F2 L' U L F2 U+ L U-</code> (center triangles),
      <code>F+ R F- R</code> (5-kite commutator) or <code>F+ B- R2 L2 U2 D2 F- B+ R2 L2 U2 D2 F2 B2</code> (Sun).`;

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>mf8 · ${def.itemNo}</span></p>
    <h1 class="brand__title">${def.name}</h1>
    <p class="brand__meta">${def.year} · ${EDGE_MM} mm · ${def.pieces} pieces · ${def.shapesPerFace} shapes per face</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle">${modeBtns}</div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${faceBtns}</div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a face sticker to turn it;
      Shift-click or right-click turns counter-clockwise. Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd>
      <kbd>B</kbd> <kbd>R</kbd> <kbd>L</kbd> (add <kbd>Shift</kbd> for CCW), <kbd>M</kbd> cycles step.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">90°/180° · orbit split algs · 45° jumble</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${algPlaceholder}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">${algHint}</p>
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

  <footer class="about">${def.about}</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createSunPanel(
  host: HTMLElement,
  variant: keyof typeof SUN_VARIANTS,
  h: SunPanelHandlers,
): SunPanel {
  const def = SUN_VARIANTS[variant];
  host.innerHTML = template(def);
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

  let currentMode: SunStepMode = 1;
  let flashTimer = 0;
  let lastStatusText = '';

  const faceButtons = new Map<FaceId, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => {
    const face = b.dataset.face as FaceId;
    faceButtons.set(face, b);
    b.addEventListener('click', (e) => h.onFaceButton(face, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onFaceButton(face, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverFace(face));
    b.addEventListener('pointerleave', () => h.onHoverFace(null));
    b.addEventListener('focus', () => h.onHoverFace(face));
    b.addEventListener('blur', () => h.onHoverFace(null));
  });

  const setMode = (mode: SunStepMode) => {
    currentMode = mode;
    host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.classList.toggle('is-on', Number(b.dataset.mode) === mode),
    );
    for (const [f, btn] of faceButtons) {
      btn.textContent = faceButtonLabel(f, mode);
    }
    modeNote.textContent =
      mode === 4
        ? 'Click a face for a 180° half turn.'
        : mode === 2
          ? 'Click a face for 90° clockwise; Shift-click or right-click for counter-clockwise.'
          : 'Click a face for 45° clockwise (+); Shift-click or right-click for counter-clockwise (-).';
  };

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      const m = Number(b.dataset.mode) as SunStepMode;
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

  const setView = (view: SunView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as SunView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  setMode(currentMode);
  setView('corner');

  const formatStatus = (r: SunReport): string => {
    if (r.solved) return 'Solved ✓ · all 6 faces free';
    const shape = r.isCube ? 'Cube shape ✓' : 'Shape-shifted (45° star)';
    const blocked =
      r.blockedFaces.size === 0 ? 'all 6 faces free' : `${r.blockedFaces.size}/6 bandaged`;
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
    update(r: SunReport) {
      lastStatusText = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved || r.isCube);
      if (!statusEl.classList.contains('is-alert')) {
        statusEl.textContent = lastStatusText;
      }

      for (const [f, btn] of faceButtons) {
        const blocked = r.blockedFaces.has(f);
        btn.classList.toggle('is-blocked', blocked);
        btn.title = blocked
          ? `${FACE_TITLE[f]} face (bandaged)`
          : `${FACE_TITLE[f]} face (Shift-click or right-click for counter-clockwise)`;
      }

      count.textContent = String(r.moves.length);
      history.replaceChildren(
        ...r.moves.map((m) => chip(formatMove(m), false)),
        ...r.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (r.moves.length + r.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn a face, or type an algorithm above.';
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
