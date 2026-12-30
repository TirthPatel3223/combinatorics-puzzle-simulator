import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import './landing/landing.css';
import { hasLadder } from './rungs/data';
import './rungs/rungs.css';
import type { AppContext } from './apps/context';
import { startPuzzle } from './apps/loader';
import { getCuboidSpec } from './cuboids/catalog';
import { getReleasedGear3Spec } from './gear3/catalog';
import { getMixupSpec } from './mixup/catalog';
import { geometryFile, geometryKey } from './render/bakedFiles';
import { loadScrambles } from './render/readyScrambles';
import { activeLibraryEntry } from './ui/puzzleLibrary';
import { mountPuzzleSwitcher } from './ui/puzzleSwitcher';
import { mountTurnTiles } from './ui/turnTiles';
import { mountVariantsTab } from './ui/variantsTab';
import { cuboidFaviconHref, faviconHref, gear3FaviconHref, mixupFaviconHref, puzzleFromUrl } from './ui/puzzleTabs';

// Light / dark theme: the initial value (light unless the visitor chose dark) is set by the inline
// script in index.html.
const THEME_KEY = 'theme-choice';
const themeBtn = document.getElementById('theme-toggle')!;
const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
function applyTheme(t: 'light' | 'dark', save: boolean) {
  document.documentElement.dataset.theme = t;
  themeBtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  themeMeta?.setAttribute('content', t === 'dark' ? '#0f1419' : '#f8f9fc');
  if (save) {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      /* private mode: just don't remember it */
    }
  }
}
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', false);
themeBtn.addEventListener('click', () =>
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true),
);
// A page that embeds the simulator keeps its theme in step by posting
// { type: 'theme', theme: 'dark' | 'light' }. Only the theme can be set this way, and it is not saved.
window.addEventListener('message', (e: MessageEvent) => {
  const d = e.data as { type?: unknown; theme?: unknown } | null;
  if (d && d.type === 'theme' && (d.theme === 'dark' || d.theme === 'light')) applyTheme(d.theme, false);
});

const params = new URLSearchParams(location.search);
const ctx: AppContext = {
  stageEl: document.getElementById('stage')!,
  panelEl: document.getElementById('panel')!,
  tipEl: document.getElementById('tip')!,
  params,
};

// The permanent searchable puzzle library switcher above the 3D view.
// The landing page (puzzle === null) brings its own.
const puzzle = puzzleFromUrl(params);
const root = document.documentElement;
root.classList.toggle('is-landing', puzzle === null);
// `?embed=1`: only the puzzle, without the panel, the library or the page buttons. The landing page
// shows its live puzzle this way.
const embedded = puzzle !== null && params.get('embed') === '1';
root.classList.toggle('is-embed', embedded);
// `?rungs=1`: the stages of the puzzle's solver, shown on its 3D model (src/rungs).
const withRungs = puzzle !== null && !embedded && params.get('rungs') === '1';
root.classList.toggle('is-rungs', withRungs);
if (embedded) {
  // Scrolling over an embedded puzzle scrolls the page around it. Pinching still zooms the puzzle.
  window.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true });
} else if (puzzle !== null) {
  const switcher = mountPuzzleSwitcher(
    document.getElementById('puzzles')!,
    puzzle,
    params,
    import.meta.env.BASE_URL,
    (entry) => variants?.setActiveEntry(entry),
  );
  // The solver rungs have a panel of their own.
  const variants = withRungs ? null : mountVariantsTab(document.getElementById('side')!, ctx.panelEl, activeLibraryEntry(puzzle, params), puzzle, import.meta.env.BASE_URL);
  Object.assign(window as unknown as Record<string, unknown>, { puzzleSwitcher: switcher });
}
// Each puzzle (including every cuboid model!) has its own scrambled browser-tab icon.
const initialFavicon =
  puzzle === null
    ? `${import.meta.env.BASE_URL}favicons/home.svg`
    : puzzle === 'cuboids'
    ? cuboidFaviconHref(getCuboidSpec(params.get('cuboid')).id, import.meta.env.BASE_URL)
    : puzzle === 'gear-3x3'
      ? gear3FaviconHref(getReleasedGear3Spec(params.get('gear')).id, import.meta.env.BASE_URL)
      : puzzle === 'mixup'
        ? mixupFaviconHref(
            getMixupSpec(params.get('mixup') ?? params.get('model')).id,
            import.meta.env.BASE_URL,
          )
        : faviconHref(puzzle, import.meta.env.BASE_URL);
document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', initialFavicon);

// The landing page starts from its own function; its stylesheet is imported at the top.
async function startLanding(): Promise<void> {
  const landing = await import('./landing/landing');
  landing.start(params.get('page') === 'about' ? 'about' : 'home');
}
if (withRungs) {
  // Before the puzzle's app: the viewer waits for the stage the app creates.
  const rungs = await import('./rungs/start');
  rungs.mountRungs(ctx, puzzle);
} else if (puzzle !== null) {
  const link = document.getElementById('rungs-link')!;
  // Not every puzzle has a ladder. The apps with many models say so when another one is picked.
  const showLink = () => (link.hidden = !hasLadder(activeLibraryEntry(puzzle, new URLSearchParams(location.search))));
  showLink();
  window.addEventListener('cuboid-selected', showLink);
  window.addEventListener('mixup-model-changed', showLink);
  // Read the address on the click: the catalogs change it when another model is picked.
  link.addEventListener('click', (e) => {
    const u = new URLSearchParams(location.search);
    if (!u.has('puzzle')) u.set('puzzle', puzzle);
    u.set('rungs', '1');
    (e.currentTarget as HTMLAnchorElement).href = `?${u}`;
  });
}
if (puzzle !== null) {
  // Ask for the puzzle's model and its cut pieces now: they arrive while the puzzle's code does.
  const key = geometryKey(puzzle, params);
  void geometryFile(`${key}.model`);
  if (params.get('round') !== '0') void geometryFile(key);
  void loadScrambles(key);
}
// The turn buttons as tiles with pictures; the panel they are in is written by the puzzle's app.
if (puzzle !== null && !embedded && !withRungs) Object.assign(window as unknown as Record<string, unknown>, { turnTiles: mountTurnTiles(ctx.panelEl, ctx.stageEl) });
const boot = puzzle === null ? startLanding() : startPuzzle(ctx, puzzle);
boot.catch((err: unknown) => {
  console.error(err);
  root.classList.remove('is-landing');
  ctx.panelEl.textContent = 'Sorry, the puzzle failed to load. Try reloading the page.';
});
