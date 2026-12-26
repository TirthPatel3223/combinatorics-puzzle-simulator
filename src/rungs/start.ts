import type { AppContext } from '../apps/context';
import type { Stage } from '../render/scene';
import { stageHook } from '../render/stageHook';
import { type LibraryEntry, activeLibraryEntry } from '../ui/puzzleLibrary';
import type { PuzzleTabId } from '../ui/puzzleTabs';
import { type Ladder, hasLadder, ladderId, loadLadder } from './data';
import { matchPieces } from './match';
import { PIECE_TYPES, affectsText, exampleText, hiddenText, placeText, positionsText, rungNames, seriesText, sharedRungs, solvesText } from './text';
import { type Moment, RungView } from './view';

/** How long each moment stays while the rungs play, in ms. */
const HOLD = { before: 1500, after: 2300 };
const THUMB = 112;

const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  back: icon('<path d="m15 6-6 6 6 6"/>'),
  next: icon('<path d="m9 6 6 6-6 6"/>'),
  play: icon('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  pause: icon('<path d="M9 6v12M15 6v12"/>'),
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const METHOD = {
  table: ['Exact table', 'Few enough positions to store the best move for every one.'],
  learned: ['Neural network', 'Too many positions to store, so a network has to guide the search. It has not been trained yet.'],
} as const;

const MOMENTS: readonly (readonly [Moment, string])[] = [
  ['before', 'Before'],
  ['after', 'After'],
  ['example', 'One move'],
];
/** For the cubes and the minxes: the solved puzzle, every type of piece in a colour of its own. */
const TYPES = ['types', 'Types'] as const;

/** The puzzle page without the rungs. */
function puzzleUrl(): string {
  const u = new URLSearchParams(location.search);
  u.delete('rungs');
  u.delete('rung');
  return `?${u}`;
}

/** Waits until the app has built its puzzle and every sticker of the solver is found on it. */
async function findPieces(stage: Stage, ladder: Ladder) {
  const count = () => {
    let n = 0;
    stage.root.traverse((o) => (n += (o as { isMesh?: boolean }).isMesh ? 1 : 0));
    return n;
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let tried = -1;
  let last = -1;
  const until = performance.now() + 60_000;
  let best: ReturnType<typeof matchPieces> | null = null;
  while (performance.now() < until) {
    const n = count();
    if (n > 1 && n === last && n !== tried) {
      tried = n;
      const began = performance.now();
      best = matchPieces(ladder, stage.root, stage.camera);
      performance.measure('rungs:match', { start: began });
      if (!best.report.lost.length && !best.report.missing.length) return best;
    } else if (best && n === tried && performance.now() > until - 54_000 && best.report.lost.length < 0.5 * best.report.stickers) {
      return best; // nothing more is coming
    }
    last = n;
    await wait(80);
  }
  throw new Error(`the pieces of the puzzle were not found (${JSON.stringify(best?.report)?.slice(0, 900)})`);
}

/** Shows the solver's rungs on the puzzle that is about to open. Call it before the puzzle's app starts. */
export function mountRungs(ctx: AppContext, tab: PuzzleTabId): void {
  const entry = activeLibraryEntry(tab, ctx.params);
  const base = import.meta.env.BASE_URL;
  stageHook.viewOnly = true;
  const stageReady = new Promise<Stage>((resolve) => (stageHook.onStage = resolve));

  const panel = document.createElement('aside');
  panel.className = 'panel rungs';
  panel.setAttribute('aria-label', 'Solver rungs');
  panel.innerHTML = headerHtml(entry, null) + '<p class="rungs__wait" role="status">Finding the pieces…</p>';
  ctx.panelEl.after(panel);

  // The library opens the other puzzles' rungs, not the puzzles.
  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('#puzzle-library a[href]');
      if (!link || e.button !== 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const url = `${link.getAttribute('href')}&rungs=1`;
      if (e.ctrlKey || e.metaKey || e.shiftKey) window.open(url, '_blank', 'noopener');
      else location.assign(url);
    },
    { capture: true },
  );

  const fail = (err: unknown) => {
    console.error(err);
    const wait = panel.querySelector('.rungs__wait');
    if (wait) wait.textContent = 'Sorry, the rungs of this puzzle failed to load. Try reloading the page.';
    ctx.stageEl.classList.add('is-ready');
    Object.assign(window, { rungs: { error: String(err) } });
  };
  if (!hasLadder(entry)) {
    const wait = panel.querySelector('.rungs__wait')!;
    wait.textContent = 'The solver has no rungs for this puzzle yet.';
    void stageReady.then(() => ctx.stageEl.classList.add('is-ready'));
    return;
  }
  if (!hasLadder(entry)) {
    panel.querySelector('.rungs__wait')!.textContent = 'The solver has no rungs for this puzzle yet.';
    void stageReady.then(() => ctx.stageEl.classList.add('is-ready'));
    return;
  }
  if (!hasLadder(entry)) {
    panel.querySelector('.rungs__wait')!.textContent = 'The solver has no rungs for this puzzle yet.';
    void stageReady.then(() => ctx.stageEl.classList.add('is-ready'));
    return;
  }
  Promise.all([loadLadder(ladderId(entry), base), stageReady])
    .then(async ([ladder, stage]) => {
      const match = await findPieces(stage, ladder);
      run(ctx, entry, panel, ladder, new RungView(stage, ladder, match));
    })
    .catch(fail);
}

function headerHtml(entry: LibraryEntry, ladder: Ladder | null): string {
  const n = ladder?.rungs.length;
  return /* html */ `
    <header class="panel__header">
      <p class="eyebrow">Solver rungs</p>
      <h1 class="rungs__title">${esc(entry.title)}</h1>
      <p class="rungs__intro">${
        n === 1
          ? 'This puzzle is small enough to solve in one rung.'
          : 'The solver fixes one group of pieces at a time. Each group is a rung, and a rung only uses moves that keep the earlier rungs solved.'
      }</p>
      <a class="rungs__exit" href="${esc(puzzleUrl())}">${ICON.back}Back to the puzzle</a>
    </header>`;
}

function run(ctx: AppContext, entry: LibraryEntry, panel: HTMLElement, ladder: Ladder, view: RungView): void {
  const names = rungNames(ladder);
  const last = ladder.rungs.length - 1;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.title = `${entry.title} · Solver rungs`;

  panel.innerHTML = /* html */ `
    ${headerHtml(entry, ladder)}
    <section class="card rung" aria-live="polite">
      <p class="rung__count" data-ref="count"></p>
      <h2 class="rung__name" data-ref="name"></h2>
      <p class="rung__text" data-ref="solves"></p>
      <p class="rung__text" data-ref="place"${ladder.series ? '' : ' hidden'}></p>
      <p class="rung__text" data-ref="affects"></p>
      <ul class="rung__legend" data-ref="legend"></ul>
      <dl class="rung__facts" data-ref="facts"></dl>
    </section>
    <section class="card rungs__all">
      <h2 class="field-label">All rungs</h2>
      <ol class="rungs__list" data-ref="list">
        ${ladder.rungs
          .map(
            (r, i) => /* html */ `<li><button type="button" class="rungs__item" data-rung="${i}">
              <span class="rungs__thumb" data-thumb="${i}"></span>
              <span class="rungs__item-text"><span class="rungs__item-name">${i + 1}. ${esc(names[i])}</span>
              <span class="rungs__item-sub">${r.pieces.length} ${r.pieces.length === 1 ? 'piece' : 'pieces'} · ${METHOD[r.method][0].toLowerCase()}</span></span>
            </button></li>`,
          )
          .join('')}
      </ol>
    </section>
    <p class="rungs__note">${ladder.series ? `${seriesText(ladder)} ` : ''}${positionsText(ladder.log10)} positions in all, about ${ladder.moves.toLocaleString('en-US')} turns to solve on average. Turn counts are estimates.${
      ladder.changesShape ? ' This puzzle can change its outline. The rungs start once it is back in its solved shape, which is a separate step.' : ''
    }</p>`;
  const ref = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-ref="${name}"]`)!;

  const bar = document.createElement('div');
  bar.className = ladder.series ? 'rungbar rungbar--types' : 'rungbar';
  bar.innerHTML = /* html */ `
    <p class="rungbar__caption" data-ref="caption"></p>
    <div class="rungbar__row">
      <button type="button" class="rungbar__btn" data-act="back" aria-label="Previous rung" title="Previous rung (←)">${ICON.back}</button>
      <button type="button" class="rungbar__btn rungbar__btn--play" data-act="play"></button>
      <button type="button" class="rungbar__btn" data-act="next" aria-label="Next rung" title="Next rung (→)">${ICON.next}</button>
      <div class="rungbar__moments" role="group" aria-label="What to show">
        ${[...MOMENTS, ...(ladder.series ? [TYPES] : [])].map(([m, label]) => `<button type="button" data-moment="${m}">${label}</button>`).join('')}
      </div>
    </div>`;
  ctx.stageEl.parentElement!.appendChild(bar);
  const act = (name: string) => bar.querySelector<HTMLButtonElement>(`[data-act="${name}"]`)!;
  const caption = bar.querySelector<HTMLElement>('[data-ref="caption"]')!;

  const settled = ladder.fixed.length > 0 || ladder.rungs.reduce((n, r) => n + r.pieces.length, 0) < ladder.kindOf.length;

  let rung = Math.min(last, Math.max(0, (Number(ctx.params.get('rung')) || 1) - 1));
  let moment: Moment = 'before';
  let playing = false;
  let timer = 0;

  const drawPanel = () => {
    const r = ladder.rungs[rung];
    ref('count').textContent = `Rung ${rung + 1} of ${last + 1}`;
    ref('name').textContent = names[rung];
    ref('solves').textContent = solvesText(ladder, r) + hiddenText(r.pieces.filter((p) => view.report.hidden.includes(p)).length, r.pieces.length);
    ref('affects').textContent = affectsText(ladder, rung);
    const later = ladder.rungs.slice(rung + 1).reduce((n, x) => n + x.pieces.length, 0);
    ref('place').textContent = placeText(ladder, r);
    const legend: [string, string, boolean][] = [
      ['now', 'Solved by this rung', true],
      ['done', rung > 0 ? 'Solved earlier, kept in place' : 'Nothing to solve here', rung > 0 || settled],
      ['moved', 'Disturbed now, solved later', r.touched.length > 0],
      ['idle', 'Not touched, solved later', later > r.touched.length],
    ];
    ref('legend').innerHTML =
      moment === 'types'
        ? Object.entries(PIECE_TYPES)
            .filter(([type]) => ladder.kinds.some((k) => k.name === type))
            .map(([type, { where, colour }]) => `<li><span class="rung__swatch" style="background:${colour}"></span>${type}: ${where}</li>`)
            .join('') + (ladder.fixed.length ? '<li><span class="rung__swatch" style="background:#c9d0da"></span>face middle: never leaves its face</li>' : '')
        : legend
            .filter(([, , on]) => on)
            .map(([look, text]) => `<li><span class="rung__swatch" data-look="${look}"></span>${text}</li>`)
            .join('');
    const shared = sharedRungs(ladder, rung).map((i) => i + 1);
    const facts: [string, string, string][] = [
      ['Positions', positionsText(r.log10), ''],
      ['Turns', `about ${r.moves.toLocaleString('en-US')}`, 'on average, estimated'],
      ['Moves to choose from', r.actions.toLocaleString('en-US'), rung === 0 ? '' : 'sequences that keep earlier rungs'],
      ['Solved with', METHOD[r.method][0], METHOD[r.method][1]],
    ];
    if (ladder.series) {
      const text = shared.length > 1 ? `rungs ${shared.slice(0, -1).join(', ')} and ${shared[shared.length - 1]}` : `rung ${rung + 1} only`;
      facts.push(['Same network for', text, `and the same rung of every bigger ${ladder.series.shape === 'cube' ? 'cube' : 'megaminx'}`]);
    }
    ref('facts').innerHTML = facts
      .map(([k, v, sub]) => `<div><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`)
      .join('');
    for (const b of panel.querySelectorAll<HTMLElement>('[data-rung]')) {
      const on = Number(b.dataset.rung) === rung;
      if (on) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    }
    act('back').disabled = rung === 0;
    act('next').disabled = rung === last;
  };
  const drawBar = () => {
    for (const b of bar.querySelectorAll<HTMLElement>('[data-moment]')) b.setAttribute('aria-pressed', String(b.dataset.moment === moment));
    act('play').innerHTML = playing ? ICON.pause : ICON.play;
    act('play').setAttribute('aria-label', playing ? 'Pause' : 'Play all rungs');
    act('play').title = playing ? 'Pause' : 'Play all rungs';
    caption.textContent =
      moment === 'types'
        ? 'The types of piece, on the solved puzzle'
        : moment === 'example'
        ? exampleText(ladder.rungs[rung])
        : moment === 'before'
          ? `Before rung ${rung + 1}: ${rung === 0 ? 'scrambled' : `rung${rung === 1 ? ' 1 is' : `s 1 to ${rung} are`} solved`}`
          : `After rung ${rung + 1}${rung === last ? ': solved' : ''}`;
  };

  const show = (m: Moment, animate: boolean) => {
    const legend = (m === 'types') !== (moment === 'types');
    moment = m;
    view.show(rung, m, animate && !calm);
    if (legend) drawPanel();
    drawBar();
  };
  /** Shows a rung before and then after its moves; goes on to the next one while playing. */
  const open = (i: number, animate = true) => {
    clearTimeout(timer);
    const same = i === rung;
    rung = i;
    drawPanel();
    const u = new URL(location.href);
    u.searchParams.set('rung', String(rung + 1));
    history.replaceState(null, '', u);
    view.face(rung, animate && !calm);
    if (calm && !playing) {
      show('after', false);
      return;
    }
    // After the rung before is before this one, so nothing has to move then.
    show('before', animate && !same);
    timer = window.setTimeout(() => {
      show('after', true);
      if (playing) timer = window.setTimeout(advance, HOLD.after);
    }, HOLD.before);
  };
  const setPlaying = (on: boolean) => {
    playing = on;
    clearTimeout(timer);
    drawBar();
  };
  const advance = () => {
    if (rung < last) open(rung + 1);
    else setPlaying(false);
  };
  const step = (by: number) => {
    setPlaying(false);
    if (rung + by >= 0 && rung + by <= last) open(rung + by);
  };

  bar.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.moment) {
      setPlaying(false);
      show(b.dataset.moment as Moment, true);
    } else if (b.dataset.act === 'play') {
      if (playing) {
        setPlaying(false);
      } else {
        setPlaying(true);
        open(rung === last ? 0 : rung);
      }
    } else {
      step(b.dataset.act === 'back' ? -1 : 1);
    }
  });
  panel.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-rung]');
    if (!b) return;
    setPlaying(false);
    open(Number(b.dataset.rung));
  });
  onKey = (key) => {
    if (key === 'ArrowLeft' || key === 'ArrowUp') step(-1);
    else if (key === 'ArrowRight' || key === 'ArrowDown') step(1);
    else return false;
    return true;
  };
  for (const type of ['pointerdown', 'wheel']) ctx.stageEl.addEventListener(type, () => view.release(), { passive: true });

  drawPanel();
  view.face(rung, false);
  show('before', false);
  ctx.stageEl.classList.add('is-ready');

  // Pictures for the list, one a frame, while nothing is moving.
  const todo = ladder.rungs.map((_, i) => i);
  const tick = (now: number) => {
    view.update(now);
    if (todo.length && !view.moving && ctx.stageEl.clientWidth > 0) {
      const i = todo.shift()!;
      const picture = view.thumbnail(i, THUMB, () => view.show(rung, moment, false));
      panel.querySelector(`[data-thumb="${i}"]`)!.replaceChildren(picture);
      if (!todo.length) open(rung, false);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // For automated checks (tools/rungs/check.py).
  Object.assign(window, {
    rungs: {
      report: view.report,
      get ready() {
        return todo.length === 0;
      },
      show: (i: number, m: Moment) => {
        setPlaying(false);
        rung = i;
        drawPanel();
        view.face(i, false);
        show(m, false);
        view.update(performance.now());
      },
    },
  });
}

/** Set once the rungs are on screen. True if the key was used. */
let onKey: (key: string) => boolean = () => false;

// Keys belong to the rungs here, not to the puzzle under them; only the library keeps its own (/, Ctrl+K, Escape).
window.addEventListener(
  'keydown',
  (e) => {
    if (!stageHook.viewOnly) return;
    const target = e.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA)$/.test(target.tagName) || target.closest('#puzzle-library'))) return;
    if (e.key === '/' || e.key === 'Escape' || e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') return;
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if (e.key.toLowerCase() !== 'k') e.stopImmediatePropagation();
      return;
    }
    e.stopImmediatePropagation();
    if (onKey(e.key)) e.preventDefault();
  },
  { capture: true },
);
