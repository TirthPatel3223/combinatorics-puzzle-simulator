import type { Vec3 } from '../../puzzle/vec';
import { markAxis, markBlocked } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import type { Model } from '../model';
import { degreesOf, stepsOf } from '../state';

export type View = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  /** The grips that can turn. */
  readonly free: ReadonlySet<number>;
  /** The line a part turns about; it moves along with the puzzle that the part belongs to. */
  readonly lineOf: (grip: number) => { readonly axis: Vec3; readonly centre?: Vec3 };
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
  onMode(second: boolean): void;
  onPattern(id: string): void;
}

/** Ready patterns to choose from, for a kit. */
export interface PatternChoice {
  readonly list: readonly { readonly id: string; readonly label: string }[];
  readonly now: string;
}

export interface Panel {
  update(report: PanelReport): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: View): void;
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
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function legend(model: Model): string {
  const { grips, oneWay } = model.spec;
  const code = (t: string) => `<code>${t}</code>`;
  const parts: string[] = [];
  const kinds = new Map<string, number[]>();
  grips.forEach((g, i) => {
    const k = `${g.degrees} ${!!g.angles} ${!!g.quiet}`;
    kinds.set(k, [...(kinds.get(k) ?? []), i]);
  });
  for (const own of kinds.values()) {
    const g = grips[own[0]];
    const names = own.length > 4 ? `${own.slice(0, 2).map((i) => code(grips[i].name)).join(', ')} …` : own.map((i) => code(grips[i].name)).join(' ');
    const half = g.click ?? 1;
    parts.push(g.angles
      ? `${names} go to the next stop: ${[1, 2, half].map((k) => `${code(`${g.name}${k > 1 ? k : ''}`)} ${Math.round(degreesOf(g, k))}°`).join(', ')}.`
      : `${names} = ${g.degrees}°${g.degrees < 180 ? ' clockwise' : ''}${g.quiet ? ', one by itself' : ''}.`);
  }
  if (oneWay) parts.push(stepsOf(grips[0]) > 3 ? `${code(`${grips[0].name}2`)} and ${code(`${grips[0].name}3`)} go on the same way round.` : `${code(`${grips[0].name}2`)} goes on the same way round.`);
  parts.push(`${code("'")} = anticlockwise. ${code('(…)3')} repeats.`);
  return parts.join(' ');
}

/** The two things a click can do, when there are two. */
export function modesOf(model: Model): readonly [string, string] | null {
  const { spins, grips } = model.spec;
  if (spins === 'Pieces') return ['Layers', 'Single pieces'];
  return grips.some((g) => g.angles) ? ['Full turns', 'Next stop'] : null;
}

function template(model: Model, patterns: PatternChoice | null): string {
  const { spec } = model;
  const shown = spec.grips.filter((g) => !g.quiet);
  const groups = [...new Set(shown.map((g) => g.group))]
    .map((group) => {
      const own = spec.grips.flatMap((g, i) => (g.group === group && !g.quiet ? [i] : []));
      const rows: number[][] = [];
      for (let i = 0; i < own.length; i += own.length > 6 ? 4 : 6) rows.push(own.slice(i, i + (own.length > 6 ? 4 : 6)));
      return `<p class="field-label">${group}</p><div class="shape-grid">${rows
        .map((r) => `<div class="shape-row">${r.map((i) => `<button type="button" class="mv mv--edge" data-grip="${i}" title="${cap(spec.grips[i].label)} ${spec.grips[i].name}">${spec.grips[i].name}</button>`).join('')}</div>`)
        .join('')}</div>`;
    })
    .join('');
  const stickers = model.stickerCount ? ` · ${model.stickerCount} stickers` : '';
  const tag = spec.scramble.algorithms?.length ? 'Algorithms, then turns' : 'Random turns';
  const modes = modesOf(model);
  const mode = modes
    ? `<p class="field-label">A click makes</p><div class="seg" role="group" aria-label="What a click does"><button type="button" class="is-on" data-mode="0">${modes[0]}</button><button type="button" data-mode="1">${modes[1]}</button></div>`
    : '';
  const pattern = patterns
    ? `<section class="card" aria-labelledby="h-pattern"><h2 id="h-pattern" class="eyebrow">Pattern</h2><div class="shape-grid">${[patterns.list.slice(0, 3), patterns.list.slice(3)]
        .map((row) => `<div class="shape-row">${row.map((p) => `<button type="button" class="mv mv--edge${p.id === patterns.now ? ' is-on' : ''}" data-pattern="${p.id}" aria-pressed="${p.id === patterns.now}">${p.label}</button>`).join('')}</div>`)
        .join('')}</div></section>`
    : '';
  const count = model.visible;
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.solid}<span>${spec.kind}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${spec.meta} · ${count} pieces${stickers}</p>
  </header>

  ${pattern}
  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(tag)}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    ${mode}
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

export function createPanel(host: HTMLElement, model: Model, h: PanelHandlers, patterns: PatternChoice | null = null): Panel {
  host.innerHTML = template(model, patterns);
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
  const plain = grips.flatMap((g, i) => (g.quiet ? [] : [i]));

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';

  gripButtons.forEach((b) => {
    const grip = Number(b.dataset.grip);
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
  all('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    all('[data-mode]').forEach((o) => o.classList.toggle('is-on', o === b));
    h.onMode(b.dataset.mode === '1');
  }));
  all('[data-pattern]').forEach((b) => b.addEventListener('click', () => h.onPattern(b.dataset.pattern!)));
  const labels = ref<HTMLInputElement>('labels');
  labels.addEventListener('change', () => h.onLabels(labels.checked));
  const speed = ref<HTMLInputElement>('speed');
  speed.addEventListener('input', () => h.onSpeed(parseFloat(speed.value)));

  return {
    scrambleStep: scrambleBox.step,
    setView,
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
      statusText = r.loading ? 'Building the pieces…' : r.solved ? `Solved${can}` : `Scrambled${can}`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;
      gripButtons.forEach((b) => {
        const line = r.lineOf(Number(b.dataset.grip));
        markAxis(b, line.axis, line.centre);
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
