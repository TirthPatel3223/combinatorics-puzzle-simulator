import { markBlocked } from '../../ui/turnButtons';
import { dot, type Vec3 } from '../../puzzle/vec';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import type { Model } from '../model';
import { parseSequence, resolveMove } from '../notation';
import type { Family } from '../spec';
import { grip, State, stepsIn } from '../state';

/** Two axes side by side for the example `a+ b a-`: the second and third if the solved puzzle allows it, else the first two that work. */
function jumbleExample(model: Model): [number, number] {
  const works = (a: number, b: number): boolean => {
    const s = State.solved(model);
    return parseSequence(model, `${model.axes[a].name}+ ${model.axes[b].name} ${model.axes[a].name}-`).every((move) => {
      const turn = resolveMove(s, move);
      return !!turn && s.apply(turn, false);
    }) && !s.isSolved();
  };
  if (works(1, 2)) return [1, 2];
  for (let a = 0; a < model.axes.length; a++) {
    const beside = model.axes.map((x, i) => ({ i, d: dot(x.a, model.axes[a].a) })).filter((x) => x.i !== a && x.d > 0);
    for (const { i } of beside.sort((p, q) => q.d - p.d)) if (works(a, i)) return [a, i];
  }
  return [1, 2];
}

export type View = 'corner' | 'face' | 'edge';

export interface PanelReport {
  readonly loading: boolean;
  readonly solved: boolean;
  readonly inShape: boolean;
  readonly outOfShape: number;
  /** The grips that can turn. */
  readonly free: ReadonlySet<number>;
  /** Whether a click on a grip that is free turns it that way round. */
  readonly open: (grip: number, anticlockwise: boolean) => boolean;
  readonly moves: readonly { readonly name: string }[];
  readonly redoable: readonly { readonly name: string }[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
}

export interface PanelHandlers {
  onAxis(axis: number, anticlockwise: boolean): void;
  onHoverAxis(axis: number | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: View): void;
  onLabels(on: boolean): void;
  /** A click turns to the next stop instead of a whole step. */
  onStops(on: boolean): void;
  onLayer(layer: number): void;
  onSpeed(factor: number): void;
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
  solid: svg('<path d="M12 2 21 7v10l-9 5-9-5V7Z"/><path d="M12 7 17 15.500H7Z"/><path d="M12 2v5M21 7l-9 0M3 7l9 0M21 17l-4-1.500M3 17l4-1.500M12 22l5-6.500M12 22 7 15.500"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const pretty = (move: string) => move.replace(/'/g, '′');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** One step of a family's own symmetry, in degrees to one decimal: a seventh of a turn is none too even. */
const stepDegrees = (f: Family): number => Math.round(3600 / Math.max(2, f.order)) / 10;

/** The axes of a family in rings from top to bottom, each from the front round to the right. */
function rings(model: Model, family: number): number[][] {
  const at = model.axes.flatMap((x, i) => (x.family === family ? [i] : []));
  const height = (i: number) => Math.round(model.axes[i].a[1] * 1e3);
  const round = (a: Vec3) => (Math.round((Math.atan2(a[0], a[2]) * 1800) / Math.PI) + 3600) % 3600;
  return [...new Set(at.map(height))]
    .sort((a, b) => b - a)
    .map((h) => at.filter((i) => height(i) === h).sort((a, b) => round(model.axes[a].a) - round(model.axes[b].a)));
}

function template(model: Model): string {
  const { spec } = model;
  const grids = spec.families
    .map((f, k) => {
      // The poles share the row of the ring beside them.
      const rows: number[][] = [];
      for (const r of rings(model, k)) {
        const last = rows[rows.length - 1];
        if (last && last.length + r.length <= 6 && (last.length === 1 || r.length === 1)) last.push(...r);
        else for (let i = 0; i < r.length; i += 6) rows.push(r.slice(i, i + (r.length === 10 ? 5 : 6)));
        if (r.length === 10) rows.splice(rows.length - 2, 2, r.slice(0, 5), r.slice(5));
      }
      const btns = rows
        .map((r) => {
          const y = r.reduce((s, i) => s + model.axes[i].a[1], 0) / r.length;
          const label = y > 0.75 ? 'Top' : y > 0.12 ? 'Upper' : y > -0.12 ? 'Middle' : y > -0.75 ? 'Lower' : 'Bottom';
          return `<div class="edge-row edge-row--faces${r.length < 6 ? ' edge-row--five' : ''}"><span class="edge-row__label">${label}</span>${r
            .map((i) => `<button type="button" class="mv mv--edge${model.axes[i].name.length > 5 ? ' mv--long' : ''}" data-axis="${i}" title="${cap(f.label)} ${model.axes[i].name}">${model.axes[i].name}</button>`)
            .join('')}</div>`;
        })
        .join('');
      const head = spec.families.length > 1 ? `<p class="field-label">${cap(f.plural)}</p>` : '';
      return `${head}<div class="edge-grid edge-grid--axes">${btns}</div>`;
    })
    .join('');
  const first = spec.families[0];
  const layers = model.layersOf(0) > 1
    ? `<div class="seg seg--sm seg--depth" role="group" aria-label="Layer">${(first.layerNames ?? (model.flowers ? ['Face', 'Flower alone'] : ['Outer layer', 'Inner layer']))
        .map((n, i) => `<button type="button" class="${i ? '' : 'is-on'}" data-layer="${i}" aria-pressed="${!i}">${n}</button>`)
        .join('')}</div>`
    : '';
  const degrees = [...new Set(spec.families.map(stepDegrees))].map((d) => `${d}°`).join(' or ');
  const steps = spec.jumbles
    ? `<div class="seg seg--sm seg--depth" role="group" aria-label="How far a click turns">
      <button type="button" class="is-on" data-stops="0" aria-pressed="true">${degrees}</button>
      <button type="button" data-stops="1" aria-pressed="false">Next stop</button>
    </div>`
    : '';
  const [a, b] = (spec.jumbles ? jumbleExample(model) : [1, 2]).map((i) => model.axes[i].name);
  const n = stepsIn(model, 1, 0);
  const examples = spec.jumbles ? `${a}+ ${b} ${a}-` : `(${a} ${b}${n > 2 ? "'" : ''}) X 3`;
  const whole = spec.families.map((f) => `<code>${model.axes.find((x) => x.family === spec.families.indexOf(f))!.name}</code> = ${stepDegrees(f)}° clockwise`).join(', ');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.solid}<span>${spec.kind}${spec.petals ? ' · parts that do not fit' : spec.jumbles ? ' · jumbling' : ''}</span></p>
    <h1 class="brand__title">${spec.name}</h1>
    <p class="brand__meta">${spec.meta} · ${model.visibleCount} pieces · ${spec.stickers ?? model.stickerCount} stickers</p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>${ICON.redo}</button>
  </div>

