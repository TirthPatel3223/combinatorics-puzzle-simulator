import { markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { EDGE_MM } from '../config';
import type { EtoModel } from '../pieces';
import type { EtoView } from '../views';

export const NAME = 'Eitan & LanLan Edge Turning Octahedron';
export const EXAMPLE = 'UL- FR- UF FR+ UL+';

/** What a click does: turn the edge right over, or only to the next place where cuts line up. */
export type ClickMode = 'half' | 'stop';
const MODES: readonly { readonly id: ClickMode; readonly label: string; readonly title: string }[] = [
  { id: 'half', label: '180°', title: 'Clicks turn an edge right over (J)' },
  { id: 'stop', label: 'Jumble', title: 'Clicks turn an edge to the next place where cuts line up (J)' },
];
const ROWS = ['Top', 'Middle', 'Bottom'] as const;

export interface EtoPanelHandlers {
  onMode(mode: ClickMode): void;
  onGrip(id: string, alternate: boolean): void;
  onHoverGrip(id: string | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  /** Returns an error message, or null when the algorithm was accepted. */
  onAlgorithm(text: string): string | null;
  onView(view: EtoView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface EtoReport {
  readonly mode: ClickMode;
  readonly solved: boolean;
  /** Pieces standing out of the solved shape. */
  readonly out: number;
  /** The parts that a click cannot turn, and those that cannot turn the other way round. */
  readonly blocked: ReadonlySet<string>;
  readonly blockedBack: ReadonlySet<string>;
  readonly moves: readonly string[];
  readonly redoable: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface EtoPanel {
  update(report: EtoReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: EtoView): void;
  flash(message: string): void;
  /** A scramble is being worked out. */
  preparing(on: boolean): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  gem: svg('<path d="M12 2.5 21 12l-9 9.5L3 12Z"/><path d="M3 12l7 2.5L21 12M12 2.5l-2 12 2 7"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

function template(model: EtoModel): string {
  const modes = MODES.map((m) => `<button type="button" data-mode="${m.id}" title="${m.title}">${m.label}</button>`).join('');
  const rows = ROWS.map(
    (label, i) =>
      `<div class="edge-row"><span class="edge-row__label">${label}</span>${model.grips
        .slice(4 * i, 4 * i + 4)
        .map((g) => `<button type="button" class="mv mv--edge" data-grip="${g.id}" title="${g.id} edge clockwise (Shift-click or right-click: anticlockwise)">${g.id}</button>`)
        .join('')}</div>`,
  ).join('');
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.gem}<span>Eitan Cher · LanLan · 2022</span></p>
    <h1 class="brand__title">Edge Turning Octahedron</h1>
    <p class="brand__meta">2010 design · ${EDGE_MM} mm edges · ${model.surface} pieces · ${model.stickerCount} stickers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard('180° turns · combo · jumbling')}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="What a click does">${modes}</div>
    </div>
    <div class="edge-grid">${rows}</div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag to rotate, scroll or pinch to zoom. Click a piece to turn the edge that lights up; Shift-click or
      right-click turns it anticlockwise. Keys <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd>
      · <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd> · <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd><kbd>V</kbd> follow the
      rows above, <kbd>J</kbd> switches between 180° and Jumble.</p>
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
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${EXAMPLE}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight"><code>UF</code> = 180°, <code>UF+</code> / <code>UF-</code> = to the next place where cuts line up, clockwise /
      anticlockwise (seen from outside the edge). <code>UF+2</code> = to the second one.</p>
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
      <span>Show names on the puzzle</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">Twelve flat cuts, one behind every edge, each through the middles of four other edges. An edge turns 180°, or stops
    at 70.5° or 109.5°, where two of its neighbours come free and the shape breaks up. The pieces do not have the extra
    cuts of the ETO+ and ETO++, so jumbled pieces often block an edge.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createEtoPanel(host: HTMLElement, model: EtoModel, h: EtoPanelHandlers): EtoPanel {
  host.innerHTML = template(model);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (attr: string) => host.querySelectorAll<HTMLButtonElement>(`[data-${attr}]`);
  const status = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const history = ref('history');
  const undo = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redo = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const scrambleBtn = host.querySelector<HTMLButtonElement>('[data-action="scramble"]')!;
  let flashTimer = 0;
  let line = '';

  all('mode').forEach((b) => b.addEventListener('click', () => h.onMode(b.dataset.mode as ClickMode)));
  all('grip').forEach((b) => {
    const id = b.dataset.grip!;
    b.addEventListener('click', (e) => h.onGrip(id, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onGrip(id, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverGrip(id));
    b.addEventListener('pointerleave', () => h.onHoverGrip(null));
    b.addEventListener('focus', () => h.onHoverGrip(id));
    b.addEventListener('blur', () => h.onHoverGrip(null));
  });
  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  all('action').forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));
  ref<HTMLFormElement>('algForm').addEventListener('submit', (e) => {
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
  all('view').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as EtoView)));
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) => h.onSpeed(parseFloat((e.target as HTMLInputElement).value)));

  const setView = (view: EtoView) => all('view').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  setView('corner');

  let listed: readonly string[] = [];
  let listedRedo: readonly string[] = [];
  return {
    scrambleStep: scrambleBox.step,
    setView,
    preparing(on) {
      scrambleBtn.setAttribute('aria-busy', String(on));
      if (on) status.textContent = 'Working out a scramble …';
    },
    flash(message) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = line;
        status.classList.remove('is-alert');
      }, 2400);
    },
    update(r) {
      const shape = r.solved ? 'Solved ✓' : r.out ? `Jumbled: ${r.out} piece${r.out === 1 ? '' : 's'} out of shape` : 'Shape intact';
      line = `${shape} · ${r.blocked.size ? `${model.grips.length - r.blocked.size} of ${model.grips.length} edges can turn${r.mode === 'half' ? ' 180°' : ''}` : 'every edge can turn'}`;
      status.classList.toggle('is-good', r.solved);
      if (!status.classList.contains('is-alert')) status.textContent = line;
      all('mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === r.mode));
      all('grip').forEach((b) => markBlocked(b, r.blocked.has(b.dataset.grip!), r.blockedBack.has(b.dataset.grip!)));
      undo.disabled = !r.canUndo;
      redo.disabled = !r.canRedo;
      scrambleBox.show(r.scramble);
      ref('count').textContent = String(r.moves.length);
      if (r.moves.join() === listed.join() && r.redoable.join() === listedRedo.join() && history.childNodes.length) return;
      [listed, listedRedo] = [r.moves, r.redoable];
      const chip = (text: string, cls: string) => {
        const el = document.createElement('span');
        el.className = cls;
        el.textContent = text;
        return el;
      };
      history.replaceChildren(
        ...(r.moves.length + r.redoable.length
          ? [...r.moves.map((m) => chip(m, 'move')), ...r.redoable.map((m) => chip(m, 'move is-undone'))]
          : [chip('No moves yet', 'history__empty')]),
      );
      history.scrollTop = history.scrollHeight;
    },
  };
}
