import { type LibraryEntry, puzzleById } from './puzzleLibrary';
import { entryIconHref, esc, selectInPlace } from './puzzleSwitcher';
import type { PuzzleTabId } from './puzzleTabs';
import { familyOf, mainOf } from './variants';

/**
 * Two tabs above the panel at the right: the puzzle's own controls, and the other puzzles of its family (variants.ts). A puzzle
 * without variants has no tabs.
 */
export interface VariantsTabHandle {
  /** Another model of the same app was picked. */
  setActiveEntry(entry: LibraryEntry): void;
}

/** Says that the next page was opened from the Variants tab, which then stays open: comparing takes more than one click. */
const STAY_KEY = 'variants-open';

export function mountVariantsTab(side: HTMLElement, panel: HTMLElement, first: LibraryEntry, tab: PuzzleTabId, base = './'): VariantsTabHandle {
  const tabs = document.createElement('div');
  tabs.className = 'seg side__tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Panel');
  tabs.innerHTML = /* html */ `
    <button type="button" role="tab" id="side-tab-puzzle" aria-controls="${panel.id}">Puzzle</button>
    <button type="button" role="tab" id="side-tab-variants" aria-controls="variants">Variants <span class="side__n"></span></button>
  `;
  const [puzzleTab, variantsTab] = tabs.querySelectorAll('button');
  const list = document.createElement('section');
  list.className = 'panel panel--variants';
  list.id = 'variants';
  side.prepend(tabs);
  panel.after(list);
  for (const [el, by] of [[panel, puzzleTab], [list, variantsTab]] as const) {
    el.setAttribute('role', 'tabpanel');
    el.setAttribute('aria-labelledby', by.id);
  }

  let shown = '';
  function show(variants: boolean): void {
    for (const [button, el, on] of [[puzzleTab, panel, !variants], [variantsTab, list, variants]] as const) {
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
      el.hidden = !on;
    }
  }

  function setActiveEntry(entry: LibraryEntry): void {
    const variants = (familyOf(entry.id)?.variants ?? []).flatMap((v) => {
      const e = puzzleById(v.id);
      return e ? [{ ...v, entry: e }] : [];
    });
    tabs.hidden = variants.length < 2;
    const main = mainOf(entry.id);
    if (tabs.hidden || main !== shown) show(false);
    shown = main;
    if (tabs.hidden) {
      list.innerHTML = '';
      return;
    }
    tabs.querySelector('.side__n')!.textContent = String(variants.length);
    const title = familyOf(entry.id)?.title ?? variants[0].entry.title;
    list.innerHTML = /* html */ `
      <header class="panel__header">
        <h2 class="brand__title variants__title">${esc(title)}</h2>
        <p class="brand__meta">One puzzle underneath, in ${variants.length} versions. Pick one to play it.</p>
      </header>
      <ul class="variants">${variants
        .map(({ id, label, note, entry: e }) => {
          const on = id === entry.id;
          return `<li><a class="variants__item${on ? ' is-current' : ''}" href="${esc(e.href)}" data-variant="${esc(id)}" title="${esc(e.title)}"${on ? ' aria-current="page"' : ''}><img src="${esc(entryIconHref(e, base))}" alt="" width="46" height="46" loading="lazy" decoding="async" /><span><b>${esc(label)}</b><small>${esc(note)}</small></span></a></li>`;
        })
        .join('')}</ul>
    `;
  }

  tabs.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button');
    if (button) show(button === variantsTab);
  });
  tabs.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    // The arrows also turn some puzzles.
    e.stopPropagation();
    const toVariants = e.key === 'End' || (e.key !== 'Home' && puzzleTab.classList.contains('is-on'));
    show(toVariants);
    (toVariants ? variantsTab : puzzleTab).focus();
  });
  list.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const link = (e.target as Element).closest<HTMLElement>('[data-variant]');
    const entry = link && puzzleById(link.dataset.variant!);
    if (!entry) return;
    const select = selectInPlace(entry, tab);
    if (select) {
      e.preventDefault();
      select();
      list.querySelector<HTMLElement>('.is-current')?.focus();
      return;
    }
    try {
      sessionStorage.setItem(STAY_KEY, shown);
    } catch {
      /* without storage the next page opens with its controls */
    }
  });

  setActiveEntry(first);
  try {
    if (!tabs.hidden && sessionStorage.getItem(STAY_KEY) === shown) show(true);
    sessionStorage.removeItem(STAY_KEY);
  } catch {
    /* as above */
  }
  return { setActiveEntry };
}