  ${scrambleCard(spec.jumbles && spec.scramble.jumble ? 'Mixing turns · jumbling walk' : spec.rings ? 'Pentagons lined up · edge turns' : spec.petals ? 'Neighbours lined up · any stop' : 'Random turns')}

  <section class="card" aria-labelledby="h-turn">
    <h2 id="h-turn" class="eyebrow">Turn</h2>
    ${layers}${steps}
    ${grids}
    <p class="status" data-ref="status" role="status">Building the pieces…</p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Click a piece to turn the ${first.label} it is nearest to clockwise, Shift-click or right-click for
      anticlockwise. Drag to rotate, pinch to zoom.</p>
    </details>
    ${spec.rings ? `<p class="hint">Six parts do not fit five edges: an edge turns only when a cut of both pentagons beside it lines up with it. “Next stop” turns a pentagon by ${360 / (spec.rings.order * 5)}°, to where the next one does.</p>` : ''}
    ${spec.petals ? `<p class="hint">${spec.petals.hint}</p>` : ''}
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
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="${examples}" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <p class="hint hint--tight">
      ${whole}, <code>'</code> = anticlockwise.
      ${spec.jumbles ? `<code>${a}+</code>/<code>${a}-</code> = to the next stop clockwise/anticlockwise, <code>${a}2+</code> = to the second.` : ''}
      ${first.cuts.length > 1 ? `<code>2${a}</code> = the ${(first.layerNames?.[1] ?? 'inner layer').toLowerCase()}.` : ''}
      ${model.flowers ? `<code>g${a}</code> = the flower on that face alone.` : ''}
      Brackets group, <code>(…) X 3</code> repeats.
    </p>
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
  const axisButtons = all('[data-axis]');
  const total = model.axes.reduce((n, x) => n + x.cuts.length, 0);

  let flashTimer = 0;
  let statusText = statusEl.textContent ?? '';
  let last: PanelReport | null = null;
  let layer = 0;

  const paintAxisButtons = () =>
    axisButtons.forEach((b) => {
      const axis = Number(b.dataset.axis);
      const l = Math.min(layer, model.layersOf(axis) - 1);
      const g = grip(axis, l);
      const stuck = (anticlockwise: boolean) => !!last && !last.loading && !model.isFlower(axis, l) && !(last.free.has(g) && last.open(g, anticlockwise));
      markBlocked(b, stuck(false), stuck(true));
    });
  axisButtons.forEach((b) => {
    const axis = Number(b.dataset.axis);
    b.addEventListener('click', (e) => h.onAxis(axis, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onAxis(axis, true);
    });
    for (const type of ['pointerenter', 'focus'] as const) b.addEventListener(type, () => h.onHoverAxis(axis));
    for (const type of ['pointerleave', 'blur'] as const) b.addEventListener(type, () => h.onHoverAxis(null));
  });

  const segment = (key: 'stops' | 'layer', change: (value: number) => void) => {
    const buttons = all(`[data-${key}]`);
    buttons.forEach((b) =>
      b.addEventListener('click', () => {
        buttons.forEach((o) => {
          o.classList.toggle('is-on', o === b);
          o.setAttribute('aria-pressed', String(o === b));
        });
        change(Number(b.dataset[key]));
        paintAxisButtons();
      }),
    );
  };
  segment('stops', (v) => h.onStops(v === 1));
  segment('layer', (v) => {
    layer = v;
    h.onLayer(v);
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
    flash(message) {
      window.clearTimeout(flashTimer);
      statusEl.textContent = message;
      statusEl.classList.add('is-flash');
      flashTimer = window.setTimeout(() => {
        statusEl.classList.remove('is-flash');
        statusEl.textContent = statusText;
      }, 1500);
    },
    update(r) {
      last = r;
      const n = r.moves.length;
      statusText = r.loading
        ? 'Building the pieces…'
        : r.solved
          ? 'Solved'
          : r.inShape
            ? `Scrambled${model.spec.rings || model.spec.petals ? ` · ${r.free.size}/${total} can turn` : model.spec.jumbles ? ' · in shape, everything can turn' : ''}`
            : `Shape-shifted (${r.outOfShape} pieces out) · ${r.free.size}/${total} can turn`;
      if (!statusEl.classList.contains('is-flash')) statusEl.textContent = statusText;
      paintAxisButtons();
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
