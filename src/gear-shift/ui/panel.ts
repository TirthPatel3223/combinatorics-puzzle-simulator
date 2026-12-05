/**
 * Control panel for Meffert's Gear Shift: face turns (pull-spin-push), coupled all-8 turn `G`,
 * interactive Hold Split Open selector (Closed / X / Y / Z), animated scramble, algorithm runner,
 * move history, and camera/feel controls matching the site stylesheet.
 */

import { BRAM, DISCLAIMER_HTML, MEFFERTS, OSKAR } from '../../ui/credits';
import { FACES, type Face, type SplitAxis } from '../geometry';
import { type Move, type MoveTarget, formatMove } from '../notation';

export type GearShiftView = 'corner' | 'face' | 'edge';

export interface GearShiftPanelHandlers {
  onMoveButton(target: MoveTarget, ccw: boolean): void;
  onHoverTarget(target: MoveTarget | null): void;
  onSplitAxis(axis: SplitAxis | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: GearShiftView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface GearShiftStatus {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly aligned: number;
  readonly splitAxis: SplitAxis | null;
}

export interface GearShiftPanelView {
  readonly moves: readonly Move[];
  readonly redoable: readonly Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: string | null;
  readonly status: GearShiftStatus;
}

export interface GearShiftPanel {
  update(view: GearShiftPanelView): void;
  setView(view: GearShiftView): void;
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
  U: 'Up (split Y)',
  D: 'Down (split Y)',
  F: 'Front (split Z)',
  B: 'Back (split Z)',
  L: 'Left (split X)',
  R: 'Right (split X)',
};

function template(): string {
  const row = (ccw: boolean) =>
    FACES.map(
      (f) =>
        `<button type="button" class="mv mv--face" data-target="${f}" data-ccw="${ccw ? 1 : 0}" title="${FACE_TITLE[f]} — 1 tooth step ${ccw ? '(reverse)' : ''}">${f}${ccw ? '′' : ''}</button>`,
    ).join('');
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gear}<span>${MEFFERTS} · ${OSKAR} (${BRAM})</span></p>
    <h1 class="brand__title">Gear Shift</h1>
    <p class="brand__meta">2011 · 57.2 mm · 4 large 8-tooth + 4 small 5-tooth corner gears · 1,280,000 states</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Pull &amp; Spin</h2>
    <p class="mode-note">Every face turn pulls the cube apart along its axis to disengage the opposite 4 gears,
      spins that face’s 2 large (+45°) and 2 small (−72°) corners in mesh, then pushes back together.
      All moves commute — use <code>U5</code> for large gears only or <code>U8</code> for small gears only.</p>
    <div class="face-grid">${row(false)}${row(true)}</div>
    <div class="seg seg--sm" style="margin-top:10px" role="group" aria-label="Coupled closed spin">
      <button type="button" data-target="G" data-ccw="0" title="Spin all 8 gears together while closed (G)">G (all 8 +1)</button>
      <button type="button" data-target="G" data-ccw="1" title="Spin all 8 gears together reverse (G')">G′ (all 8 −1)</button>
    </div>
    <div class="field-label" style="margin-top:12px">Hold Split Open</div>
    <div class="seg seg--sm" role="group" aria-label="Split axis">
      <button type="button" class="is-on" data-split="none">Closed</button>
      <button type="button" data-split="x">X</button>
      <button type="button" data-split="y">Y</button>
      <button type="button" data-split="z">Z</button>
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click any face to split &amp; spin
      (Shift-click or right-click for ′). Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd> <kbd>L</kbd> <kbd>R</kbd> <kbd>G</kbd>.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">random pull-spin moves</span></div>
    <code class="scramble__text" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="gs-alg">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="gs-alg" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="U5 R5' F8" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>U</code> = 1 tooth step (order 40). <code>U5</code> turns only U’s large gears;
      <code>U8</code> turns only U’s small gears; <code>G</code> spins all 8 together while closed.</p>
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

  <footer class="about">Oskar van Deventer's "Gear Shift" (2011, based on an idea by Bram Cohen), mass-produced by
    Meffert's. Geometry, full-depth toothed stickers, ribbed 3-axis sliding core, and fluorescent 6-colour scheme are
    rebuilt directly from photos of Meffert's 2011 Gear Shift: 4 large 8-tooth and 4 small 5-tooth spherical bevel
    corner gears with exact F/B mirror symmetry.</footer>
  ${DISCLAIMER_HTML}`;
}

export function createGearShiftPanel(root: HTMLElement, handlers: GearShiftPanelHandlers): GearShiftPanel {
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
  const splitBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-split]')];

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-target]')) {
    const target = btn.dataset.target as MoveTarget;
    const ccw = btn.dataset.ccw === '1';
    btn.addEventListener('click', (e) => handlers.onMoveButton(target, ccw !== e.shiftKey));
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      handlers.onMoveButton(target, !ccw);
    });
    btn.addEventListener('pointerenter', () => handlers.onHoverTarget(target));
    btn.addEventListener('pointerleave', () => handlers.onHoverTarget(null));
    btn.addEventListener('focus', () => handlers.onHoverTarget(target));
    btn.addEventListener('blur', () => handlers.onHoverTarget(null));
  }

  for (const btn of splitBtns) {
    btn.addEventListener('click', () => {
      const v = btn.dataset.split!;
      handlers.onSplitAxis(v === 'none' ? null : (v as SplitAxis));
    });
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
    btn.addEventListener('click', () => handlers.onView(btn.dataset.view as GearShiftView));
  }

  labelsEl.addEventListener('change', () => handlers.onLabels(labelsEl.checked));
  speedEl.addEventListener('input', () => {
    const f = Number(speedEl.value);
    speedOut.textContent = `${f.toFixed(1)}×`;
    handlers.onSpeed(f);
  });

  const setView = (view: GearShiftView) => {
    for (const btn of viewBtns) btn.classList.toggle('is-on', btn.dataset.view === view);
  };
  setView('corner');

  const update = (view: GearShiftPanelView) => {
    undoBtn.disabled = !view.canUndo;
    redoBtn.disabled = !view.canRedo;
    countEl.textContent = String(view.moves.length);
    scrambleBox.hidden = !view.scramble;
    scrambleText.textContent = view.scramble ?? '';

    const activeSplit = view.status.splitAxis ?? 'none';
    for (const btn of splitBtns) btn.classList.toggle('is-on', btn.dataset.split === activeSplit);

    if (view.status.loading) {
      statusEl.textContent = 'Building 8-tooth & 5-tooth bevel gears…';
      statusEl.classList.remove('is-good');
    } else if (view.status.solved) {
      statusEl.textContent = view.status.splitAxis
        ? `Solved ✓ · held split along ${view.status.splitAxis.toUpperCase()}`
        : 'Solved ✓ · all 8 corners flush';
      statusEl.classList.add('is-good');
    } else {
      const splitNote = view.status.splitAxis ? ` · split ${view.status.splitAxis.toUpperCase()}` : '';
      statusEl.textContent = `${view.status.aligned}/8 corners flush${splitNote}`;
      statusEl.classList.remove('is-good');
    }

    historyEl.replaceChildren();
    if (view.moves.length === 0 && view.redoable.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'history__empty';
      empty.textContent = 'No moves yet. Pull & spin a face, or type an algorithm above.';
      historyEl.append(empty);
    } else {
      for (const m of view.moves) {
        historyEl.append(chip(formatMove(m), false));
      }
      for (const m of view.redoable) {
        historyEl.append(chip(formatMove(m), true));
      }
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
