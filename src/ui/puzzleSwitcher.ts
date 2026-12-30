import {
  LIBRARY_CATEGORIES,
  type LibraryCategoryId,
  type LibraryEntry,
  ALL_PUZZLES,
  PUZZLE_LIBRARY,
  activeLibraryEntry,
  filterPuzzleLibrary,
  puzzleById,
} from './puzzleLibrary';
import { packSections } from './packSections';
import { type PuzzleTabId, cuboidFaviconHref, faviconHref, gear3FaviconHref, mixupFaviconHref } from './puzzleTabs';
import { mainOf } from './variants';

/**
 * The pill above the puzzle and the library window it opens: the categories stand in a list on the left, their puzzles
 * in a grid on the right, section by section. Everything is on one long page, so a category in the list is a place to
 * jump to. The search leaves out what does not match.
 */

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const icon = (size: number, width: number, paths: string) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON_SEARCH = icon(17, 2, '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>');
const ICON_CHEVRON = icon(16, 2.2, '<path d="m6 9 6 6 6-6"/>');
const ICON_CLOSE = icon(18, 2.2, '<path d="M18 6 6 18M6 6l12 12"/>');
const ICON_GRID = icon(16, 2, '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>');

/** Narrowest tile and the gap between tiles, in px (as in styles.css). */
const TILE = 164;
const GAP = 8;

export interface PuzzleSwitcherHandle {
  /** Open the library at a category, at the open puzzle, or at the top. */
  open(category?: LibraryCategoryId | 'all'): void;
  close(): void;
  setActiveEntry(entry: LibraryEntry): void;
}

/** The apps that show several models switch between them without loading a page. */
type ModelApp = { select?: (id: string) => void } | undefined;
const modelApp = (name: string) => (window as unknown as Record<string, ModelApp>)[name];

/** Opens the entry without loading a page, if the app that is open can. */
export function selectInPlace(entry: LibraryEntry, tab: PuzzleTabId | null): (() => void) | null {
  if (entry.tabId !== tab) return null;
  const [app, id] =
    tab === 'cuboids' ? [modelApp('cuboids'), entry.cuboidId] : tab === 'gear-3x3' ? [modelApp('gear3'), entry.gear3Id] : tab === 'mixup' ? [modelApp('mixup'), entry.mixupId] : [undefined, undefined];
  return app?.select && id ? () => app.select!(id) : null;
}

export function entryIconHref(entry: LibraryEntry, base: string): string {
  if (entry.cuboidId) return cuboidFaviconHref(entry.cuboidId, base);
  if (entry.gear3Id) return gear3FaviconHref(entry.gear3Id, base);
  if (entry.mixupId) return mixupFaviconHref(entry.mixupId, base);
  return faviconHref(entry.tabId, base);
}

/** The puzzles in their categories and sections, both in the order of the library. */
function groupEntries(items: readonly LibraryEntry[]): { id: LibraryCategoryId; label: string; turns: string; n: number; sections: [string, LibraryEntry[]][] }[] {
  return LIBRARY_CATEGORIES.map((c) => {
    const sections = new Map<string, LibraryEntry[]>();
    for (const e of items) if (e.category === c.id) sections.set(e.subGroup, [...(sections.get(e.subGroup) ?? []), e]);
    return { ...c, n: [...sections.values()].reduce((n, s) => n + s.length, 0), sections: [...sections] };
  }).filter((c) => c.n);
}

/**
 * Mounts the pill into `navEl` and the library window into the page. `initialTab` is null on the landing page, where no
 * puzzle is open. `onChange` hears of another model that was picked without loading a page.
 */
