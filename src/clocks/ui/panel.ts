import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import { wheelName } from '../notation';
import { independentDials } from '../scramble';
import type { ClockSpec } from '../spec';

/** The side towards the viewer. */
export type View = 'front' | 'back';

export interface PanelReport {
  readonly solved: boolean;
  /** Whether the front and the back by themselves are solved. */
  readonly sides: readonly [front: boolean, back: boolean];
  /** Pins up as seen by the viewer. */
  readonly up: number;
  readonly flipped: boolean;
  /** Moves of applied algorithms. */
  readonly moves: readonly string[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly redoable: readonly string[];
  readonly scramble: readonly string[] | null;
}

export interface PanelHandlers {
  onTurn(hours: number): void;
  onWheel(wheel: number): void;
  /** Lights up what the chosen wheel turns. */
  onHoverTurn(on: boolean): void;
  onAll(up: boolean): void;
  onFlip(): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: View): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setWheel(wheel: number): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.500a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/-$/, '−');
const HOURS = [-3, -1, 1, 3, 6];

function template(spec: ClockSpec): string {
  const code = (s: string) => `<code>${s}</code>`;
  const one = spec.wheels.length === 1;
  const w = wheelName(spec, one ? 0 : 1);
  const legend = [
    spec.wca ? `${code('UR3+')} = pin UR up, the others down, wheel 3 hours clockwise. ${code('U R D L')} put up two pins, ${code('ALL')} all four.` : '',
    `${code(`${w}:3+`)} = ${one ? 'the wheel' : 'wheel 2'} 3 hours clockwise, ${code('-')} anticlockwise.`,
    spec.wca ? `${code('UR^')} and ${code('URv')} push one pin.` : `${code('1,3^')} = pins 1 and 3 up, ${code('1-3v')} = pins 1 to 3 down.`,
    `${code('y2')} = turn the clock over.`,
  ].join(' ');
  const solved = spec.maze ? 'Solved when the line is whole on both sides.' : 'Solved when every hand on both sides points to twelve.';
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.clock}<span>${spec.maze ? 'Maze clock' : 'Clock'}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${spec.meta} · ${spec.dials.length} dials a side · ${spec.pins.length} pins · ${one ? '1 wheel' : `${spec.wheels.length} wheels`}</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(spec.wca ? 'As at competitions' : 'Every position equally likely')}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn a wheel</h2>
    ${
      one
        ? ''
        : `<div class="seg seg--wheels" role="group" aria-label="Wheel">${spec.wheels.map((_, i) => `<button type="button" data-wheel="${i}"${i ? '' : ' class="is-on"'}>${wheelName(spec, i)}</button>`).join('')}</div>`
    }
    <div class="clock-row">${HOURS.map((h) => `<button type="button" class="mv mv--edge" data-hours="${h}" title="${Math.abs(h)} ${Math.abs(h) === 1 ? 'hour' : 'hours'} ${h < 0 ? 'anticlockwise' : 'clockwise'}">${h < 0 ? '↺' : '↻'} ${Math.abs(h)} h</button>`).join('')}</div>
    <p class="field-label">Pins</p>
    <div class="clock-row">
      <button type="button" class="mv mv--slice" data-action="up" title="Every pin towards you">All up</button>
      <button type="button" class="mv mv--slice" data-action="down" title="Every pin away from you">All down</button>
      <button type="button" class="mv mv--slice" data-action="flip" title="y2 (F)">Turn over</button>
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click a pin to push it through. Click ${one ? 'the dial at the slot in the rim' : 'a dial at a wheel'} to turn it an hour clockwise, Shift-click or
      right-click for anticlockwise. A pin that is up joins the dials around it on this side; one that is down joins them on the other side.</p>
    <p class="hint hint--tight">Keys: <kbd>←</kbd> <kbd>→</kbd> turn${one ? '' : `, <kbd>1</kbd>–<kbd>${spec.wheels.length}</kbd> choose the wheel`}, <kbd>F</kbd> turn over.</p>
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
    <label id="h-alg" class="field-label" for="alg-input">Moves in writing</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${spec.wca ? 'UR3+ y2 ALL2-' : `1-3v ${w}:3+`}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">${legend}</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="front">Front</button>
      <button type="button" data-view="back">Back</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">${spec.about} ${solved} There are 12<sup>${independentDials(spec)}</sup> positions of the ${spec.maze ? 'dials' : 'hands'}.</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, spec: ClockSpec, h: PanelHandlers): Panel {
  host.innerHTML = template(spec);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (selector: string) => [...host.querySelectorAll<HTMLButtonElement>(selector)];
  const button = (action: string) => host.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  let flashTimer = 0;
  let statusText = '';

  for (const b of all('[data-hours]')) {
    b.addEventListener('click', () => h.onTurn(Number(b.dataset.hours)));
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverTurn(true));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverTurn(false));
  }
  const setWheel = (wheel: number) => all('[data-wheel]').forEach((b, i) => b.classList.toggle('is-on', i === wheel));
  all('[data-wheel]').forEach((b, i) => b.addEventListener('click', () => h.onWheel(i)));

  const actions: Record<string, () => void> = {
    scramble: h.onScramble,
    reset: h.onReset,
    undo: h.onUndo,
    redo: h.onRedo,
    flip: h.onFlip,
    up: () => h.onAll(true),
    down: () => h.onAll(false),
  };
  for (const [name, run] of Object.entries(actions)) button(name).addEventListener('click', run);

  ref<HTMLFormElement>('algForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const error = h.onAlgorithm(alg.value);
    algError.hidden = !error;
    algError.textContent = error ?? '';
    alg.classList.toggle('is-invalid', !!error);
    if (!error) alg.value = '';
  });
  alg.addEventListener('input', () => {
    algError.hidden = true;
    alg.classList.remove('is-invalid');
  });

  const setView = (view: View) => all('[data-view]').forEach((b) => b.classList.toggle('is-on', b.dataset.view === view));
  all('[data-view]').forEach((b) => b.addEventListener('click', () => h.onView(b.dataset.view as View)));
  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    scrambleStep: scrambleBox.step,
    setWheel,
    flash(message) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-flash');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-flash');
        statusEl.textContent = statusText;
      }, 2200);
    },
    update(r) {
      const n = r.moves.length;
      const [front, back] = r.sides;
      const state = r.solved ? 'Solved' : front || back ? `${front ? 'Front' : 'Back'} solved` : 'Scrambled';
      statusText = `${state} · ${r.up} of ${spec.pins.length} pins up${r.flipped ? ' · seen from the back' : ''}`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;
      setView(r.flipped ? 'back' : 'front');
      button('undo').disabled = !r.canUndo;
      button('redo').disabled = !r.canRedo;
      scrambleBox.show(r.scramble);
      ref('count').textContent = String(n);
      const spans = (names: readonly string[], extra = '') => names.map((m) => `<span class="history__move${extra}">${pretty(m)}</span>`);
      ref('history').innerHTML = [...spans(r.moves), ...spans(r.redoable, ' is-undone')].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
