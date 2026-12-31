import { markAxis, markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML, OSKAR } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { type MixupSpec } from '../catalog';
import { type SliceId, type SliceSpec } from '../geometry';
import { formatMove, type MixupMove } from '../notation';
import { type ClickLayerMode } from '../render/picking';

export type MixupView = 'corner' | 'face' | 'edge';

export interface MixupPanelHandlers {
  onClickMode(mode: ClickLayerMode): void;
  onSliceButton(slice: SliceId, alternate: boolean): void;
  onHoverSlice(slice: SliceId | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: MixupView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface MixupPanelView {
  readonly spec: MixupSpec;
  readonly slices: readonly SliceSpec[];
  readonly blockedSlices: ReadonlySet<SliceId>;
  /** Those that cannot turn anticlockwise. */
  readonly blockedBack: ReadonlySet<SliceId>;
  readonly clickMode: ClickLayerMode;
  readonly solved: boolean;
  readonly moves: readonly MixupMove[];
  readonly redoable: readonly MixupMove[];
  readonly sliceMap: ReadonlyMap<SliceId, SliceSpec>;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface MixupPanel {
  setModel(spec: MixupSpec, slices: readonly SliceSpec[]): void;
  update(view: MixupPanelView): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: MixupView): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICON = {
  mixup: svg(
    '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>',
  ),
  shuffle: svg(
    '<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>',
  ),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const AXIS_TITLES: Readonly<Record<0 | 1 | 2, string>> = {
  1: 'Top – Bottom (Y)',
  0: 'Left – Right (X)',
  2: 'Front – Back (Z)',
};

const AXIS_OUTER_ORDER: Readonly<Record<0 | 1 | 2, readonly SliceId[]>> = {
  1: ['U', 'Uw', 'Dw', 'D'],
  0: ['L', 'Lw', 'Rw', 'R'],
  2: ['F', 'Fw', 'Bw', 'B'],
};

const AXIS_MID_ORDER: Readonly<Record<0 | 1 | 2, readonly SliceId[]>> = {
  1: ['Eu', 'E', 'Ed'],
  0: ['Ml', 'M', 'Mr'],
  2: ['Sf', 'S', 'Sb'],
};

const SLICE_LABELS: Readonly<Record<SliceId, string>> = {
  U: 'Up face',
  D: 'Down face',
  L: 'Left face',
  R: 'Right face',
  F: 'Front face',
  B: 'Back face',
  E: 'Equator middle slice',
  M: 'Middle X slice',
  S: 'Standing Z slice',
  Eu: 'Upper equator slice',
  Ed: 'Lower equator slice',
  Mr: 'Right middle slice',
  Ml: 'Left middle slice',
  Sf: 'Front standing slice',
  Sb: 'Back standing slice',
  Uw: 'Up half-cube',
  Dw: 'Down half-cube',
  Rw: 'Right half-cube',
  Lw: 'Left half-cube',
  Fw: 'Front half-cube',
  Bw: 'Back half-cube',
};

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.mixup}<span data-ref="credit">WitEden · ${OSKAR}</span></p>
    <h1 class="brand__title brand__title--cuboid" data-ref="title"></h1>
    <p class="brand__meta" data-ref="meta"></p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('legal')}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Click &amp; Slices</h2>
      <div class="seg seg--sm" role="group" aria-label="Canvas click slice target" data-ref="clickSeg">
        <button type="button" data-cmode="auto" title="Auto: outer face 90°, exposed inner slice otherwise">Auto</button>
        <button type="button" data-cmode="outer" title="Click always turns outer 90° layer">Outer</button>
        <button type="button" data-cmode="middle" title="Click targets middle 45°/30° slice">Mid</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div data-ref="sliceHost"></div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click a face or slice button (Shift-click or right-click for ′). Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>F</kbd> <kbd>B</kbd>, <kbd>E</kbd> <kbd>M</kbd> <kbd>S</kbd>, <kbd>X</kbd> click mode, <kbd>[</kbd> <kbd>]</kbd> prev/next puzzle, <kbd>/</kbd> puzzle library.</p>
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
    <label id="h-alg" class="field-label" for="mixup-alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="mixup-alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" />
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
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show face labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about" data-ref="summary"></footer>
  ${DISCLAIMER_HTML}
`;
}

export function createMixupPanel(host: HTMLElement, h: MixupPanelHandlers): MixupPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const titleEl = ref('title');
  const metaEl = ref('meta');
  const modeNoteEl = ref('modeNote');
  const sliceHost = ref('sliceHost');
  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const creditEl = ref('credit');
  const algForm = ref<HTMLFormElement>('algForm');
  const algInput = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const algHint = ref('algHint');
  const countEl = ref('count');
  const historyEl = ref('history');
  const summaryEl = ref('summary');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let flashTimer = 0;
  let lastStatus = '';
  let sliceButtons: HTMLButtonElement[] = [];

  host.querySelectorAll<HTMLButtonElement>('[data-cmode]').forEach((b) =>
    b.addEventListener('click', () => h.onClickMode(b.dataset.cmode as ClickLayerMode)),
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
    b.addEventListener('click', () => h.onView(b.dataset.view as MixupView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: MixupView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  function setModel(spec: MixupSpec, slices: readonly SliceSpec[]): void {
    titleEl.textContent = spec.name;
    if (spec.credit) creditEl.textContent = spec.credit;
    else creditEl.innerHTML = `WitEden · ${OSKAR}`;
    metaEl.textContent = `${spec.family === 'sonmum4-v3' ? '4×4 shell · 3×3 son' : spec.family === 'sonmum-hybrid' ? '3×3 shell · 4×4 son' : `${spec.layers.join('×')} layers`} · ${spec.expectedPieces} pieces · ${spec.expectedStickers} stickers · ${spec.middleStepDeg}° mixup${spec.family === 'sonmum' ? ' · outer 90°' : ''}`;
    summaryEl.textContent = spec.summary;

    algInput.placeholder = spec.octa ? "R U' E M" : spec.layers.includes(4) ? "E Eu U' Rw" : "E R' E' F";
    algInput.value = '';
    algError.hidden = true;
    algInput.classList.remove('is-invalid');
    const tokens = slices.map((s) => s.id).join(' ');
    algHint.innerHTML = `Valid moves: <code>${esc(tokens)}</code> (with <code>'</code>, <code>2</code>, <code>3</code>...).`;

    const byId = new Map(slices.map((s) => [s.id, s]));
    const renderBtn = (sl: SliceSpec) => {
      const deg = sl.stepOrder === 4 ? 90 : spec.middleStepDeg;
      return `<button type="button" class="mv mv--slice" data-slice="${esc(sl.id)}" title="${esc(SLICE_LABELS[sl.id])} (${deg}° CW · Shift/right-click = ′)">${esc(sl.id)}</button>`;
    };

    const groupsHtml: string[] = [];
    for (const axis of [1, 0, 2] as const) {
      const list = slices.filter((s) => s.axis === axis);
      if (list.length === 0) continue;
      if (spec.layers[axis] === 4) {
        const outerRow = AXIS_OUTER_ORDER[axis].map((id) => byId.get(id)).filter((s): s is SliceSpec => !!s);
        const midRow = AXIS_MID_ORDER[axis].map((id) => byId.get(id)).filter((s): s is SliceSpec => !!s);
        groupsHtml.push(`
          <div class="slice-group">
            <div class="slice-group__head">
              <span class="edge-row__label">${AXIS_TITLES[axis]}</span>
              <span class="tag">4 layers</span>
            </div>
            <div class="face-grid cuboid-slice-grid" style="grid-template-columns: repeat(${outerRow.length}, minmax(0, 1fr))">
              ${outerRow.map(renderBtn).join('')}
            </div>
            <div class="face-grid cuboid-slice-grid" style="grid-template-columns: repeat(${midRow.length}, minmax(0, 1fr)); margin-top: 6px">
              ${midRow.map(renderBtn).join('')}
            </div>
          </div>
        `);
      } else {
        const order3: readonly SliceId[] = [AXIS_OUTER_ORDER[axis][0], AXIS_MID_ORDER[axis][1], AXIS_OUTER_ORDER[axis][3]];
        const row3 = order3.map((id) => byId.get(id)).filter((s): s is SliceSpec => !!s);
        groupsHtml.push(`
          <div class="slice-group">
            <div class="slice-group__head">
              <span class="edge-row__label">${AXIS_TITLES[axis]}</span>
              <span class="tag">3 layers</span>
            </div>
            <div class="face-grid cuboid-slice-grid" style="grid-template-columns: repeat(${row3.length}, minmax(0, 1fr))">
              ${row3.map(renderBtn).join('')}
            </div>
          </div>
        `);
      }
    }
    sliceHost.innerHTML = groupsHtml.join('');

    sliceButtons = [...sliceHost.querySelectorAll<HTMLButtonElement>('[data-slice]')];
    for (const btn of sliceButtons) {
      const id = btn.dataset.slice as SliceId;
      btn.addEventListener('click', (e) => h.onSliceButton(id, e.shiftKey));
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        h.onSliceButton(id, true);
      });
      btn.addEventListener('pointerenter', () => h.onHoverSlice(id));
      btn.addEventListener('pointerleave', () => h.onHoverSlice(null));
      btn.addEventListener('focus', () => h.onHoverSlice(id));
      btn.addEventListener('blur', () => h.onHoverSlice(null));
    }
  }

  function flash(msg: string): void {
    clearTimeout(flashTimer);
    statusEl.textContent = msg;
    statusEl.classList.add('is-alert');
    flashTimer = window.setTimeout(() => {
      statusEl.textContent = lastStatus;
      statusEl.classList.remove('is-alert');
    }, 1800);
  }

  function update(v: MixupPanelView): void {
    host.querySelectorAll<HTMLButtonElement>('[data-cmode]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.cmode === v.clickMode),
    );

    const stepDeg = v.spec.middleStepDeg;
    modeNoteEl.textContent =
      v.clickMode === 'middle'
        ? `Click turns middle slices by ${stepDeg}° (Shift/Right-click = CCW)`
        : v.clickMode === 'outer'
          ? 'Click turns outer face layers by 90°'
          : `Auto: outer faces turn 90°, middle slices turn ${stepDeg}°`;

    for (const btn of sliceButtons) {
      const id = btn.dataset.slice as SliceId;
      const [there, back] = [v.blockedSlices.has(id), v.blockedBack.has(id)];
      const blocked = there && back;
      const sl = v.sliceMap.get(id);
      const deg = sl?.stepOrder === 4 ? 90 : stepDeg;
      if (sl) markAxis(btn, [0, 1, 2].map((k) => (k === sl.axis ? -sl.cwSign : 0)) as [number, number, number]);
      markBlocked(btn, there, back);
      btn.title = blocked
        ? `${SLICE_LABELS[id]} — currently bandaged`
        : `${SLICE_LABELS[id]} (${deg}° CW · Shift/right-click = ′)`;
    }

    const locked = [...v.blockedSlices].filter((id) => v.blockedBack.has(id)).length;
    const msg = `${v.solved ? 'Solved ✓' : 'Scrambled'} · ${locked > 0 ? `${locked} bandaged` : 'all slices free'}`;
    lastStatus = msg;
    statusEl.classList.toggle('is-good', v.solved);
    if (!statusEl.classList.contains('is-alert')) {
      statusEl.textContent = msg;
    }

    undoBtn.disabled = !v.canUndo;
    redoBtn.disabled = !v.canRedo;
    countEl.textContent = String(v.moves.length);
    historyEl.replaceChildren(
      ...v.moves.map((m) => chip(formatMove(m, v.sliceMap.get(m.slice)?.stepOrder ?? 8), false)),
      ...v.redoable.map((m) => chip(formatMove(m, v.sliceMap.get(m.slice)?.stepOrder ?? 8), true)),
    );
    if (v.moves.length + v.redoable.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'history__empty';
      empty.textContent = 'No moves yet. Turn a slice or click Scramble!';
      historyEl.append(empty);
    }
    historyEl.scrollTop = historyEl.scrollHeight;

    scrambleBox.show(v.scramble);
  }

  return { setModel, update, setView, flash, scrambleStep: scrambleBox.step };
}
