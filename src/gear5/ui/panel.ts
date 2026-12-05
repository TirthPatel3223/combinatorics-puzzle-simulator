/**
 * Control panel for Oskar van Deventer's / CubeTwist Geared 5×5×5.
 */

import { DISCLAIMER_HTML, OSKAR } from '../../ui/credits';
import { FACES, type Face } from '../geometry';
import { type Move, formatMove } from '../notation';

export type Gear5View = 'corner' | 'face' | 'edge';

export interface Gear5PanelHandlers {
  onFaceButton(face: Face, ccw: boolean): void;
  onHoverFace(face: Face | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: Gear5View): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Gear5Status {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly solvedFaces: number;
}

export interface Gear5PanelView {
  readonly moves: readonly Move[];
  readonly redoable: readonly Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
  readonly status: Gear5Status;
}

export interface Gear5Panel {
  update(view: Gear5PanelView): void;
  setView(view: Gear5View): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const FACE_TITLE: Record<Face, string> = {
  U: 'Up 180° (inner u turns 90°)',
  D: 'Down 180° (inner d turns 90°)',
  F: 'Front 180° (inner f turns 90°)',
  B: 'Back 180° (inner b turns 90°)',
  L: 'Left 180° (inner l turns 90°)',
  R: 'Right 180° (inner r turns 90°)',
};

function template(): string {
  const row = (ccw: boolean) =>
    FACES.map(
      (f) =>
        `<button type="button" class="mv mv--face" data-face="${f}" data-ccw="${ccw ? 1 : 0}" title="${FACE_TITLE[f]} ${ccw ? 'CCW' : 'CW'}">${f}2${ccw ? '′' : ''}</button>`,
    ).join('');
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gear}<span>CubeTwist · design by ${OSKAR}</span></p>
    <h1 class="brand__title">Gear 5×5×5</h1>
    <p class="brand__meta">2010 · 75 mm · 98 base pieces · 24 wing carriers · 24 spinning + pinions · 4:40 ratio</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn (180° Outer · 90° Inner)</h2>
    <p class="mode-note">Every 180° outer face turn (<code>U2</code>) orbits its adjacent inner wing layer
      at exact half speed (90° CW), spinning both the 4-flute wing gears (<code>52</code>) and 4-petal
      <code>+</code> cross pinions (<code>51</code>) 2.5 revolutions (900° ≡ 180° wing flip) while keeping the
      5×5×5 cubic. <code>U2</code> and <code>U2′</code> are distinct inverses (order 4).</p>
    <div class="face-grid">${row(false)}${row(true)}</div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Click any face for 180° CW (Shift/right-click for 2′ CCW).
      Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>L</kbd> <kbd>R</kbd>.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">random 180° geared turns</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="g5-alg">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="g5-alg" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="(R2 U2)4" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>R2</code> = 180° outer + 90° inner + 180° wing flip. <code>R4</code> rotates only the inner <code>r</code> slice 180°.</p>
  </section>

  <section class="card" aria-labelledby="h-moves">
    <div class="card__head">
      <h2 id="h-moves" class="eyebrow eyebrow--flush">Moves</h2>
      <span class="count" data-ref="count">0</span>
    </div>
    <div class="history" data-ref="history" aria-live="polite"></div>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View &amp; feel</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Face labels (U D F B L R)</span>
    </label>
    <label class="range">
      <span>Turn speed</span>
      <input type="range" min="0.5" max="2.2" step="0.1" value="1" data-ref="speed" />
      <output data-ref="speedOut">1.0×</output>
    </label>
  </section>

