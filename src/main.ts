import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import './landing/landing.css';
import { hasLadder } from './rungs/data';
import './rungs/rungs.css';
import type { AppContext } from './apps/context';
import { isClockId } from './clocks/ids';
import { isBandagedId } from './bandaged/ids';
import { getCuboidSpec } from './cuboids/catalog';
import type { GemId } from './gem/specs';
import { getReleasedGear3Spec } from './gear3/catalog';
import { isIcosaId } from './icosa/ids';
import { getMixupSpec } from './mixup/catalog';
import { isGridModId } from './gridmods/ids';
import { activeLibraryEntry, mountPuzzleSwitcher } from './ui/puzzleLibrary';
import { TETRA_IDS, type TetraId } from './tetra/ids';
import { BIGMINX_IDS, type BigminxId } from './bigminx/ids';
import { DODECA_IDS, type DodecaId } from './dodeca/ids';
import { isPrismId } from './prisms/ids';
import { isShapeModId } from './shapemods/ids';
import { isRemoldId } from './remold/ids';
import { isAssortedId } from './assorted/ids';
import { isCubeModId } from './cubemods/ids';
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
  );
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

// Each puzzle is its own lazily loaded app, so a tab only downloads what it needs
// (the curved and geared puzzles bring a WebAssembly geometry kernel the Tangram never loads).
// The production build folds this chain into one preload call that only knows the files of its last
// import. So the landing page starts from its own function (it would preload the Curvy Copter), and its
// stylesheet is imported at the top (it would never load).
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
// The ten DaYan Gem Cubes share one app.
const isGem = (id: string): id is GemId => id.startsWith('dayan-gem-');
/** The flat-cut tetrahedra share one app. */
const isTetra = (id: string): id is TetraId => (TETRA_IDS as readonly string[]).includes(id);
/** The dodecahedra and their relatives of one engine share one app. */
const isDodeca = (id: string): id is DodecaId => (DODECA_IDS as readonly string[]).includes(id);
const isBigminx = (id: string): id is BigminxId => (BIGMINX_IDS as readonly string[]).includes(id);
const boot =
  puzzle === null
    ? startLanding()
    : isGem(puzzle)
    ? import('./gem/app').then((m) => m.start(ctx, puzzle))
    : isIcosaId(puzzle)
    ? import('./icosa/app').then((m) => m.start(ctx, puzzle))
    : isTetra(puzzle)
    ? import('./tetra/app').then((m) => m.start(ctx, puzzle))
    : isBigminx(puzzle)
    ? import('./bigminx/app').then((m) => m.start(ctx, puzzle))
    : isDodeca(puzzle)
    ? import('./dodeca/app').then((m) => m.start(ctx, puzzle))
    : isPrismId(puzzle)
    ? import('./prisms/app').then((m) => m.start(ctx, puzzle))
    : isClockId(puzzle)
    ? import('./clocks/app').then((m) => m.start(ctx, puzzle))
    : isBandagedId(puzzle)
    ? import('./bandaged/app').then((m) => m.start(ctx, puzzle))
    : isGridModId(puzzle)
    ? import('./gridmods/app').then((m) => m.start(ctx, puzzle))
    : isShapeModId(puzzle)
    ? import('./shapemods/app').then((m) => m.start(ctx, puzzle))
    : isRemoldId(puzzle)
    ? import('./remold/app').then((m) => m.start(ctx, puzzle))
    : isAssortedId(puzzle)
    ? import('./assorted/app').then((m) => m.start(ctx, puzzle))
    : isCubeModId(puzzle)
    ? import('./cubemods/app').then((m) => m.start(ctx, puzzle))
    : puzzle === 'square-1'
    ? import('./square1/app').then((m) => m.start(ctx))
    : puzzle === 'ji-2x2x6-sq2'
    ? import('./camosq2/app').then((m) => m.start(ctx))
    : puzzle === 'kilominx'
    ? import('./kilominx/app').then((m) => m.start(ctx))
    : puzzle === 'master-kilominx'
    ? import('./masterkilominx/app').then((m) => m.start(ctx))
    : puzzle === 'elite-kilominx'
    ? import('./elitekilominx/app').then((m) => m.start(ctx))
    : puzzle === 'kilominx-8x8'
    ? import('./kilominx8/app').then((m) => m.start(ctx))
    : puzzle === 'megaminx'
    ? import('./megaminx/app').then((m) => m.start(ctx))
    : puzzle === 'gigaminx'
    ? import('./gigaminx/app').then((m) => m.start(ctx))
    : puzzle === 'teraminx'
    ? import('./teraminx/app').then((m) => m.start(ctx))
    : puzzle === 'petaminx'
    ? import('./petaminx/app').then((m) => m.start(ctx))
    : puzzle === 'mefferts-4d8'
    ? import('./mefferts4d8/app').then((m) => m.start(ctx))
    : puzzle === 'pyraminx'
    ? import('./pyraminx/app').then((m) => m.start(ctx))
    : puzzle === 'master-pyraminx'
    ? import('./masterpyraminx/app').then((m) => m.start(ctx))
    : puzzle === 'time-machine'
    ? import('./timemachine/app').then((m) => m.start(ctx))
    : puzzle === 'tangram-cube-extreme' || puzzle === 'tangram-cube'
    ? import('./apps/tangram').then((m) => m.start(ctx, puzzle === 'tangram-cube' ? 'original' : 'extreme'))
    : puzzle === 'maltese-gear-cube'
      ? import('./maltese/app').then((m) => m.start(ctx))
      : puzzle === 'davids-gear-cube'
        ? import('./david/app').then((m) => m.start(ctx))
        : puzzle === 'geared-mixup'
          ? import('./geared-mixup/app').then((m) => m.start(ctx))
          : puzzle === 'gear-shift'
            ? import('./gear-shift/app').then((m) => m.start(ctx))
            : puzzle === 'brams-gear-2x2' || puzzle === 'brams-gear-2x2-plus'
              ? import('./bram-gear2/app').then((m) =>
                  m.start(ctx, puzzle === 'brams-gear-2x2-plus' ? 'plus' : 'original'),
                )
              : puzzle === 'mf8-deceth-cube'
                ? import('./deceth/app').then((m) => m.start(ctx))
              : puzzle === 'gear-5x5'
                ? import('./gear5/app').then((m) => m.start(ctx))
                : puzzle === 'gear-3x3'
          ? import('./gear3/app').then((m) => m.start(ctx))
          : puzzle === 'carls-bubbloid-5x5x4'
            ? import('./bubbloid/app').then((m) => m.start(ctx))
          : puzzle === 'carls-bubbloid-4x4x5'
            ? import('./bubbloid4x4x5/app').then((m) => m.start(ctx))
          : puzzle === 'lanlan-mosaic-cube'
            ? import('./mosaic/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-twins-skewb'
            ? import('./twinsskewb/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-skewby-copter-plus'
            ? import('./skewbycopter/app').then((m) => m.start(ctx))
          : puzzle === 'limcube-skewby-copter-extreme'
            ? import('./skewbyextreme/app').then((m) => m.start(ctx))
          : puzzle === 'limcube-discrete-pyraminx'
            ? import('./discretepyraminx/app').then((m) => m.start(ctx))
          : puzzle === 'limcube-3x3-dreidel'
            ? import('./dreidel/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-elite-skewb-cube'
            ? import('./eliteskewb/app').then((m) => m.start(ctx))
          : puzzle === 'dayan-7x7-skewb'
            ? import('./dayan7skewb/app').then((m) => m.start(ctx))
          : puzzle === 'yuxin-multi-skewb-cube'
            ? import('./multiskewb/app').then((m) => m.start(ctx))
          : puzzle === 'mfjs-meilong-polaris'
            ? import('./polaris/app').then((m) => m.start(ctx))
          : puzzle === 'mfjs-meilong-skewb-mixup-1' ||
              puzzle === 'mfjs-meilong-skewb-mixup-2' ||
              puzzle === 'mfjs-meilong-skewb-mixup-3'
            ? import('./skewbmixup1/app').then((m) =>
                m.start(ctx, puzzle === 'mfjs-meilong-skewb-mixup-3' ? 3 : puzzle === 'mfjs-meilong-skewb-mixup-2' ? 2 : 1),
              )
          : puzzle === 'mf8-sunminx'
            ? import('./sunminx/app').then((m) => m.start(ctx))
          : puzzle === 'aj-bauhinia-dodecahedron-ii'
            ? import('./bauhinia2/app').then((m) => m.start(ctx))
          : puzzle === 'clover-octahedron-fragmentation'
            ? import('./cloveroct/app').then((m) => m.start(ctx))
          : puzzle === 'diansheng-dual-octahedron' || puzzle === 'lanlan-4x4-octahedron' || puzzle === 'limcube-hexagram-octahedron'
            ? import('./octahedra/app').then((m) => m.start(ctx, puzzle))
          : puzzle === 'verypuzzle-clover-octahedron'
            ? import('./cloveroctahedron/app').then((m) => m.start(ctx))
          : puzzle === 'lanlan-edge-turning-octahedron'
            ? import('./eto/app').then((m) => m.start(ctx))
          : puzzle === 'timur-gear-octahedron'
            ? import('./gearocta/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-heavens-eyes'
            ? import('./sunfamily/app').then((m) => m.start(ctx, 'heavens-eyes'))
          : puzzle === 'mf8-big-dipper'
            ? import('./sunfamily/app').then((m) => m.start(ctx, 'big-dipper'))
          : puzzle === 'mf8-cullinan-cube'
            ? import('./sunfamily/app').then((m) => m.start(ctx, 'cullinan'))
          : puzzle === 'xj-tutt-starminx'
            ? import('./tuttstarminx/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-void-megaminx-pentultimate'
            ? import('./voidpent/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-void-master-pentultimate'
            ? import('./voidmasterpent/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-vergo-pentagram'
            ? import('./pentagram/app').then((m) => m.start(ctx))
          : puzzle === 'aj-4x4-curvy-dinominx'
            ? import('./curvydino4/app').then((m) => m.start(ctx))
          : puzzle === 'lanlan-gear-megaminx'
            ? import('./gearmegaminx/app').then((m) => m.start(ctx))
          : puzzle === 'mf8-grilles-2'
            ? import('./grilles2/app').then((m) => m.start(ctx))
          : puzzle === 'crazybad-4x4x5'
            ? import('./crazybad/app').then((m) => m.start(ctx))
            : puzzle === 'dayan-bagua-cube'
              ? import('./bagua/app').then((m) => m.start(ctx))
              : puzzle === 'mf8-sun-cube' || puzzle === 'mf8-sun-cube-bandaged'
                ? import('./sun/app').then((m) =>
                    m.start(ctx, puzzle === 'mf8-sun-cube-bandaged' ? 'bandaged' : 'standard'),
                  )
                : puzzle === 'mf8-quantum-cube-v1' ||
                    puzzle === 'mf8-quantum-cube-v2' ||
                    puzzle === 'mf8-quantum-cube-v3' ||
                    puzzle === 'mf8-quantum-cube-v4'
                  ? import('./quantum4/app').then((m) =>
                      m.start(ctx, puzzle.slice(-2) as 'v1' | 'v2' | 'v3' | 'v4'),
                    )
                : puzzle === 'mf8-duo-axis-cube'
                  ? import('./duoaxis/app').then((m) => m.start(ctx))
                : puzzle === 'galaxy-hexastar-prism'
                  ? import('./hexastar/app').then((m) => m.start(ctx))
                : puzzle === 'pitcher-insanity-cube'
                  ? import('./insanity/app').then((m) => m.start(ctx))
                  : puzzle === 'lanlan-andromeda-cube'
                    ? import('./andromeda/app').then((m) => m.start(ctx))
                    : puzzle === 'lanlan-master-clover-cube'
                      ? import('./masterclover/app').then((m) => m.start(ctx))
                    : puzzle === 'aj-clover-mastermorphix-plus'
                      ? import('./ajmorphix/app').then((m) => m.start(ctx))
                    : puzzle === 'lanlan-butterflower-cube'
                      ? import('./butterflower/app').then((m) => m.start(ctx))
                    : puzzle === 'lanlan-sunflower-cube'
                      ? import('./sunflower/app').then((m) => m.start(ctx))
                      : puzzle === 'lanlan-flower-copter'
                        ? import('./flowercopter/app').then((m) => m.start(ctx))
                        : puzzle === 'dayan-shuangfeiyan'
                      ? import('./shuangfeiyan/app').then((m) => m.start(ctx))
                      : puzzle === 'dayan-biyiniao'
                        ? import('./biyiniao/app').then((m) => m.start(ctx))
                        : puzzle === 'moyu-puppet-cube-1' || puzzle === 'moyu-puppet-cube-2'
                    ? import('./puppet/app').then((m) =>
                        m.start(ctx, puzzle === 'moyu-puppet-cube-2' ? 'v2' : 'v1'),
                      )
                    : puzzle === 'cuboids'
                      ? import('./cuboids/app').then((m) => m.start(ctx))
                      : puzzle === 'mixup'
                        ? import('./mixup/app').then((m) => m.start(ctx))
                        : import('./curvy/app').then((m) => m.start(ctx, puzzle === 'curvy-copter' ? 'cc' : 'plus'));
boot.catch((err: unknown) => {
  console.error(err);
  root.classList.remove('is-landing');
  ctx.panelEl.textContent = 'Sorry, the puzzle failed to load. Try reloading the page.';
});
