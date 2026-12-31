import { markAxis } from '../../ui/turnButtons';
import { DISCLAIMER_HTML } from '../../ui/credits';
import { createScrambleBox, scrambleCard } from '../../ui/scrambleBox';
import type { CuboidRule, CuboidSpec } from '../catalog';
import type { AxisId, FaceId } from '../geometry';
import type { CuboidModel } from '../model';
import type { CuboidMoveCatalog } from '../moves';
import { formatMove } from '../notation';
import type { CuboidMove, CuboidReport } from '../state';

export type TurnStepMode = 'quarter' | 'half';
export type CuboidView = 'corner' | 'face' | 'edge';

export interface CuboidPanelHandlers {
  onMode(mode: TurnStepMode): void;
  onMoveButton(token: string, alternate: boolean): void;
  onHoverMove(token: string | null): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: CuboidView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

const OUTWARDS: Readonly<Record<FaceId, readonly [number, number, number]>> = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };

export interface CuboidPanelView {
  readonly model: CuboidModel;
  readonly catalog: CuboidMoveCatalog;
  readonly mode: TurnStepMode;
  readonly moves: readonly CuboidMove[];
  readonly redoable: readonly CuboidMove[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly scrambleTag: string;
  readonly report: CuboidReport;
}

export interface CuboidPanel {
  setModel(model: CuboidModel, catalog: CuboidMoveCatalog): void;
  update(view: CuboidPanelView): void;
  /** One more move of the listed scramble has been played. */
  scrambleStep(): void;
  setView(view: CuboidView): void;
  flash(message: string): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cuboid: svg(
    '<path d="M12 2 20 6.2v11.6L12 22l-8-4.2V6.2Z"/><path d="M4.2 6.4 12 10.6l7.8-4.2M12 10.6V22"/><path d="M4.2 10.2 12 14.4l7.8-4.2"/>',
  ),
  shuffle: svg(
    '<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>',
  ),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const RULE_META: Readonly<Record<CuboidRule, string>> = {
  domino: 'non-shapeshifting',
  tower: 'shape-shifting',
  brick: 'shape-shifting brick',
  extended: 'extended · straddle bandaging',
};

const AXIS_LABEL: Readonly<Record<AxisId, string>> = {
  Y: 'Top – Bottom',
  X: 'Left – Right',
  Z: 'Front – Back',
};

function circleLabel(spec: CuboidSpec): string {
  const { style, faces } = spec.circles!;
  const n = Object.keys(faces).length;
  const circles = `${n} circle${n === 1 ? '' : 's'}`;
  if (style === 'locked') return `${circles}, type ${Object.values(faces).join(' and ')}`;
  return style === 'free' ? `${circles}, each turns alone` : circles;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function template(): string {
  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cuboid}<span data-ref="designer"></span></p>
    <h1 class="brand__title brand__title--cuboid" data-ref="title"></h1>
    <p class="brand__meta" data-ref="meta"></p>
  </header>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  ${scrambleCard('legal')}

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Turn angle" data-ref="modeSeg">
        <button type="button" data-mode="quarter" title="Click = 90° CW, Shift-click / right-click = 90° CCW">90°</button>
        <button type="button" data-mode="half" title="Each turn is a 180° half-turn (M)">180°</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div data-ref="sliceHost"></div>
    <p class="status" data-ref="status" role="status"></p>
    <details class="help"><summary>Mouse, touch and keys</summary>
      <p class="hint">Drag to orbit, pinch/scroll to zoom, click any face to turn it (Shift-click or right-click for ′).
      Keys <kbd>U</kbd> <kbd>D</kbd> <kbd>R</kbd> <kbd>L</kbd> <kbd>F</kbd> <kbd>B</kbd>,
      <kbd>M</kbd> 90°/180°, <kbd>[</kbd> <kbd>]</kbd> prev/next cuboid, <kbd>/</kbd> puzzle library.</p>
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
    <label id="h-alg" class="field-label" for="cuboid-alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="cuboid-alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" />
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

export function createCuboidPanel(host: HTMLElement, h: CuboidPanelHandlers): CuboidPanel {
  host.innerHTML = template();
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;

  const designerEl = ref('designer');
  const titleEl = ref('title');
  const metaEl = ref('meta');
  const summaryEl = ref('summary');
  const modeNote = ref('modeNote');
  const sliceHost = ref('sliceHost');
  const status = ref('status');
  const scrambleBox = createScrambleBox(host);
  const scrambleTag = ref('scrambleTag');
  const algForm = ref<HTMLFormElement>('algForm');
  const alg = ref<HTMLInputElement>('alg');
  const algError = ref('algError');
  const algHint = ref('algHint');
  const count = ref('count');
  const history = ref('history');
  const undoBtn = host.querySelector<HTMLButtonElement>('[data-action="undo"]')!;
  const redoBtn = host.querySelector<HTMLButtonElement>('[data-action="redo"]')!;

  let flashTimer = 0;
  let lastStatus = '';
  let currentButtons: HTMLButtonElement[] = [];

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as TurnStepMode)),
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
    b.addEventListener('click', () => h.onView(b.dataset.view as CuboidView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) =>
    h.onLabels((e.target as HTMLInputElement).checked),
  );
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: CuboidView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  function setModel(model: CuboidModel, catalog: CuboidMoveCatalog): void {
    const spec = model.spec;

    designerEl.textContent = spec.designer;
    titleEl.textContent = spec.name;
    const ruleLabel = spec.circles
      ? circleLabel(spec)
      : spec.framed
      ? 'framed stickers'
      : spec.capFaces
      ? `${spec.capFaces.length}-cap extension`
      : spec.splitStyle === 'roadblock-v1' || spec.splitStyle === 'roadblock-v2'
        ? 'roadblock bandaged'
        : spec.splitStyle === 'split-centers-9'
          ? 'split-center bandaged'
          : spec.splitStyle === 'rotated-mid-3'
            ? spec.shiftY
              ? 'shifted · rotated mid'
              : 'rotated middle'
            : spec.shiftY
              ? 'center-shifted'
              : RULE_META[spec.rule];
    metaEl.textContent = `${spec.dimsLabel} · ${model.pieces.length} pieces · ${model.totalStickers} stickers${spec.circles?.innerStickers ? ' and more inside' : ''} · ${ruleLabel}`;
    summaryEl.textContent = spec.summary;

    alg.placeholder = spec.exampleAlg ?? 'R2 U R2';
    alg.value = '';
    algError.hidden = true;
    alg.classList.remove('is-invalid');
    // The big cubes have up to 60 slices: name the first and last of each side.
    const tokensPreview = spec.shape
      ? (['Y', 'X', 'Z'] as const)
          .flatMap((axis) => [1, -1].map((side) => catalog.byAxis[axis].filter((s) => s.side === side)))
          .map((list) => list.slice().sort((a, b) => a.depth - b.depth))
          .map((list) => `${list[0].token} ${list[1].token} … ${list[list.length - 1].token}`)
          .join(', ')
      : catalog.primary.map((s) => (s.quarterAllowed ? s.token : `${s.token}2`)).join(' ');
    const extra = spec.circles?.style === 'free'
      ? ' <code>Fo</code> turns the F circle alone.'
      : catalog.primary.some((s) => s.beyond)
        ? ` <code>${catalog.primary.find((s) => s.beyond)!.token}</code> turns what a half turn has made stick out there.`
        : '';
    algHint.innerHTML = `Valid slices: <code>${esc(tokensPreview)}</code>. Supports <code>'</code>, <code>2</code>, and <code>( ... )n</code>.${extra}`;

    // Rebuild axis slice buttons cleanly for this cuboid.
    const groupsHtml: string[] = [];
    for (const axis of ['Y', 'X', 'Z'] as const) {
      const list = catalog.byAxis[axis];
      if (list.length === 0) continue;
      const nLayers = model.cuts[axis].length + 1;
      const q = model.quarterAllowed[axis];
      const cols =
        list.length <= 2
          ? 2
          : list.length <= 4
            ? 4
            : list.length === 5
              ? 5
              : list.length === 6
                ? 6
                : list.length === 10
                  ? 5
                  : list.length === 12
                    ? 6
                    : 4;
      groupsHtml.push(`
        <div class="slice-group">
          <div class="slice-group__head">
            <span class="edge-row__label">${AXIS_LABEL[axis]} (${nLayers} layers)</span>
            <span class="tag${q ? '' : ' tag--muted'}">${q ? '90° / 180°' : '180° only'}</span>
          </div>
          ${(list.length > 12 ? [1, -1].map((side) => list.filter((s) => s.side === side)) : [list])
            .map((part) => `<div class="face-grid cuboid-slice-grid" style="grid-template-columns: repeat(${list.length > 12 ? Math.ceil(part.length / 2) : cols}, minmax(0, 1fr))">
            ${part
              .map(
                (sl) =>
                  `<button type="button" class="mv mv--slice" data-token="${sl.token}" data-quarter="${sl.quarterAllowed ? '1' : '0'}">${sl.quarterAllowed ? sl.token : `${sl.token}2`}</button>`,
              )
              .join('')}
          </div>`)
            .join('')}
        </div>
      `);
    }
    sliceHost.innerHTML = groupsHtml.join('');

    currentButtons = Array.from(sliceHost.querySelectorAll<HTMLButtonElement>('[data-token]'));
    for (const b of currentButtons) {
      const token = b.dataset.token!;
      markAxis(b, OUTWARDS[catalog.byToken.get(token)!.face]);
      b.addEventListener('click', (e) => h.onMoveButton(token, e.shiftKey));
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        h.onMoveButton(token, true);
      });
      b.addEventListener('pointerenter', () => h.onHoverMove(token));
      b.addEventListener('pointerleave', () => h.onHoverMove(null));
      b.addEventListener('focus', () => h.onHoverMove(token));
      b.addEventListener('blur', () => h.onHoverMove(null));
    }
  }

  const statusText = (r: CuboidReport): string => {
    if (r.solved) return 'Solved ✓';
    const bCount = r.bandagedTokens.length;
    if (r.shapeShifted) {
      return bCount > 0
        ? `Shape-shifted · ${bCount} cut${bCount === 1 ? '' : 's'} bandaged (${r.bandagedTokens.slice(0, 4).join(', ')}${bCount > 4 ? '…' : ''})`
        : 'Shape-shifted · all cuts free';
    }
    return bCount > 0
      ? `Cuboid shape · ${bCount} cut${bCount === 1 ? '' : 's'} bandaged`
      : 'Cuboid shape ✓ · all cuts free';
  };

  return {
    scrambleStep: scrambleBox.step,
    setModel,
    setView,
    flash(message: string) {
      window.clearTimeout(flashTimer);
      status.textContent = message;
      status.classList.add('is-alert');
      flashTimer = window.setTimeout(() => {
        status.textContent = lastStatus;
        status.classList.remove('is-alert');
      }, 2800);
    },
    update(v: CuboidPanelView) {
      const hasAnyQuarter = v.catalog.primary.some((s) => s.quarterAllowed);
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => {
        const isOn = hasAnyQuarter ? b.dataset.mode === v.mode : b.dataset.mode === 'half';
        b.classList.toggle('is-on', isOn);
        b.disabled = !hasAnyQuarter && b.dataset.mode === 'quarter';
      });
      modeNote.textContent = !hasAnyQuarter
        ? 'Every axis on this cuboid turns 180° only.'
        : v.mode === 'quarter'
          ? 'Click any 90°-capable slice for 90° CW (Shift-click / right-click for ′). 180°-only slices always turn 180°.'
          : '180° half-turn mode active for all slices.';

      const bandagedSet = new Set(v.report.bandagedTokens);
      for (const b of currentButtons) {
        const token = b.dataset.token!;
        const q = b.dataset.quarter === '1';
        const sl = v.catalog.byToken.get(token);
        const idle = !!sl?.beyond && v.report.idleTokens.includes(token);
        const blocked = bandagedSet.has(token);
        const suf = !q || v.mode === 'half' ? '2' : '';
        b.classList.toggle('is-idle', idle);
        b.textContent = `${token}${suf}`;
        b.classList.toggle('is-blocked', blocked || idle);
        b.title = idle
          ? `${token}: nothing sticks out there now`
          : blocked
          ? `${token} — currently bandaged`
          : `${token}${suf} — ${sl?.label ?? token}${q ? '' : ' (180° only)'}`;
      }

      lastStatus = statusText(v.report);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', v.report.solved || (!v.report.shapeShifted && v.report.bandagedTokens.length === 0));

      undoBtn.disabled = !v.canUndo;
      redoBtn.disabled = !v.canRedo;
      scrambleBox.show(v.scramble);
      scrambleTag.textContent = v.scrambleTag;

      count.textContent = String(v.moves.length);
      history.replaceChildren(
        ...v.moves.map((m) => chip(formatMove(m), false)),
        ...v.redoable.map((m) => chip(formatMove(m), true)),
      );
      if (v.moves.length + v.redoable.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'history__empty';
        empty.textContent = `No moves yet. Try clicking any face or Scramble!`;
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text.replace("'", '′');
  return el;
}