  <footer class="about">Oskar van Deventer's Geared 5×5×5 (2010), mass-produced by CubeTwist (75 mm).
    Rebuilt directly from calibrated reference photos and patent CN202951232U: 4:40 differential bevel gearing,
    arced wing carriers holding outer <code>53</code> bullets, and spinning 4-petal <code>+</code> pinions on T-carriers.</footer>
  ${DISCLAIMER_HTML}`;
}

export function createGear5Panel(root: HTMLElement, handlers: Gear5PanelHandlers): Gear5Panel {
  root.innerHTML = template();
  const byRef = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = byRef<HTMLParagraphElement>('status');
  const scrambleBox = byRef<HTMLElement>('scrambleBox');
  const scrambleText = byRef<HTMLElement>('scrambleText');
  const algForm = byRef<HTMLFormElement>('algForm');
  const algInput = byRef<HTMLInputElement>('alg');
  const algError = byRef<HTMLParagraphElement>('algError');
  const countEl = byRef<HTMLSpanElement>('count');
  const historyEl = byRef<HTMLDivElement>('history');
  const labelsEl = byRef<HTMLInputElement>('labels');
  const speedEl = byRef<HTMLInputElement>('speed');
  const speedOut = byRef<HTMLOutputElement>('speedOut');
  const undoBtn = root.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = root.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const viewBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-view]')];

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-face]')) {
    const face = btn.dataset.face as Face;
    const ccw = btn.dataset.ccw === '1';
    btn.addEventListener('click', (e) => handlers.onFaceButton(face, ccw !== e.shiftKey));
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      handlers.onFaceButton(face, !ccw);
    });
    btn.addEventListener('pointerenter', () => handlers.onHoverFace(face));
    btn.addEventListener('pointerleave', () => handlers.onHoverFace(null));
    btn.addEventListener('focus', () => handlers.onHoverFace(face));
    btn.addEventListener('blur', () => handlers.onHoverFace(null));
  }

  root.querySelector('[data-action="scramble"]')!.addEventListener('click', () => handlers.onScramble());
  root.querySelector('[data-action="reset"]')!.addEventListener('click', () => handlers.onReset());
  undoBtn.addEventListener('click', () => handlers.onUndo());
  redoBtn.addEventListener('click', () => handlers.onRedo());

  algForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = handlers.onAlgorithm(algInput.value);
    algError.textContent = err ?? '';
    algError.hidden = err === null;
    algInput.classList.toggle('is-invalid', err !== null);
    if (err === null) algInput.value = '';
  });
  algInput.addEventListener('input', () => {
    algError.hidden = true;
    algInput.classList.remove('is-invalid');
  });

  for (const btn of viewBtns) {
    btn.addEventListener('click', () => handlers.onView(btn.dataset.view as Gear5View));
  }
  labelsEl.addEventListener('change', () => handlers.onLabels(labelsEl.checked));
  speedEl.addEventListener('input', () => {
    const f = Number(speedEl.value);
    speedOut.textContent = `${f.toFixed(1)}×`;
    handlers.onSpeed(f);
  });

  const setView = (view: Gear5View) => {
    for (const btn of viewBtns) btn.classList.toggle('is-on', btn.dataset.view === view);
  };
  setView('corner');

  const update = (view: Gear5PanelView) => {
    undoBtn.disabled = !view.canUndo;
    redoBtn.disabled = !view.canRedo;
    countEl.textContent = String(view.moves.length);
    scrambleBox.hidden = !view.scramble;
    scrambleText.textContent = view.scramble ?? '';

    if (view.status.loading) {
      statusEl.textContent = 'Building 98 base pieces, 24 wing carriers & 24 spinning pinions…';
      statusEl.classList.remove('is-good');
    } else if (view.status.solved) {
      statusEl.textContent = 'Solved ✓ · all 6 faces (246 stickers) matched';
      statusEl.classList.add('is-good');
    } else {
      statusEl.textContent = `Scrambled · ${view.status.solvedFaces}/6 faces solved`;
      statusEl.classList.remove('is-good');
    }

    historyEl.replaceChildren();
    if (view.moves.length === 0 && view.redoable.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'history__empty';
      empty.textContent = 'No moves yet. Turn a face, or type an algorithm above.';
      historyEl.append(empty);
    } else {
      for (const m of view.moves) historyEl.append(chip(formatMove(m), false));
      for (const m of view.redoable) historyEl.append(chip(formatMove(m), true));
      historyEl.scrollTop = historyEl.scrollHeight;
    }
  };

  return { update, setView };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text;
  return el;
}
