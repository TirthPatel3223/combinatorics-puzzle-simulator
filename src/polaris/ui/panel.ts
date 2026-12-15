import { DISCLAIMER_HTML, creditLink } from '../../ui/credits';
import { CORNERS, type CornerName, type LowerCornerName, type TurnName, isSkewbTurn } from '../geometry';
import { type AppliedTurn, EXAMPLES } from '../notation';
import type { PolarisTurnMode } from '../render/picking';

export type PolarisView = 'corner' | 'face' | 'edge';

export interface PolarisPanelHandlers {
  onMode(mode: PolarisTurnMode): void;
  onTurnButton(turn: TurnName, alternate: boolean): void;
  onHoverTurn(turn: TurnName | null): void;
  onSkewAll(unskew: boolean): void;
  onExample(alg: string): void;
  onScramble(): void;
  onReset(): void;
  onUndo(): void;
  onRedo(): void;
  onAlgorithm(text: string): string | null;
  onView(view: PolarisView): void;
  onLabels(on: boolean): void;
  onSpeed(factor: number): void;
}

export interface PolarisStatus {
  readonly loading?: boolean;
  readonly solved: boolean;
  readonly cubeShape: boolean;
  readonly skewbReady: boolean;
  readonly skewedCorners: number;
  readonly unsolvedEdges: number;
  readonly blockedSkewb: readonly CornerName[];
  readonly skewedSeats: readonly boolean[];
}

