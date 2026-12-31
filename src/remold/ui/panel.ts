import { markAxis, markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import type { Model } from '../model';

export type View = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly inShape: boolean;
  /** The grips that can turn. */
  readonly free: ReadonlySet<number>;
  /** Whether a click on a part that is free turns it that way round. */
  readonly open: (grip: number, anticlockwise: boolean) => boolean;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface PanelHandlers {
  onGrip(grip: number, anticlockwise: boolean): void;
  onHoverGrip(grip: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: View): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
  /** On a puzzle with stops between its plain turns: whether a click goes to the next one. */
  onStops(on: boolean): void;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: View): void;
  /** How much of the puzzle is built. */
  progress(share: number): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  solid: svg('<path d="M12 2.500 20.500 7v10L12 21.500 3.500 17V7Z"/><path d="M3.500 7 12 11.500 20.500 7M12 11.500v10"/><path d="m7.700 4.800 8.600 14.400"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');
const MODE_NOTES = {
  full: 'Full: every click makes the whole turn.',
  jumble: 'Jumble: every click turns to the next angle where a cut lines up.',
};
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function legend(model: Model): string {
  const { grips, legend: note } = model.spec;
  const code = (s: string) => `<code>${s}</code>`;
  const parts: string[] = [];
  const plain = grips.filter((g) => !g.odd);
  for (const group of [...new Set(plain.map((g) => g.group))]) {
    const own = plain.filter((g) => g.group === group);
    const names = own.length > 4 ? `${code(own[0].name)}, ${code(own[1].name)} …` : own.map((g) => code(g.name)).join(' ');
    parts.push(own[0].degrees ? `${names} = ${group.toLowerCase()}, ${own[0].degrees}° clockwise.` : `${code(`${own[0].name}+`)}, ${code(`${own[1].name}+`)} … = ${group.toLowerCase()}, clockwise to where the next cuts line up, ${code(`${own[0].name}2+`)} to the second place, ${code(`${own[0].name}-`)} anticlockwise.`);
  }
  if (model.spec.jumbles) parts.push(`${code(`${plain[0].name}+`)} ${code(`${plain[0].name}-`)} = clockwise or anticlockwise to the next angle where a cut lines up, ${code(`${plain[1].name}2+`)} = to the second one.`);
  const odd = grips.filter((g) => g.odd);
  if (odd.length) parts.push(`${odd.map((g) => code(g.name)).join(' ')} = the angle${odd.length > 1 ? 's' : ''} at which the solved shape hides ${odd.length > 1 ? 'these layers' : 'this layer'} (${odd.map((g) => `${Math.round(g.degrees * 10) / 10}°`).join(', ')}).`);
  if (note) parts.push(note);
  parts.push(`${code("'")} = anticlockwise. ${code('(…)3')} repeats, ${code('[A, B]')} is a commutator.`);
  return parts.join(' ');
}

function template(model: Model): string {
  const { spec } = model;
  const groups = [...new Set(spec.grips.map((g) => g.group))]
    .map((group) => {
      const own = spec.grips.flatMap((g, i) => (g.group === group ? [i] : []));
      const rows: number[][] = [];
      for (let i = 0; i < own.length; i += own.length > 6 ? 4 : 6) rows.push(own.slice(i, i + (own.length > 6 ? 4 : 6)));
      return `<p class="field-label">${group}</p><div class="shape-grid">${rows
        .map((r) => `<div class="shape-row">${r.map((i) => `<button type="button" class="mv mv--edge" data-grip="${i}" title="${cap(spec.grips[i].label)} ${spec.grips[i].name}">${spec.grips[i].name}</button>`).join('')}</div>`)
        .join('')}</div>`;
    })
    .join('');
  const stickers = model.stickerCount ? ` · ${model.stickerCount} stickers` : '';
  const { recipe } = spec;
  const tag = spec.jumbles ? (spec.lead.length ? 'Lines up, algorithms, jumbling' : 'Algorithms, then jumbling') : spec.lead.length ? 'Lines up, then turns' : recipe?.algorithms ? 'Algorithms, then jumbling' : recipe?.stages?.some((s) => s.align) ? 'Lines up, then turns' : recipe ? 'In stages' : 'Random turns';
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.solid}<span>${spec.kind}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${spec.meta} · ${model.outside.length} pieces${stickers}</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(tag)}

  <section class="card" aria-labelledby="h-turn">
    ${
      spec.jumbles
        ? `<div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn mode">
        <button type="button" data-mode="full" title="Whole turns">Full</button>
        <button type="button" class="is-on" data-mode="jumble" title="Each turn goes to the next stop">Jumble</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote">${MODE_NOTES.jumble}</p>`
        : '<h2 id="h-turn" class="eyebrow">Turn</h2>'
    }
    ${groups}
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click a piece to turn its part clockwise, Shift-click or right-click for anticlockwise.
      Drag to rotate, pinch to zoom.</p>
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${spec.example}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">${legend(model)}</p>
  </section>

  <section class="card" aria-labelledby="h-view">
    <h2 id="h-view" class="eyebrow">View</h2>
    <div class="seg" role="group" aria-label="Camera">
      <button type="button" class="is-on" data-view="corner">Corner</button>
      <button type="button" data-view="face">Face-on</button>
      <button type="button" data-view="edge">Edge</button>
    </div>
    <label class="switch">
      <input type="checkbox" data-ref="labels" />
      <span class="switch__track" aria-hidden="true"></span>
      <span>Show names</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <footer class="about">${spec.about}</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createPanel(host: HTMLElement, model: Model, h: PanelHandlers): Panel {
  host.innerHTML = template(model);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const all = (selector: string) => [...host.querySelectorAll<HTMLButtonElement>(selector)];

  const statusEl = ref('status');
  const scrambleBox = createScrambleBox(host);
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;
  const gripButtons = all('[data-grip]');
  const { grips } = model.spec;
  const plain = grips.flatMap((g, i) => (g.odd ? [] : [i]));

  const setMode = (on: boolean) => {
    all('[data-mode]').forEach((b) => b.classList.toggle('is-on', (b.dataset.mode === 'jumble') === on));
    ref('modeNote').textContent = MODE_NOTES[on ? 'jumble' : 'full'];
    h.onStops(on);
  };
  all('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode === 'jumble')));

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  gripButtons.forEach((b) => {
    const grip = Number(b.dataset.grip);
    markAxis(b, model.spec.grips[grip].axis);
    b.addEventListener('click', (e) => h.onGrip(grip, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onGrip(grip, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverGrip(grip));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverGrip(null));
  });

  const actions: Record<string, () => void> = { scramble: h.onScramble, reset: h.onReset, undo: h.onUndo, redo: h.onRedo };
  all('[data-action]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.action!]()));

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
    setView,
    progress(share) {
      statusEl.textContent = `Building the pieces… ${Math.round(100 * share)}%`;
    },
    flash(message) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-flash');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-flash');
        statusEl.textContent = statusText;
      }, 1800);
    },
    update(r) {
      const n = r.moves.length;
      const turnable = plain.filter((g) => r.free.has(g)).length;
      const can = turnable < plain.length ? ` · ${turnable}/${plain.length} can turn` : '';
      statusText = r.loading ? 'Building the pieces…' : r.solved ? `Solved${can}` : `${r.inShape ? 'Scrambled' : 'Shape-shifted'}${can}`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;
      gripButtons.forEach((b) => {
        const stuck = (anticlockwise: boolean) => !r.loading && !(r.free.has(Number(b.dataset.grip)) && r.open(Number(b.dataset.grip), anticlockwise));
        markBlocked(b, stuck(false), stuck(true));
      });
      undoBtn.disabled = r.loading || !r.canUndo;
      redoBtn.disabled = r.loading || !r.canRedo;
      scrambleBox.show(r.scramble);
      count.textContent = String(n);
      const done = r.moves.map((m) => `<span class="history__move">${pretty(m.name)}</span>`);
      const undone = r.redoable.map((m) => `<span class="history__move is-undone">${pretty(m.name)}</span>`);
      history.innerHTML = [...done, ...undone].join(' ') || '<span class="history__empty">No moves yet</span>';
    },
  };
}
