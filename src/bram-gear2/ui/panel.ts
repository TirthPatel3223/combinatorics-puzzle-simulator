/**
 * Control panel for Calvin's Puzzle Bram & Oskar Gear 2×2 (Original 20:7)
 * and Bram & Oskar Gear 2×2 Plus (20:6 + exposed sliders).
 */

import { BRAM, CALVINS, DISCLAIMER_HTML, OSKAR } from '../../ui/credits';
import type { BramGearSpec } from '../config';
import type { Face } from '../geometry';
import { type Move, formatMove } from '../notation';

export type BramView = 'corner' | 'face' | 'edge';

export interface BramPanelHandlers {
  onMoveButton(face: Face, ccw: boolean): void;
  onHoverFace(face: Face | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: BramView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface BramStatus {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly alignedGears: number;
}

export interface BramPanelView {
  readonly moves: readonly Move[];
  readonly redoable: readonly Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
  readonly status: BramStatus;
}

export interface BramPanel {
  update(view: BramPanelView): void;
  setView(view: BramView): void;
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

function template(spec: BramGearSpec): string {
  const isPlus = spec.hasExposedSliders;
  const desc = isPlus
    ? 'U and D turn 90°, orbiting the 8 equatorial 6-tooth gears and 8 exposed curved slider bars 45° while spinning each gear +2.5 teeth (+150° CCW, order 24). Side faces (R2 L2 F2 B2) flip 180°.'
    : 'U and D turn 90°, orbiting the 8 equatorial 7-tooth bevel gears 45° (1/8 turn) while spinning every gear +2.5 teeth (+128.6° CCW, order 56) so their flat faces tilt out of the cube. Side faces (R2 L2 F2 B2) flip 180°.';
  const about = isPlus
    ? 'Bram Cohen &amp; Oskar van Deventer\'s "Bram\'s Cube Plus" (2015), mass-produced by Calvin\'s Puzzle. Rebuilt directly from studio photos: 20-tooth corner bevel racks driving 8 flush-cut 6-tooth gears in alternating 54°/36° pairs plus 8 exposed curved vertical slider carriers.'
    : 'Bram Cohen &amp; Oskar van Deventer\'s "Bram\'s Cube" (2009), mass-produced by Calvin\'s Puzzle. Rebuilt directly from studio photos: 8 geared 2×2 corners forming a 20-tooth equatorial bevel ring driving 8 flush-cut 7-tooth gears whose asymmetric cog faces tilt proudly out of the cube as they spin.';

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gear}<span>${CALVINS} · ${BRAM} &amp; ${OSKAR}</span></p>
    <h1 class="brand__title">${spec.title}</h1>
    <p class="brand__meta">${spec.year} · ${spec.sizeMm} mm · 8 corners · 8 ${spec.gearTeeth}-tooth gears${isPlus ? ' · 8 exposed sliders' : ''}</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <p class="mode-note">${desc}</p>
    <div class="face-grid face-grid--4">
      <button type="button" class="mv mv--face" data-face="U" data-ccw="0" title="Up 90° CW (equator orbits 45°)">U</button>
      <button type="button" class="mv mv--face" data-face="U" data-ccw="1" title="Up 90° CCW">U′</button>
      <button type="button" class="mv mv--face" data-face="D" data-ccw="0" title="Down 90° CW (equator orbits 45°)">D</button>
      <button type="button" class="mv mv--face" data-face="D" data-ccw="1" title="Down 90° CCW">D′</button>
      <button type="button" class="mv mv--face" data-face="F" data-ccw="0" title="Front 180° flip">F2</button>
      <button type="button" class="mv mv--face" data-face="B" data-ccw="0" title="Back 180° flip">B2</button>
      <button type="button" class="mv mv--face" data-face="L" data-ccw="0" title="Left 180° flip">L2</button>
      <button type="button" class="mv mv--face" data-face="R" data-ccw="0" title="Right 180° flip">R2</button>
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click U/D for 90° geared turn (Shift-click or right-click for ′); click F/B/L/R for 180° flip.
      Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>L</kbd> <kbd>R</kbd>.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">random 2×2 + gear turns</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="bram-alg">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="bram-alg" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="(R2 U2)3" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">Try <code>(R2 U2)3</code> (swaps adjacent-face gears) or
      <code>R2 U R2 U R2 U2 R2 U2 R2 U R2 U' R2</code> (pure gear cycle preserving all 8 corners).</p>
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
      <span>Show face labels</span>
    </label>
    <label class="range">
      <span>Speed</span>
      <input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" />
      <output data-ref="speedOut">1.0×</output>
    </label>
  </section>

  <footer class="about">${about}</footer>
  ${DISCLAIMER_HTML}`;
}

export function createBramPanel(
  root: HTMLElement,
  spec: BramGearSpec,
  handlers: BramPanelHandlers,
): BramPanel {
  root.innerHTML = template(spec);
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
    btn.addEventListener('click', (e) => handlers.onMoveButton(face, ccw !== e.shiftKey));
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      handlers.onMoveButton(face, !ccw);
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
    btn.addEventListener('click', () => handlers.onView(btn.dataset.view as BramView));
  }
  labelsEl.addEventListener('change', () => handlers.onLabels(labelsEl.checked));
  speedEl.addEventListener('input', () => {
    const f = Number(speedEl.value);
    speedOut.textContent = `${f.toFixed(1)}×`;
    handlers.onSpeed(f);
  });

  const setView = (view: BramView) => {
    for (const btn of viewBtns) btn.classList.toggle('is-on', btn.dataset.view === view);
  };
  setView('corner');

  const update = (view: BramPanelView) => {
    undoBtn.disabled = !view.canUndo;
    redoBtn.disabled = !view.canRedo;
    countEl.textContent = String(view.moves.length);
    scrambleBox.hidden = !view.scramble;
    scrambleText.textContent = view.scramble ?? '';

    if (view.status.loading) {
      statusEl.textContent = `Building ${spec.gearTeeth}-tooth bevel gears…`;
      statusEl.classList.remove('is-good');
    } else if (view.status.solved) {
      statusEl.textContent = 'Solved ✓ · corners & gears flush';
      statusEl.classList.add('is-good');
    } else {
      const unit = spec.hasExposedSliders ? 'gears + sliders' : 'gears';
      statusEl.textContent = `Scrambled · ${view.status.alignedGears}/8 ${unit} flush`;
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
  el.textContent = text.replace("'", '′');
  return el;
}
