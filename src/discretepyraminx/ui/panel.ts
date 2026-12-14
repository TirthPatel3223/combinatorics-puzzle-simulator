import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { EDGE_NAMES } from '../geometry';
import type { Notated } from '../notation';

import type { DiscreteView } from '../views';
export type { DiscreteView };

export interface DiscretePanelHandlers {
  /** A move button (the label is the notation, e.g. "UF+" or "*RL'"). */
  onMove(label: string): void;
  /** Line the bars up for the core half turn of this edge (index into EDGES). */
  onLineUp(edge: number): void;
  onHoverEdge(edge: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was applied. */
  onAlgorithm(text: string): string | null;
  onView(view: DiscreteView): void;
  onLabels(on: boolean): void;
  /** Plane finder: show the junction dots, clear the selection, copy the report. */
  onDots(on: boolean): void;
  onDotsClear(): void;
  onDotsCopy(): void;
  /** Piece picker: switch it on or off, clear the marks, copy the list. */
  onPick(on: boolean): void;
  onPickClear(): void;
  onPickCopy(): void;
  onSpeed(factor: number): void;
}

export interface DiscreteStatus {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly pyramid: boolean;
  readonly displaced: number;
  /** Labels of the core turns (clockwise) that are possible right now. */
  readonly coreFree: readonly string[];
  /** Labels of the bar turns that are possible right now (the others would run a blade into another bar). */
  readonly barFree: readonly string[];
}

export interface DiscretePanelView {
  readonly moves: readonly Notated[];
  readonly redoable: readonly Notated[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly status: DiscreteStatus;
}

export interface DiscretePanel {
  update(view: DiscretePanelView): void;
  /** How many scramble moves have been played so far. */
  setPlayed(count: number): void;
  setView(view: DiscreteView): void;
  flash(message: string): void;
  /** The plane finder's report (plain text, one item per line), or null to hide it. */
  setPlaneReport(lines: readonly string[] | null): void;
  setPickReport(lines: readonly string[] | null): void;
  /** Reflect a mode switched off by the app (the two pickers exclude each other). */
  setModes(dots: boolean, pick: boolean): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  pyramid: svg('<path d="M12 3 21 19H3Z"/><path d="M12 3v16M12 3l-4.5 16"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const LIMCUBE = creditLink('LimCube', 'https://www.thecubicle.com/collections/limcube');

const btn = (label: string, text: string, title: string, cls = 'mv mv--edge') =>
  `<button type="button" class="${cls}" data-move="${label}" title="${title}">${text}</button>`;

const edgeRow = (name: string) =>
  `<div class="edge-row edge-row--six" data-edge-row="${name}">
    <span class="edge-row__label">${name}</span>
    ${btn(name + '-', '−45°', `${name}- · 45° anticlockwise`)}
    ${btn(name + '+', '+45°', `${name}+ · 45° clockwise`)}
    ${btn(name + "'", "90°'", `${name}' · 90° anticlockwise`)}
    ${btn(name, '90°', `${name} · 90° clockwise`)}
    ${btn(name + '2', '180°', `${name}2 · 180°`)}
  </div>`;

const coreRow = (name: string) =>
  `<div class="edge-row edge-row--six" data-core-row="${name}">
    <span class="edge-row__label">*${name}</span>
    ${btn('*' + name + "'", "90°'", `*${name}' · core half 90° anticlockwise`, 'mv mv--slice')}
    ${btn('*' + name, '90°', `*${name} · core half 90° clockwise`, 'mv mv--slice')}
    ${btn('*' + name + '2', '180°', `*${name}2 · core half 180°`, 'mv mv--slice')}
    <button type="button" class="mv mv--slice mv--lineup" data-lineup="${name}" title="Turn the four bars around this axis to point along it, so *${name} can turn">Line up</button>
  </div>`;

const template = /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.pyramid}<span>${LIMCUBE} · design by Guan Yang</span></p>
    <h1 class="brand__title">LimCube Discrete Pyraminx</h1>
    <p class="brand__meta">Discrete Pyraminx, 2018 · 2×2×2 core · 6 turning edges</p>
  </header>

  <section class="card" aria-labelledby="h-edge">
    <h2 id="h-edge" class="eyebrow eyebrow--flush">Edge bars</h2>
    <p class="mode-note">Each edge is a bar of two halves. It turns in 45° steps; one click on the puzzle is +45°.</p>
    <div class="edge-grid">${EDGE_NAMES.map(edgeRow).join('')}</div>
  </section>

  <section class="card" aria-labelledby="h-core">
    <h2 id="h-core" class="eyebrow eyebrow--flush">Core half turns · the hidden move</h2>
    <p class="mode-note">The puzzle turns through its centre, the core half holding that edge carrying every half edge on its
      side, whenever none of the four bars around the axis lies across it: pointing straight along the axis turns freely,
      pointing diagonally (the pyramid shape, or three bars of a face turned 90°) works too but the little wings have to
      spring past each other, and a 90° turn leaves some bars bent. <b>Line up</b> points the four bars straight along the
      axis for you. Click a locked end bar or the black core to turn that half (Shift-click: back).</p>
    <div class="edge-grid">${EDGE_NAMES.map(coreRow).join('')}</div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. Click a piece to turn its bar +45°
      (Shift-click or right-click: −45°). Keys <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> turn the
      six bars 45° (Shift: back), <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd><kbd>V</kbd><kbd>B</kbd><kbd>N</kbd> the six core halves.
      A bar can't turn through another bar's blade: such turns are blocked and shown in red.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">line up · core turn · back to the pyramid</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="UR- UL+ FR+ FL- *UF" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>UF</code> turns the UF edge bar 90° clockwise seen from outside, <code>UF'</code> back,
      <code>UF2</code> 180°, <code>UF+</code> / <code>UF-</code> 45°. <code>*UF</code> turns the core half holding the UF edge
      (<code>*UF'</code>, <code>*UF2</code>).</p>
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
      <button type="button" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" checked />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show edge labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <section class="card" aria-labelledby="h-pick">
    <h2 id="h-pick" class="eyebrow">Piece picker</h2>
    <label class="switch">
      <input type="checkbox" data-ref="pick" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Mark pieces by clicking</span>
    </label>
    <p class="hint hint--tight">Click every part that moves together in one turn: each blade, each small wing and each core
      cell (the black ball segments with their centre caps) is marked on its own, so you can show which blade a wing
      belongs to. Click a marked part again to unmark it. Marks stay on the pieces when you turn the puzzle (switch the
      picker off to turn by clicking, or use the buttons and keys), so you can watch where they go.</p>
    <div class="actions actions--tight">
      <button type="button" class="btn btn--ghost" data-action="pickClear">Clear marks</button>
      <button type="button" class="btn btn--ghost" data-action="pickCopy">Copy list</button>
    </div>
    <pre class="plane-report" data-ref="pickReport" hidden></pre>
  </section>

  <section class="card" aria-labelledby="h-plane">
    <h2 id="h-plane" class="eyebrow">Plane finder</h2>
    <label class="switch">
      <input type="checkbox" data-ref="dots" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show junction dots</span>
    </label>
    <p class="hint hint--tight">A dot marks every point where pieces meet. Click dots to select the points a turning plane should
      pass through (click again to drop one); from three dots on, the best plane through them is drawn and the pieces are
      sorted: <b style="color:#3a6bff">blue</b> lie wholly on the far side, <b style="color:#c0392b">red</b> are cut by
      the plane. While the dots are shown, clicks don't turn the puzzle (turn it first, or use the buttons).</p>
    <div class="actions actions--tight">
      <button type="button" class="btn btn--ghost" data-action="dotsClear">Clear dots</button>
      <button type="button" class="btn btn--ghost" data-action="dotsCopy">Copy report</button>
    </div>
    <pre class="plane-report" data-ref="planeReport" hidden></pre>
  </section>

  <section class="card" aria-labelledby="h-weird">
    <h2 id="h-weird" class="eyebrow">How it scrambles</h2>
    <p class="hint hint--tight">The pyramid is locked until you free an axis: turn the four bars around it to point along the
      axis (45° each, in directions that keep the blades clear of each other), then a core half turn swaps half edges between
      faces. Turn the bars back to the pyramid shape and the colours are mixed. Tip: <code>UR- UL+ FR+ FL- *UF</code> is such
      a round.</p>
  </section>

  <footer class="about">A 2×2×2 core with a layer of six turning edge bars on its faces, a "Cross Cube" in a pyraminx shell.
    Designed by Guan Yang (2018). This is a fan model built from photos and reviews, not from the real puzzle in hand.</footer>
  ${DISCLAIMER_HTML}
`;

export function createDiscretePanel(host: HTMLElement, h: DiscretePanelHandlers): DiscretePanel {
  host.innerHTML = template;
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const status = ref('status');
  const scrambleBox = ref('scrambleBox');
  const scrambleText = ref('scrambleText');
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  let flashTimer = 0;
  let lastStatus = '';
  let shownScramble: readonly string[] | null = null;
  let spans: HTMLElement[] = [];
  let played = 0;

  host.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) => {
    const label = b.dataset.move!;
    b.addEventListener('click', () => h.onMove(label));
    const row = b.closest<HTMLElement>('[data-edge-row],[data-core-row]');
    const name = row?.dataset.edgeRow ?? row?.dataset.coreRow;
    if (name) {
      const edge = EDGE_NAMES.indexOf(name);
      b.addEventListener('pointerenter', () => h.onHoverEdge(edge));
      b.addEventListener('pointerleave', () => h.onHoverEdge(null));
      b.addEventListener('focus', () => h.onHoverEdge(edge));
      b.addEventListener('blur', () => h.onHoverEdge(null));
    }
  });
  host.querySelectorAll<HTMLButtonElement>('[data-lineup]').forEach((b) => {
    const edge = EDGE_NAMES.indexOf(b.dataset.lineup!);
    b.addEventListener('click', () => h.onLineUp(edge));
  });
  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
    dotsClear: h.onDotsClear,
    dotsCopy: h.onDotsCopy,
    pickClear: h.onPickClear,
    pickCopy: h.onPickCopy,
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
  host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.addEventListener('click', () => h.onView(b.dataset.view as DiscreteView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('dots').addEventListener('change', (e) => h.onDots((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('pick').addEventListener('change', (e) => h.onPick((e.target as HTMLInputElement).checked));
  const planeReport = ref('planeReport');
  const pickReport = ref('pickReport');
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: DiscreteView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (s: DiscreteStatus): string => {
    if (s.loading) return 'Building the pieces…';
    const parts: string[] = [];
    if (s.solved) parts.push('Solved ✓');
    else if (s.pyramid) parts.push(`Pyramid shape ✓ · ${s.displaced} half edges out of place`);
    else parts.push(`Shape-shifted · ${s.displaced} half edges out of place`);
    const axes = new Set(s.coreFree.map((l) => l.replace(/['2*]/g, '')));
    parts.push(s.coreFree.length ? `core free: ${[...axes].map((n) => '*' + n).join(' ')}` : 'core locked: line up the bars');
    return parts.join(' · ');
  };

  /** Played scramble moves are shaded. */
  const paint = () => spans.forEach((s, i) => (s.style.opacity = i < played ? '1' : '0.35'));

  return {
    setView,
    setPickReport(lines) {
      pickReport.hidden = !lines;
      pickReport.textContent = lines ? lines.join('\n') : '';
    },
    setModes(dotsOn, pickOn) {
      ref<HTMLInputElement>('dots').checked = dotsOn;
      ref<HTMLInputElement>('pick').checked = pickOn;
    },
    setPlaneReport(lines) {
      planeReport.hidden = !lines;
      planeReport.textContent = lines ? lines.join('\n') : '';
    },
    setPlayed(n: number) {
      played = n;
      paint();
    },
    flash(message: string) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = lastStatus;
        status.classList.remove('is-alert');
      }, 2600);
    },
    update(v: DiscretePanelView) {
      const free = new Set(v.status.coreFree.map((l) => l.replace(/['2]/g, '')));
      host.querySelectorAll<HTMLElement>('[data-core-row]').forEach((row) => {
        const ok = free.has('*' + row.dataset.coreRow);
        row.querySelectorAll('.mv:not(.mv--lineup)').forEach((b) => b.classList.toggle('is-blocked', !ok));
      });
      const bars = new Set(v.status.barFree);
      host.querySelectorAll<HTMLElement>('[data-edge-row] [data-move]').forEach((b) =>
        b.classList.toggle('is-blocked', !v.status.loading && !bars.has(b.dataset.move!)),
      );
      lastStatus = statusText(v.status);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', !v.status.loading && (v.status.solved || v.status.pyramid));
      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.hidden = !v.scramble;
      if (v.scramble !== shownScramble) {
        shownScramble = v.scramble;
        spans = (v.scramble ?? []).map((m) => {
          const el = document.createElement('span');
          el.textContent = m;
          return el;
        });
        scrambleText.replaceChildren(...spans.flatMap((s) => [s, document.createTextNode(' ')]));
        paint();
      }
      count.textContent = String(v.moves.length);
      history.replaceChildren(
        ...v.moves.map((m) => chip(m.label, false)),
        ...v.redoable.map((m) => chip(m.label, true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = 'No moves yet. Turn an edge bar, or type an algorithm above.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace('-', '−');
  return el;
}
