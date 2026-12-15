import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { type MixupVariant, VARIANT_INFO } from '../config';
import {
  CIRCLES,
  CORNERS,
  type CircleName,
  type CornerName,
  type TurnName,
  isCircleTurn,
} from '../geometry';
import { type AppliedTurn, examplesFor } from '../notation';
import type { Mixup1TurnMode } from '../render/picking';

export type Mixup1View = 'corner' | 'face' | 'edge';

export interface Mixup1PanelHandlers {
  onMode(mode: Mixup1TurnMode): void;
  onTurnButton(turn: TurnName, degrees: number, alternate: boolean): void;
  onHoverTurn(turn: TurnName | null, degrees?: number): void;
  onExample(alg: string): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: Mixup1View): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface Mixup1Status {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly cubeShape: boolean;
  readonly skewbAligned: boolean;
  readonly protrudingSectors: number;
  readonly activeCorner: CornerName | null;
  readonly alignedCircles: readonly CircleName[];
  readonly unsolvedHalves: number;
  readonly blockedSkewb: readonly CornerName[];
}

export interface Mixup1PanelView {
  readonly mode: Mixup1TurnMode;
  readonly moves: readonly AppliedTurn[];
  readonly redoable: readonly AppliedTurn[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly status: Mixup1Status;
}

export interface Mixup1Panel {
  update(view: Mixup1PanelView): void;
  setPlayed(count: number): void;
  setView(view: Mixup1View): void;
  flash(message: string): void;
  clearFlash(): void;
}

const svg = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  cube: svg('<path d="M12 2.8 20.5 7.5v9L12 21.2 3.5 16.5v-9Z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/>'),
  shuffle: svg('<path d="M3 17h2.2c1.3 0 2.5-.6 3.2-1.7l5.2-7.6c.7-1.1 1.9-1.7 3.2-1.7H21"/><path d="m18 3 3 3-3 3"/><path d="M3 7h2.6c1.2 0 2.3.5 3 1.4"/><path d="M21 17h-4.4c-1.2 0-2.3-.5-3-1.4"/><path d="m18 14 3 3-3 3"/>'),
  reset: svg('<path d="M20 11.5A8 8 0 1 1 17.7 6"/><path d="M20.5 3.5V8H16"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
};

const skewbBtn = (t: CornerName, deg: number) =>
  `<button type="button" class="mv mv--edge" data-turn="${t}" data-deg="${deg}" title="${t} ${deg}°">${deg === 60 ? `${t}+` : t}</button>`;

const circleBtn = (c: CircleName, deg: number) =>
  `<button type="button" class="mv mv--edge" data-turn="${c}" data-deg="${deg}" title="Turn circle ${c} ${deg}°">${c}</button>`;

const skewbRow = (label: string, corners: readonly CornerName[], deg: number) =>
  `<div class="edge-row"><span class="edge-row__label">${label}</span>${corners.map((c) => skewbBtn(c, deg)).join('')}</div>`;

const circleRow = (label: string, circles: readonly CircleName[], deg: number) =>
  `<div class="edge-row"><span class="edge-row__label">${label}</span>${circles.map((c) => circleBtn(c, deg)).join('')}</div>`;

const SKEWB_TOP = CORNERS.slice(0, 4).map((c) => c.name);
const SKEWB_BOT = CORNERS.slice(4, 8).map((c) => c.name);

function buildTemplate(variant: MixupVariant): string {
  const info = VARIANT_INFO[variant];
  const examples = examplesFor(variant);
  const moyuLink = creditLink('MoYu MFJS', info.cubicleUrl);
  const cDeg = info.circleStepDeg;
  const totalSectors = 24 * info.slices;
  const sectorWord = variant === 1 ? 'half-circles' : variant === 2 ? 'quarter-circles' : '60° sectors';
  const circleNotation =
    variant === 1
      ? '<code>UB</code> = 180° circle flip'
      : variant === 2
        ? "<code>UB</code> / <code>UB'</code> / <code>UB2</code> = ±90° / 180° circle turn"
        : "<code>UB</code> / <code>UB'</code> / <code>UB2</code> / <code>UB3</code> = ±60° / ±120° / 180° circle turn";
  const exampleButtons = examples
    .map(
      (ex, idx) =>
        `<button type="button" class="mv" data-example="${idx}" title="${ex.name}" style="flex:0 0 auto;height:auto;min-width:0;padding:4px 9px;font-size:11px">${ex.name.split(' (')[0]}</button>`,
    )
    .join('');

  return /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${moyuLink} · Skewb Mixup (2021)</span></p>
    <h1 class="brand__title">${info.name}</h1>
    <p class="brand__meta">${info.sizeMm} mm · ${info.movingPieces} pieces · ${info.stickers} facelets (${info.stickersPerFace} per face)</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Click mode">
        <button type="button" data-mode="auto" title="Auto: corners = 120°, sectors = 60° Skewb (or ${cDeg}° circle when skewed)">Auto</button>
        <button type="button" data-mode="skewb" title="Always turn Skewb axes 120°">120°</button>
        <button type="button" data-mode="half" title="Turn Skewb axes 60° or turn aligned circles ${cDeg}°">60°</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">
      ${skewbRow('120° U', SKEWB_TOP, 120)}
      ${skewbRow('120° D', SKEWB_BOT, 120)}
      ${skewbRow('60° U', SKEWB_TOP, 60)}
      ${skewbRow('60° D', SKEWB_BOT, 60)}
      ${circleRow('Circ U', CIRCLES.slice(0, 4), cDeg)}
      ${circleRow('Circ D', CIRCLES.slice(4, 8), cDeg)}
      ${circleRow('Circ M', CIRCLES.slice(8, 12), cDeg)}
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. In <b>Auto</b> mode, click any corner/center for a
      <b>120° Skewb</b> turn, or click a circle sector to skew <b>60°</b> and pair 3 circles, then click any aligned
      circle to turn it <b>${cDeg}°</b>; Shift-click or right-click reverses direction. Keys <kbd>1</kbd>–<kbd>8</kbd> turn
      corners, <kbd>M</kbd> cycles click mode.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">Skewb 120° · 60° + ${cDeg}° circle turns</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="UFR+60 UB UFR-60" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">${exampleButtons}</div>
    <p class="hint hint--tight"><code>UFR</code> / <code>UFR'</code> = 120° Skewb, <code>UFR+60</code> / <code>UFR-60</code> =
      60° Skewb, ${circleNotation} when skewed. Supports <code>(seq)n</code> and commutators <code>[A, B]</code>.</p>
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
      <span>Show turn labels</span>
    </label>
    <label class="range"><span>Speed</span><input type="range" data-ref="speed" min="0.4" max="2.5" step="0.1" value="1" /></label>
  </section>

  <section class="card" aria-labelledby="h-mech">
    <h2 id="h-mech" class="eyebrow">How it turns &amp; scrambles</h2>
    <p class="hint hint--tight"><b>60° Circle Mixup:</b> Turning any Skewb cut ±60° aligns three pairs of center inserts
      along that Skewb plane into three complete circles. Each circle turns in <b>${cDeg}°</b> steps${variant > 1 ? ', allowing shape-shifting wings to protrude out of the cube faces even after closing the Skewb cut' : ' to swap half-circles between adjacent faces'}.</p>
    <p class="hint hint--tight"><b>Scramble strategy:</b> ${
      variant === 1
        ? `Alternates ±120° Skewb turns with 60° Skewb → 1–2 circle turns → 60° close cycles, mixing all ${totalSectors} ${sectorWord}, 6 centers, and 8 corners.`
        : `Two-stage scramble: first alternates ±120° Skewb turns with wing-passing sector-splitting algorithms (60° open → circle turns → 60° close) to mix all ${totalSectors} ${sectorWord} across halves, then runs a final shape-shifting phase of ±${cDeg}°${variant === 3 ? '/±120°' : ''} wing turns and ±120° Skewb turns so protruding wings move into different orbits.`
    }</p>
  </section>

  <footer class="about">A jumbling${variant > 1 ? ' and shape-shifting' : ''} Skewb variant with ${info.slices === 1 ? '4 semicircular inserts' : `${4 * info.slices} ${sectorWord}`} embedded along the Skewb cuts of every face center (${info.movingPieces} stickered pieces).</footer>
  ${DISCLAIMER_HTML}
`;
}

export function createMixup1Panel(host: HTMLElement, h: Mixup1PanelHandlers, variant: MixupVariant = 1): Mixup1Panel {
  const info = VARIANT_INFO[variant];
  const examples = examplesFor(variant);
  const cDeg = info.circleStepDeg;
  const totalSectors = 24 * info.slices;
  const sectorLabel = variant === 1 ? 'half-circles' : variant === 2 ? 'quarter-circles' : 'sectors';

  host.innerHTML = buildTemplate(variant);
  const ref = <T extends HTMLElement>(name: string) => host.querySelector<T>(`[data-ref="${name}"]`)!;
  const status = ref('status');
  const modeNote = ref('modeNote');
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

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as Mixup1TurnMode)),
  );
  host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
    const turn = b.dataset.turn as TurnName;
    const deg = Number(b.dataset.deg || '120');
    b.addEventListener('click', (e) => h.onTurnButton(turn, deg, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurnButton(turn, deg, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverTurn(turn, deg));
    b.addEventListener('pointerleave', () => h.onHoverTurn(null));
    b.addEventListener('focus', () => h.onHoverTurn(turn, deg));
    b.addEventListener('blur', () => h.onHoverTurn(null));
  });

  host.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((b) =>
    b.addEventListener('click', () => {
      const ex = examples[Number(b.dataset.example)];
      if (ex) h.onExample(ex.text);
    }),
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
    b.addEventListener('click', () => h.onView(b.dataset.view as Mixup1View)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: Mixup1View) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (s: Mixup1Status): string => {
    if (s.loading) return `Building the ${info.movingPieces} pieces…`;
    if (s.solved) return `Solved ✓ · 0/${totalSectors} ${sectorLabel} swapped`;
    if (s.skewbAligned) {
      const shapeTag = s.cubeShape ? 'Cube shape ✓' : `Shape-shifted (${s.protrudingSectors} wing${s.protrudingSectors === 1 ? '' : 's'})`;
      return `${shapeTag} · ${s.unsolvedHalves}/${totalSectors} ${sectorLabel} off home`;
    }
    return `Skewed 60° (${s.activeCorner}) · circles open: ${s.alignedCircles.join(', ')}`;
  };

  const paint = () => spans.forEach((s, i) => (s.style.opacity = i < played ? '1' : '0.35'));

  return {
    setView,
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
    clearFlash() {
      if (!status.classList.contains('is-alert')) return;
      window.clearTimeout(flashTimer);
      status.classList.remove('is-alert');
      status.textContent = lastStatus;
    },
    update(v: Mixup1PanelView) {
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
        b.classList.toggle('is-on', b.dataset.mode === v.mode),
      );
      modeNote.textContent =
        v.mode === 'auto'
          ? `Auto: click corner/center = 120° Skewb; click sector = 60° skew (or ${cDeg}° circle turn when skewed).`
          : v.mode === 'skewb'
            ? '120° Skewb: clicking always turns that Skewb half 120° CW (Shift/right-click: CCW).'
            : `60° / Circle: clicking turns a Skewb cut 60°, or turns an aligned circle ${cDeg}°.`;

      const blocked = new Set<CornerName>(v.status.blockedSkewb);
      const openCircles = new Set<CircleName>(v.status.alignedCircles);
      host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
        const t = b.dataset.turn as TurnName;
        const deg = Number(b.dataset.deg || '120');
        if (isCircleTurn(t)) {
          const isOpen = openCircles.has(t);
          b.classList.toggle('is-blocked', !isOpen);
          b.classList.toggle('is-on', isOpen);
          b.title = isOpen ? `Turn circle ${t} ${cDeg}°` : `${t} blocked: skew a Skewb cut 60° to align`;
        } else {
          const isBlocked = blocked.has(t) || (deg === 60 && v.status.activeCorner !== null && v.status.activeCorner !== t);
          b.classList.toggle('is-blocked', isBlocked);
          b.classList.toggle('is-on', deg === 60 && v.status.activeCorner === t);
          b.title = `${t} ${deg}°${isBlocked ? ' (blocked)' : ''}`;
        }
      });

      lastStatus = statusText(v.status);
      if (!status.classList.contains('is-alert')) status.textContent = lastStatus;
      status.classList.toggle('is-good', !v.status.loading && (v.status.solved || v.status.cubeShape));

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
        empty.textContent = 'No moves yet. Click a sector to skew 60°, or pick an example above.';
        history.append(empty);
      }
      history.scrollTop = history.scrollHeight;
    },
  };
}

function chip(text: string, redo: boolean): HTMLElement {
  const el = document.createElement('span');
  el.className = redo ? 'chip chip--redo' : 'chip';
  el.textContent = text;
  return el;
}