export interface PolarisPanelView {
  readonly mode: PolarisTurnMode;
  readonly moves: readonly AppliedTurn[];
  readonly redoable: readonly AppliedTurn[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly scramble: readonly string[] | null;
  readonly status: PolarisStatus;
}

export interface PolarisPanel {
  update(view: PolarisPanelView): void;
  setPlayed(count: number): void;
  setView(view: PolarisView): void;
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

const MOYU_LINK = creditLink('MoYu MFJS', 'https://www.thecubicle.com/products/moyu-meilong-polaris-cube');

const turnBtn = (t: TurnName) =>
  `<button type="button" class="mv mv--edge" data-turn="${t}" title="${t}">${t}</button>`;

const row = (label: string, turns: readonly TurnName[]) =>
  `<div class="edge-row"><span class="edge-row__label">${label}</span>${turns.map(turnBtn).join('')}</div>`;

const TWIST_TOP: readonly LowerCornerName[] = CORNERS.slice(0, 4).map((c) => c.twistName);
const TWIST_BOT: readonly LowerCornerName[] = CORNERS.slice(4, 8).map((c) => c.twistName);
const SKEWB_TOP: readonly CornerName[] = CORNERS.slice(0, 4).map((c) => c.name);
const SKEWB_BOT: readonly CornerName[] = CORNERS.slice(4, 8).map((c) => c.name);

const EXAMPLE_BUTTONS = EXAMPLES.map(
  (ex, idx) =>
    `<button type="button" class="mv" data-example="${idx}" title="${ex.name}" style="flex:0 0 auto;height:auto;min-width:0;padding:4px 9px;font-size:11px">${ex.name.split(' (')[0]}</button>`,
).join('');

const template = /* html */ `
  <header class="panel__header">
    <p class="eyebrow eyebrow--brand">${ICON.cube}<span>${MOYU_LINK} · Polaris (2019)</span></p>
    <h1 class="brand__title">MFJS MeiLong Polaris Cube</h1>
    <p class="brand__meta">57 × 57 × 57 mm · 38 pieces · 78 stickers (13 per face)</p>
  </header>

  <section class="card" aria-labelledby="h-turn">
    <div class="card__head">
      <h2 id="h-turn" class="eyebrow eyebrow--flush">Turn</h2>
      <div class="seg seg--sm" role="group" aria-label="Click mode">
        <button type="button" data-mode="auto" title="Click corner/edge = 60° twist; click star center = 120° Skewb turn">Auto</button>
        <button type="button" data-mode="corner" title="Clicks always turn 60° corner caps">Corner</button>
        <button type="button" data-mode="skewb" title="Clicks always turn 120° Skewb axes">Skewb</button>
      </div>
    </div>
    <p class="mode-note" data-ref="modeNote"></p>
    <div class="edge-grid">
      ${row('Cap U', TWIST_TOP)}
      ${row('Cap D', TWIST_BOT)}
      ${row('Skw U', SKEWB_TOP)}
      ${row('Skw D', SKEWB_BOT)}
    </div>
    <div class="actions" style="margin-top:8px;gap:6px">
      <button type="button" class="btn btn--ghost" data-skew="skew" style="flex:1;padding:6px 8px;font-size:12px" title="Rotate unskewed corners +60° to unlock Skewb turns">Skew all 60°</button>
      <button type="button" class="btn btn--ghost" data-skew="unskew" style="flex:1;padding:6px 8px;font-size:12px" title="Bring all skewed corners back to cube alignment">Unskew all</button>
    </div>
    <p class="status" data-ref="status" role="status"></p>
    <p class="hint">Drag or two-finger swipe to rotate, pinch to zoom. In <b>Auto</b> mode, click any corner/edge for a
      <b>60°</b> cap twist, or click a star center quadrant for a <b>120° Skewb</b> turn; Shift-click or right-click
      reverses direction. Keys <kbd>1</kbd>–<kbd>8</kbd> turn corners, <kbd>M</kbd> cycles click mode.</p>
  </section>

  <div class="actions">
    <button type="button" class="btn btn--primary" data-action="scramble">${ICON.shuffle}<span>Scramble</span></button>
    <button type="button" class="btn btn--ghost" data-action="reset" title="Back to solved">${ICON.reset}<span>Reset</span></button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="undo" title="Undo (Ctrl+Z)" aria-label="Undo">${ICON.undo}</button>
    <button type="button" class="btn btn--ghost btn--icon" data-action="redo" title="Redo (Ctrl+Y)" aria-label="Redo">${ICON.redo}</button>
  </div>

  <section class="card card--compact" data-ref="scrambleBox" aria-label="Scramble" hidden>
    <div class="field-label">Scramble <span class="tag">unlock → Skewb + interleaves → 60° caps</span></div>
    <code class="scramble__text scramble__text--long" data-ref="scrambleText"></code>
  </section>

  <section class="card" aria-labelledby="h-alg">
    <label id="h-alg" class="field-label" for="alg-input">Algorithm</label>
    <form class="alg" data-ref="algForm" autocomplete="off">
      <input id="alg-input" class="alg__input" data-ref="alg" type="text" spellcheck="false" placeholder="ufr ufl ubr ubl dfr dfl dbr dbl UFR UFL'" />
      <button type="submit" class="btn btn--pill">Apply</button>
    </form>
    <p class="alg__error" data-ref="algError" role="alert" hidden></p>
    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">${EXAMPLE_BUTTONS}</div>
    <p class="hint hint--tight"><code>ufr</code> / <code>ufr'</code> / <code>ufr2</code> = corner cap (60° / −60° / 120°),
      <code>UFR</code> / <code>UFR'</code> = 120° Skewb turn (requires 6 equatorial corners skewed 60° mod 120°).
      Supports <code>(seq)n</code> and commutators <code>[A, B]</code>.</p>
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
    <p class="hint hint--tight"><b>Dual-axis lock:</b> At rest, each Skewb cut is crossed by the inner tips of the 6
      surrounding edge triangles. Twisting a corner cap ±60° rotates its three edge triangles onto the Skewb diagonals;
      once all 6 corners on a plane sit at 60° mod 120°, a 120° Skewb turn cuts cleanly through them.</p>
    <p class="hint hint--tight"><b>Scramble strategy:</b> (1) Twist every corner ±60° to unlock Skewb planes, (2) run
      28 random ±120° Skewb turns interleaved with ±120° corner twists to transfer edge triangles between opposite orbits
      while staying Skewb-legal, and (3) apply final random 60° corner twists.</p>
  </section>

  <footer class="about">An axis-shifting Skewb variant: 6 four-pointed star centers, 8 circular corner caps, and 24 thin
    edge triangles that split into two 12-piece chiral orbits.</footer>
  ${DISCLAIMER_HTML}
`;

export function createPolarisPanel(host: HTMLElement, h: PolarisPanelHandlers): PolarisPanel {
  host.innerHTML = template;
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
  const skewBtn = host.querySelector<HTMLButtonElement>('[data-skew="skew"]')!;
  const unskewBtn = host.querySelector<HTMLButtonElement>('[data-skew="unskew"]')!;

  let flashTimer = 0;
  let lastStatus = '';
  let shownScramble: readonly string[] | null = null;
  let spans: HTMLElement[] = [];
  let played = 0;

  host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => h.onMode(b.dataset.mode as PolarisTurnMode)),
  );
  host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
    const turn = b.dataset.turn as TurnName;
    b.addEventListener('click', (e) => h.onTurnButton(turn, e.shiftKey));
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      h.onTurnButton(turn, true);
    });
    b.addEventListener('pointerenter', () => h.onHoverTurn(turn));
    b.addEventListener('pointerleave', () => h.onHoverTurn(null));
    b.addEventListener('focus', () => h.onHoverTurn(turn));
    b.addEventListener('blur', () => h.onHoverTurn(null));
  });
  skewBtn.addEventListener('click', () => h.onSkewAll(false));
  unskewBtn.addEventListener('click', () => h.onSkewAll(true));

  host.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((b) =>
    b.addEventListener('click', () => {
      const ex = EXAMPLES[Number(b.dataset.example)];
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
    b.addEventListener('click', () => h.onView(b.dataset.view as PolarisView)),
  );
  ref<HTMLInputElement>('labels').addEventListener('change', (e) => h.onLabels((e.target as HTMLInputElement).checked));
  ref<HTMLInputElement>('speed').addEventListener('input', (e) =>
    h.onSpeed(parseFloat((e.target as HTMLInputElement).value)),
  );

  const setView = (view: PolarisView) => {
    host.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
      b.classList.toggle('is-on', b.dataset.view === view),
    );
  };
  setView('corner');

  const statusText = (s: PolarisStatus): string => {
    if (s.loading) return 'Building the 38 pieces…';
    if (s.solved) return 'Solved ✓ · 0 of 8 corners skewed';
    const shape = s.cubeShape
      ? `Cube shape ✓ · ${s.unsolvedEdges} edge${s.unsolvedEdges === 1 ? '' : 's'} unsolved`
      : `Skewed: ${s.skewedCorners}/8 corners at 60°`;
    const freeSkewb = 8 - s.blockedSkewb.length;
    const skewbInfo = s.skewbReady ? 'all 8 Skewb turns free' : `${freeSkewb}/8 Skewb turns free`;
    return `${shape} · ${skewbInfo}`;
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
    update(v: PolarisPanelView) {
      host.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
        b.classList.toggle('is-on', b.dataset.mode === v.mode),
      );
      modeNote.textContent =
        v.mode === 'auto'
          ? 'Auto: click a corner/edge for 60° cap twist, or click a star center quadrant for 120° Skewb turn.'
          : v.mode === 'corner'
            ? '60° Cap: clicking any piece rotates its corner cap 60° CW (Shift/right-click: CCW).'
            : '120° Skewb: clicking turns that half 120° CW once all 6 equatorial corners are skewed 60°.';

      const blocked = new Set<CornerName>(v.status.blockedSkewb);
      host.querySelectorAll<HTMLButtonElement>('[data-turn]').forEach((b) => {
        const t = b.dataset.turn as TurnName;
        if (isSkewbTurn(t)) {
          b.classList.toggle('is-blocked', blocked.has(t));
          b.title = `${t} Skewb 120°${blocked.has(t) ? ' (blocked: twist 6 equatorial corners 60°)' : ' (unlocked)'}`;
        } else {
          const ci = CORNERS.findIndex((c) => c.twistName === t);
          const skewed = ci >= 0 && v.status.skewedSeats[ci];
          b.classList.toggle('is-on', skewed);
          b.title = `${t} corner 60°${skewed ? ' (currently skewed 60°)' : ' (cube-aligned)'}`;
        }
      });

      skewBtn.disabled = v.status.loading || v.status.skewedCorners === 8;
      unskewBtn.disabled = v.status.loading || v.status.skewedCorners === 0;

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
        empty.textContent = 'No moves yet. Twist a corner 60°, skew all corners to unlock Skewb, or pick an example above.';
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
