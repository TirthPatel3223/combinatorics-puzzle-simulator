import { DISCLAIMER_HTML, LANLAN, OSKAR } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { FACES, type Face } from '../../gear3/geometry';
import type { Gear3Move } from '../../gear3/moves';
import { formatMove } from '../../gear3/notation';
import type { Gear3ShapeReport } from '../../gear3/state';
import { GEAR_MEGAMINX_SPEC as SPEC } from '../model';

export type GearMegaminxView = 'corner' | 'face' | 'edge';

export interface GearMegaminxPanelHandlers {
  onFaceButton(face: Face, ccw: boolean): void;
  onHoverFace(face: Face | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: GearMegaminxView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface GearMegaminxStatus {
  readonly solved: boolean;
  readonly report: Gear3ShapeReport;
}

export interface GearMegaminxPanelView {
  readonly moves: readonly Gear3Move[];
  readonly redoable: readonly Gear3Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  /** Null while the solids are being cut. */
  readonly status: GearMegaminxStatus | null;
}

export interface GearMegaminxPanel {
  update(view: GearMegaminxPanelView): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: GearMegaminxView): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  gear: svg(
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  ),
  shuffle: svg(
    '<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>',
  ),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const FACE_TITLE: Record<Face, string> = {
  U: 'Up (top)',
  D: 'Down (bottom)',
  F: 'Front',
  B: 'Back',
  L: 'Left',
  R: 'Right',
};

const gridRow = (ccw: boolean): string =>
  FACES.map(
    (f) =>
      `<button type="button" class="mv mv--face" data-face="${f}" data-ccw="${ccw ? 1 : 0}" title="${FACE_TITLE[f]} axis, 180° ${ccw ? 'counterclockwise' : 'clockwise'}">${f}2${ccw ? '′' : ''}</button>`,
  ).join('');

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gear}<span>${LANLAN} · Runchuan Lan</span></p>
    <h1 class="brand__title brand__title--cuboid">${SPEC.name}</h1>
    <p class="brand__meta">${SPEC.year} · ${SPEC.dimsLabel}</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  ${scrambleCard('geared turns')}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    <p class="mode-note">Every face turns 180° at a time. The slice behind it follows by 90°, and the four gears in that slice roll on by 300°.</p>
    <div class="face-grid">${gridRow(false)}${gridRow(true)}</div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. The six axes come out through the middles of six edges: click near one to turn it
      (Shift-click or right-click for ′). Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd>
      <kbd>L</kbd> <kbd>R</kbd>, <kbd>/</kbd> puzzle library.</p>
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
    <label id="h-alg" class="field-label" for="gearmega-alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="gearmega-alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${SPEC.exampleAlg}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">Use <code>R2</code> / <code>R2'</code> (180° either way), <code>R4</code> (360°), <code>( ... )n</code>. <code>R2</code> and <code>R2'</code> are different moves: it takes twelve <code>R2</code> to come back.</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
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
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">A Gear Cube inside a dodecahedron, not a Megaminx: 8 corners, 6 centres and 12 edges, each edge with a six-toothed gear. The gears roll on rings of twenty teeth made of the corners and the edge brackets. The mechanism is ${OSKAR}’s Gear Cube.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createGearMegaminxPanel(host: HTMLElement, h: GearMegaminxPanelHandlers): GearMegaminxPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const algForm = ref<HTMLFormElement>('algForm');
  const algInput = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const countEl = ref('count');
  const historyEl = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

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
    const err = h.onAlgorithm(algInput.value);
    algError.hidden = !err;
    algError.textContent = err ?? '';
    algInput.classList.toggle('is-invalid', !!err);
    if (!err) algInput.value = '';
  });
  algInput.addEventListener('input', () => {
    algError.hidden = true;
    algInput.classList.remove('is-invalid');
  });

  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as GearMegaminxView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: GearMegaminxView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  host.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => {
    const face = b.dataset.face as Face;
    const ccw = b.dataset.ccw === '1';
    b.addEventListener('click', (e) => h.onFaceButton(face, ccw !== e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onFaceButton(face, !ccw);
    });
    b.addEventListener('pointerenter', () => h.onHoverFace(face));
    b.addEventListener('pointerleave', () => h.onHoverFace(null));
    b.addEventListener('focus', () => h.onHoverFace(face));
    b.addEventListener('blur', () => h.onHoverFace(null));
  });

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const statusText = (s: GearMegaminxStatus | null): string => {
    if (!s) return 'Cutting the gears…';
    if (s.solved) return 'Solved ✓';
    const { displacedPieces, tiltedGears, flippedGears } = s.report;
    return `${plural(displacedPieces, 'piece', 'pieces')} out of place · ${plural(tiltedGears + flippedGears, 'gear', 'gears')} turned`;
  };

  return {
    scrambleStep: scrambleBox.step,
    setView,
    update(v: GearMegaminxPanelView) {
      statusEl.textContent = statusText(v.status);
      statusEl.classList.toggle('is-good', !!v.status?.solved);
      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.show(v.scramble);
      countEl.textContent = String(v.moves.length);
      historyEl.replaceChildren(
        ...v.moves.map((m) => chip(formatMove(m), false)),
        ...v.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Click the puzzle, press U D F B L R, or hit Scramble.';
        historyEl.append(empty);
      }
      historyEl.scrollTop = historyEl.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}
