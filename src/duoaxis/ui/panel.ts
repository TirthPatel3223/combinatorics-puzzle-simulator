import { DISCLAIMER_HTML } from '../../ui/credits';
import { EDGE_MM } from '../config';
import { MECH_FACES, MECH_FACE_ORDER, type MechFace } from '../geometry';
import { formatMove } from '../notation';
import { mechFaceTitle } from '../render/labels';
import type { Depth, DuoMove } from '../state';

export type DuoView = 'corner' | 'face' | 'mech';

export interface DuoReport {
  readonly solved: boolean;
  readonly isCube: boolean;
  /** Whether the thin layers can turn right now. */
  readonly thinFree: boolean;
  /** Faces whose turn at the current layer setting is blocked or does not exist. */
  readonly blockedFaces: ReadonlySet<MechFace>;
  readonly moves: readonly DuoMove[];
  readonly redoable: readonly DuoMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
}

export interface DuoPanelHandlers {
  onLayer(depth: Depth): void;
  onHalf(half: boolean): void;
  onFaceButton(face: MechFace, counterClockwise: boolean): void;
  onHoverFace(face: MechFace | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: DuoView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface DuoPanel {
  update(report: DuoReport): void;
  setLayer(depth: Depth): void;
  setHalf(half: boolean): void;
  setView(view: DuoView): void;
  flashNote(msg: string): void;
}

const LAYERS: readonly { depth: Depth; label: string; title: string; note: string }[] = [
  { depth: 0, label: 'Face', title: 'A whole face layer, as on a 3×3 (M cycles)', note: 'Whole face layers always turn.' },
  { depth: 1, label: 'Outer', title: 'Only the thin outer layer of U or D (M cycles)', note: 'Thin outer layer: U and D only, and only while the split lines match.' },
  { depth: 2, label: 'Inner', title: 'Only the thin inner layer of U or D (M cycles)', note: 'Thin inner layer: U and D only, and only while the split lines match.' },
];

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const faceLabel = (face: MechFace, depth: Depth, half: boolean): string => `${depth || ''}${face}${half ? '2' : ''}`;

function template(): string {
  const layerBtns = LAYERS.map(
    (l) => `<button type="button"${l.depth === 0 ? ' class="is-on"' : ''} data-layer="${l.depth}" title="${l.title}">${l.label}</button>`,
  ).join('');
  const faceBtns = MECH_FACE_ORDER.map(
    (f) => `<button type="button" class="mv mv--face" data-face="${f}">${f}</button>`,
  ).join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>mf8 · AJ Lu</span></p>
    <h1 class="brand__title">MF8 Duo Axis Cube</h1>
    <p class="brand__meta">2017 · ${EDGE_MM} mm · Axis Cube frame over a 3×3×5 · every corner and edge in two halves</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Layer">${layerBtns}</div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid">${faceBtns}</div>
    <label class="switch">
      <input type="checkbox" data-ref="half" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Half turns (180°)</span>
    </label>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag to rotate, pinch or scroll to zoom. Click a sticker to turn the layer under it;
      Shift-click or right-click turns counter-clockwise. Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>R</kbd>
      <kbd>L</kbd> <kbd>F</kbd> <kbd>B</kbd> (add <kbd>Shift</kbd> for CCW), <kbd>M</kbd> changes layer,
      <kbd>H</kbd> toggles 180°.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">halves mixed · then 3×3 turns</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="1U R U R' U' 1U'" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>U D R L F B</code> turn a whole face layer. <code>1U</code> / <code>1D</code>
      turn only the thin outer layer, <code>2U</code> / <code>2D</code> only the thin inner one.
      Add <code>'</code> for counter-clockwise or <code>2</code> for 180°.</p>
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
      <button type="button" data-view="mech" title="Look at the mechanism upright, with the thin layers on top and bottom">Mechanism</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show face labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">Designed by AJ Lu and made by mf8. Underneath is a 3×3×5 mechanism, tilted like an Axis
    Cube and shaped into a cube. The labels U D R L F B name the mechanism's faces, which sit between the coloured
    faces. A quarter turn of a side face knocks the split lines out of line and locks the thin layers.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createDuoPanel(host: HTMLElement, h: DuoPanelHandlers): DuoPanel {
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
  const halfBox = ref<HTMLInputElement>('half');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let depth: Depth = 0;
  let half = false;
  let flashTimer = 0;
  let lastStatus = '';

  const faceButtons = new Map<MechFace, HTMLButtonElement>();
  host.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => {
    const face = b.dataset.face as MechFace;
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

  /** Thin layers only exist on U and D, so the other buttons are hidden from use in those modes. */
  const refreshButtons = () => {
    for (const [f, btn] of faceButtons) {
      const exists = depth === 0 || MECH_FACES[f].axis === 0;
      btn.disabled = !exists;
      btn.textContent = faceLabel(f, exists ? depth : 0, half);
    }
    modeNote.textContent = LAYERS.find((l) => l.depth === depth)!.note;
  };

  const setLayer = (next: Depth) => {
    depth = next;
    host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) =>
      b.classList.toggle('is-on', Number(b.dataset.layer) === next),
    );
    refreshButtons();
  };
  const setHalf = (next: boolean) => {
    half = next;
    halfBox.checked = next;
    refreshButtons();
  };

  host.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((b) =>
    b.addEventListener('click', () => {
      const next = Number(b.dataset.layer) as Depth;
      setLayer(next);
      h.onLayer(next);
    }),
  );
  halfBox.addEventListener('change', () => {
    setHalf(halfBox.checked);
    h.onHalf(halfBox.checked);
  });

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

  const setView = (view: DuoView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as DuoView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  refreshButtons();

  const formatStatus = (r: DuoReport): string => {
    if (r.solved) return 'Solved ✓ · thin layers free';
    const shape = r.isCube ? 'Cube shape' : 'Shape-shifted';
    return `${shape} · thin layers ${r.thinFree ? 'free' : 'locked'}`;
  };

  return {
    setLayer,
    setHalf,
    setView,
    flashNote(msg: string) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = msg;
      statusEl.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-alert');
        statusEl.textContent = lastStatus;
      }, 2400);
    },
    update(r: DuoReport) {
      lastStatus = formatStatus(r);
      statusEl.classList.toggle('is-good', r.solved);
      if (!statusEl.classList.contains('is-alert')) statusEl.textContent = lastStatus;

      for (const [f, btn] of faceButtons) {
        const blocked = r.blockedFaces.has(f);
        btn.classList.toggle('is-blocked', blocked);
        btn.title = `${mechFaceTitle(f)}${blocked ? ' (blocked)' : ' (Shift-click or right-click for counter-clockwise)'}`;
      }

      count.textContent = String(r.moves.length);
      history.replaceChildren(
        ...r.moves.map((m) => chip(formatMove(m), false)),
        ...r.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (r.moves.length + r.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn a layer, or type an algorithm above.';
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