export function mountPuzzleSwitcher(
  navEl: HTMLElement,
  initialTab: PuzzleTabId | null,
  params: URLSearchParams,
  base = './',
  onChange?: (entry: LibraryEntry) => void,
): PuzzleSwitcherHandle {
  let current: LibraryEntry | null = initialTab ? activeLibraryEntry(initialTab, params) : null;
  let query = '';
  let isOpen = false;
  let returnFocus: HTMLElement | null = null;
  const total = PUZZLE_LIBRARY.length;

  navEl.className = 'puzzles puzzles--switcher';
  navEl.innerHTML = /* html */ `
    <button type="button" class="switcher__trigger" data-ref="trigger" aria-haspopup="dialog" aria-expanded="false" title="Browse all ${total} puzzles (Ctrl+K or /)">
      <span class="switcher__icon" data-ref="icon">${ICON_GRID}</span>
      <span class="switcher__text">
        <span class="switcher__name" data-ref="name"></span>
        <span class="switcher__cat" data-ref="cat"></span>
      </span>
      <span class="switcher__count">${total}</span>
      <kbd class="switcher__kbd">/</kbd>
      <span class="switcher__chev">${ICON_CHEVRON}</span>
    </button>
  `;

  const modal = document.createElement('div');
  modal.className = 'plib-backdrop';
  modal.id = 'puzzle-library';
  modal.hidden = true;
  modal.innerHTML = /* html */ `
    <div class="plib" role="dialog" aria-modal="true" aria-labelledby="plib-title">
      <div class="plib__top">
        <h2 id="plib-title" class="plib__title">Puzzle Library</h2>
        <div class="plib__search-wrap">
          <span class="plib__search-icon">${ICON_SEARCH}</span>
          <input type="search" class="plib__search" data-ref="search" aria-label="Search the puzzles" placeholder="Search by name, size, maker or mechanism (3x5x7, gear, Oskar…)" autocomplete="off" spellcheck="false" />
        </div>
        <span class="plib__meta" data-ref="matchCount" aria-live="polite"></span>
        <button type="button" class="plib__close" data-ref="close" aria-label="Close puzzle library">${ICON_CLOSE}</button>
      </div>
      <div class="plib__main">
        <nav class="plib__cats" data-ref="cats" aria-label="Kinds of puzzle"></nav>
        <div class="plib__body" data-ref="body" tabindex="-1"></div>
      </div>
      <p class="plib__detail" data-ref="detail" aria-hidden="true"></p>
    </div>
  `;
  document.body.appendChild(modal);

  const ref = <T extends HTMLElement>(root: HTMLElement, name: string) => root.querySelector<T>(`[data-ref="${name}"]`)!;
  const trigger = ref<HTMLButtonElement>(navEl, 'trigger');
  const search = ref<HTMLInputElement>(modal, 'search');
  const matchCount = ref(modal, 'matchCount');
  const cats = ref(modal, 'cats');
  const body = ref(modal, 'body');
  const detail = ref(modal, 'detail');

  function updateTrigger(): void {
    if (!current) return;
    ref(navEl, 'name').textContent = current.title;
    ref(navEl, 'cat').textContent = current.subGroup;
    ref(navEl, 'icon').innerHTML = `<img src="${esc(entryIconHref(current, base))}" alt="" width="20" height="20" class="switcher__fav" />`;
  }

  function showDetail(entry: LibraryEntry | null): void {
    const versions = entry?.versions ? ` · ${entry.versions} versions, under Variants beside the puzzle` : '';
    detail.innerHTML = entry ? `<b>${esc(entry.title)}</b> ${esc(entry.subtitle)}${versions}` : 'Point at a puzzle to read what it is.';
  }

  const card = (e: LibraryEntry): string => {
    // An open variant is marked by the entry that stands for it, or by its own where the search shows it.
    const active = e.id === current?.id || (e.versions !== undefined && e.id === mainOf(current?.id ?? ''));
    // The browser may load the page ahead while the pointer rests on the card (index.html), but not where the app switches by itself.
    const ahead = active || selectInPlace(e, initialTab) ? '' : ' data-ahead';
    return `<a class="plib__card${active ? ' is-current' : ''}" href="${esc(e.href)}" data-entry="${esc(e.id)}"${ahead}${active ? ' aria-current="page"' : ''}><img class="plib__thumb" src="${esc(entryIconHref(e, base))}" alt="" width="38" height="38" loading="lazy" decoding="async" /><span class="plib__card-title">${esc(e.title)}</span>${e.versions ? `<span class="plib__versions" aria-label="${e.versions} versions" title="${e.versions} versions">${e.versions}</span>` : ''}</a>`;
  };

  let shown: ReturnType<typeof groupEntries> = [];

  function render(): void {
    const items = filterPuzzleLibrary(query);
    matchCount.textContent = items.length === total ? `${total} puzzles, ${ALL_PUZZLES.length - total} more as variants` : `${items.length} found`;
    showDetail(current);
    const all = groupEntries(PUZZLE_LIBRARY);
    shown = groupEntries(items);
    cats.innerHTML = all
      .map((c) => {
        const n = shown.find((s) => s.id === c.id)?.n ?? 0;
        return `<button type="button" class="plib__cat" data-cat="${c.id}"${n ? '' : ' disabled'}><span>${esc(c.label)}</span><span class="plib__n">${n}</span></button>`;
      })
      .join('');
    body.innerHTML = shown.length
      ? shown
          .map(
            (c) => `
        <section class="plib__group" data-group="${c.id}">
          <header class="plib__group-head"><h3>${esc(c.label)}</h3><p>${esc(c.turns)}</p></header>
          <div class="plib__sections">${c.sections
            .map(([name, list]) => `<section class="plib__section"><h4><span>${esc(name)}</span><span class="plib__n">${list.length}</span></h4><div class="plib__grid">${list.map(card).join('')}</div></section>`)
            .join('')}</div>
        </section>`,
          )
          .join('')
      : `<p class="plib__empty">No puzzles match “${esc(query)}”. Try a size (<code>3x5x7</code>), a mechanism (<code>gear</code>, <code>jumbling</code>) or a maker.</p>`;
    layOut();
    markCategory();
  }

  let columns = 0;
  /** Sets how many tiles stand side by side, and how wide each section is. */
  function layOut(): void {
    const room = body.querySelector('.plib__sections')?.clientWidth;
    if (!room) return;
    columns = Math.max(1, Math.floor((room + GAP) / (TILE + GAP)));
    body.style.setProperty('--columns', String(columns));
    body.querySelectorAll<HTMLElement>('.plib__sections').forEach((el, i) => {
      const spans = packSections(shown[i].sections.map(([, list]) => list.length), columns);
      [...el.children].forEach((s, k) => (s as HTMLElement).style.setProperty('--span', String(spans[k])));
    });
  }

  /** Marks the category at the top of the window in the list. */
  function markCategory(): void {
    const top = body.getBoundingClientRect().top + 60;
    const groups = [...body.querySelectorAll<HTMLElement>('.plib__group')];
    const atEnd = body.scrollTop > 0 && body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
    const at = atEnd ? groups.at(-1) : (groups.filter((g) => g.getBoundingClientRect().top <= top).at(-1) ?? groups[0]);
    for (const b of cats.children as HTMLCollectionOf<HTMLElement>) {
      const on = b.dataset.cat === at?.dataset.group;
      if (on && !b.classList.contains('is-on')) {
        // Only the list itself scrolls: `scrollIntoView` would move the page too.
        if (b.offsetLeft < cats.scrollLeft || b.offsetLeft + b.offsetWidth > cats.scrollLeft + cats.clientWidth) cats.scrollLeft = b.offsetLeft - 12;
        if (b.offsetTop < cats.scrollTop || b.offsetTop + b.offsetHeight > cats.scrollTop + cats.clientHeight) cats.scrollTop = b.offsetTop - 12;
      }
      b.classList.toggle('is-on', on);
    }
  }

  function goTo(category: string, smooth = false): void {
    const group = body.querySelector<HTMLElement>(`[data-group="${category}"]`);
    if (group) body.scrollTo({ top: group.offsetTop, behavior: smooth ? 'smooth' : 'instant' });
    markCategory();
  }

  function open(category?: LibraryCategoryId | 'all'): void {
    if (isOpen) return;
    isOpen = true;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    render();
    if (category === 'all') body.scrollTop = 0;
    else if (category) goTo(category);
    else {
      const now = body.querySelector<HTMLElement>('.is-current');
      if (now) body.scrollTop += now.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 2;
      markCategory();
    }
    search.focus();
    search.select();
  }

  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    modal.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    (returnFocus && returnFocus !== document.body ? returnFocus : trigger).focus();
  }

  trigger.addEventListener('click', () => (isOpen ? close() : open()));
  ref(modal, 'close').addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  cats.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-cat]');
    if (b) goTo(b.dataset.cat!, true);
  });
  body.addEventListener('scroll', markCategory, { passive: true });
  new ResizeObserver(() => {
    if (isOpen) layOut();
  }).observe(body);

  const entryAt = (target: EventTarget | null): LibraryEntry | undefined => {
    const id = (target as Element | null)?.closest?.<HTMLElement>('[data-entry]')?.dataset.entry;
    return id === undefined ? undefined : (PUZZLE_LIBRARY.find((e) => e.id === id) ?? puzzleById(id));
  };
  for (const event of ['pointerover', 'focusin'] as const) {
    body.addEventListener(event, (e) => {
      const entry = entryAt(e.target);
      if (entry) showDetail(entry);
    });
  }
  body.addEventListener('click', (e) => {
    // A middle click or Ctrl-click still opens a new browser tab.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const entry = entryAt(e.target);
    const select = entry && selectInPlace(entry, initialTab);
    if (!select) return;
    e.preventDefault();
    select();
    close();
  });

  search.addEventListener('input', () => {
    query = search.value;
    render();
    body.scrollTop = 0;
    markCategory();
  });
  search.addEventListener('keydown', (e) => {
    const first = body.querySelector<HTMLAnchorElement>('.plib__card');
    if (e.key === 'Enter' && first) {
      e.preventDefault();
      first.click();
    }
  });

  // Ctrl+K / Cmd+K or `/` opens the library; Escape closes it.
  window.addEventListener('keydown', (e) => {
    if (isOpen && e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isOpen) close();
      else open();
      return;
    }
    const target = e.target as HTMLElement | null;
    const typing = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
      e.preventDefault();
      open();
    }
  });

  function setActiveEntry(entry: LibraryEntry): void {
    current = entry;
    updateTrigger();
    if (isOpen) render();
    onChange?.(entry);
  }
  // The apps with several models say when another one is picked.
  const follow = (event: string, find: (id: string) => LibraryEntry | undefined) =>
    window.addEventListener(event, (e) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      const next = id ? find(id) : undefined;
      if (next) setActiveEntry(next);
    });
  follow('cuboid-selected', (id) => ALL_PUZZLES.find((e) => (id === '4x4x5-crazybad' ? e.id === 'crazybad-4x4x5' : e.cuboidId === id)));
  follow('gear3-selected', (id) => ALL_PUZZLES.find((e) => e.gear3Id === id));
  follow('mixup-model-changed', (id) => ALL_PUZZLES.find((e) => e.mixupId === id));

  updateTrigger();
  return { open, close, setActiveEntry };
}
