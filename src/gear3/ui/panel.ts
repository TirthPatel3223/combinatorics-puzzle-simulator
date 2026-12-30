import { CALVINS, CRAZYBAD, DISCLAIMER_HTML, MEFFERTS, OSKAR, TOM } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { FACES, type Face } from '../geometry';
import type { Gear3Model } from '../model';
import type { Gear3Move } from '../moves';
import { formatMove } from '../notation';
import type { Gear3ShapeReport } from '../state';

export type Gear3View = 'corner' | 'face' | 'edge';

export interface Gear3PanelHandlers {
  onFaceButton(face: Face, ccw: boolean): void;
  onHoverFace(face: Face | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: Gear3View): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Gear3Status {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly flat: boolean;
  readonly report: Gear3ShapeReport;
}

export interface Gear3PanelView {
  readonly model: Gear3Model;
  readonly moves: readonly Gear3Move[];
  readonly redoable: readonly Gear3Move[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly status: Gear3Status;
}

export interface Gear3Panel {
  setModel(model: Gear3Model): void;
  update(view: Gear3PanelView): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: Gear3View): void;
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

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gear}<span data-ref="brand"></span></p>
    <h1 class="brand__title brand__title--cuboid" data-ref="title"></h1>
    <p class="brand__meta" data-ref="meta"></p>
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
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="face-grid" data-ref="faceGrid"></div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a face to turn it
      (Shift-click or right-click for ′). Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>B</kbd>
      <kbd>L</kbd> <kbd>R</kbd>, <kbd>[</kbd> <kbd>]</kbd> prev/next gear puzzle, <kbd>/</kbd> puzzle library.</p>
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
    <label id="h-alg" class="field-label" for="gear3-alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="gear3-alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight" data-ref="algHint"></p>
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

  <footer class="about" data-ref="summary"></footer>
  ${DISCLAIMER_HTML}
`;
}

export function createGear3Panel(host: HTMLElement, h: Gear3PanelHandlers): Gear3Panel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const brandEl = ref('brand');
  const titleEl = ref('title');
  const metaEl = ref('meta');
  const modeNoteEl = ref('modeNote');
  const faceGridEl = ref('faceGrid');
  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const algForm = ref<HTMLFormElement>('algForm');
  const algInput = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const algHint = ref('algHint');
  const countEl = ref('count');
  const historyEl = ref('history');
  const summaryEl = ref('summary');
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
    b.addEventListener('click', () => h.onView(b.dataset.view as Gear3View)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: Gear3View) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  function creditHtml(text: string): string {
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return escaped
      .replace(/Meffert['’]s/g, MEFFERTS)
      .replace(/Oskar van Deventer/g, OSKAR)
      .replace(/Tom van der Zanden/g, TOM)
      .replace(/Calvin['’]s Puzzle/g, CALVINS)
      .replace(/Dan Fast \(CrazyBadCuber\)/g, CRAZYBAD);
  }

  function setModel(model: Gear3Model): void {
    const s = model.spec;
    brandEl.innerHTML = creditHtml(s.producer === s.designer ? s.producer : `${s.producer} · ${s.designer}`);
    titleEl.textContent = s.name;
    metaEl.textContent = s.year ? `${s.year} · ${s.dimsLabel}` : s.dimsLabel;
    summaryEl.textContent = s.summary;

    modeNoteEl.textContent = s.allGeared
      ? 'Every 180° face turn orbits the middle slice 90° and spins its 4 edge gears 300° (−60°). 90° turns are mechanically locked.'
      : 'U and D turn freely in 90° steps over the 4 smooth equatorial edges. R, L, F, and B remain 180°-only geared turns driving the middle slice 90°.';

    algInput.placeholder = s.exampleAlg;
    algInput.value = '';
    algError.hidden = true;
    algInput.classList.remove('is-invalid');
    algHint.innerHTML = s.allGeared
      ? `Use <code>R2</code> / <code>R2'</code> (180° CW / CCW), <code>R4</code> (360°), <code>( ... )n</code>. Note <code>R2</code> and <code>R2'</code> differ (order 12).`
      : `<code>U</code> / <code>D</code> accept 90° (<code>U</code>, <code>U'</code>, <code>U2</code>); side faces use 180° steps (<code>R2</code>, <code>R2'</code>, <code>R4</code>). Supports <code>( ... )n</code>.`;

    const makeRow = (ccw: boolean) =>
      FACES.map((f) => {
        const free = model.faceAllowsQuarter[f];
        const label = free ? `${f}${ccw ? '′' : ''}` : `${f}2${ccw ? '′' : ''}`;
        const deg = free ? '90°' : '180°';
        return `<button type="button" class="mv mv--face" data-face="${f}" data-ccw="${ccw ? 1 : 0}" title="${FACE_TITLE[f]} face, ${deg} ${ccw ? 'counterclockwise' : 'clockwise'}">${label}</button>`;
      }).join('');
    faceGridEl.innerHTML = `${makeRow(false)}${makeRow(true)}`;

    faceGridEl.querySelectorAll<HTMLButtonElement>('[data-face]').forEach((b) => {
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
  }

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const statusText = (s: Gear3Status): string => {
    if (s.loading) return 'Building 3D gear meshes…';
    if (s.solved) return 'Solved ✓';
    if (s.flat) {
      return s.report.flippedGears > 0
        ? `Flush shape ✓ · ${plural(s.report.flippedGears, 'gear flipped 180°', 'gears flipped 180°')}`
        : 'Flush shape ✓ (colours scrambled)';
    }
    return `Gears out of phase · ${plural(s.report.tiltedGears, 'edge cog tilted', 'edge cogs tilted')}`;
  };

  return {
    scrambleStep: scrambleBox.step,
    setModel,
    setView,
    update(v: Gear3PanelView) {
      statusEl.textContent = statusText(v.status);
      statusEl.classList.toggle('is-good', !v.status.loading && (v.status.solved || v.status.flat));
      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.show(v.scramble);
      countEl.textContent = String(v.moves.length);
      historyEl.replaceChildren(
        ...v.moves.map((m) => chip(formatMove(m, v.model.faceAllowsQuarter[m.face]), false)),
        ...v.redoable.map((m) => chip(formatMove(m, v.model.faceAllowsQuarter[m.face]), true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Click any face, press U D F B L R, or hit Scramble.';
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
