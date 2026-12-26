import { DISCLAIMER_HTML } from '../ui/credits';
import { LIBRARY_CATEGORIES, PUZZLE_LIBRARY } from '../ui/puzzleLibrary';
import { type PuzzleSwitcherHandle, mountPuzzleSwitcher } from '../ui/puzzleSwitcher';
import { aboutHtml } from './about';
import { CONTROLS, DEMOS, FAMILY_GROUPS, NEW_PUZZLE_URL, PAGE_NOTES, PLAYBOOK_URL, REPO_URL } from './content';
import { type DemoStep, mountDemo } from './demo';

/**
 * The landing page (what the site is, a puzzle to try, the kinds of puzzle there are, and the controls) and the
 * About page, which share a top bar and footer.
 */
export type LandingPage = 'home' | 'about';

const letter = (i: number) => String.fromCharCode(65 + i);

/** Ends both pages: how a puzzle that isn't here yet can get here. */
const ADD_PUZZLE_HTML = /* html */ `
    <section class="lp-section lp-add" id="add">
      <h2>Is a puzzle missing?</h2>
      <p class="lp-sub">I’m still adding puzzles. If there’s one you’d like to see here, open a request on GitHub with its name,
        who makes it, and clear photos or a video of it turning. Photos taken straight at a face help the most, because the
        cuts are measured from them.</p>
      <p class="lp-sub">You can also build one yourself. The guide covers each step, from measuring the cuts to checking the
        finished model against photos.</p>
      <div class="lp-cta">
        <a class="btn btn--primary" href="${NEW_PUZZLE_URL}" target="_blank" rel="noopener noreferrer">Request a puzzle</a>
        <a class="btn btn--ghost" href="${PLAYBOOK_URL}" target="_blank" rel="noopener noreferrer">Read the build guide</a>
      </div>
    </section>`;

/** The top bar and footer around a page's own content. */
export function pageHtml(page: LandingPage, base: string): string {
  // On the home page the section links only scroll; elsewhere they open it first.
  const home = page === 'home' ? '' : './';
  return /* html */ `
  <header class="lp-top">
    <a class="lp-logo" href="./"${page === 'home' ? ' aria-current="page"' : ''}>
      <img src="${base}favicons/home.svg" alt="" width="34" height="34" />
      <span>Twisty Puzzles</span>
    </a>
    <nav class="lp-nav" aria-label="Site">
      <a href="?page=about"${page === 'about' ? ' aria-current="page"' : ''}>About</a>
      <a href="${home}#kinds">Puzzles</a>
      <a class="lp-nav__wide" href="${home}#how">How to use it</a>
      <a class="lp-nav__wide" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub</a>
    </nav>
  </header>
  <main>${page === 'home' ? homeHtml(base) : aboutHtml(base)}${ADD_PUZZLE_HTML}</main>
  <footer class="lp-foot">${DISCLAIMER_HTML}</footer>`;
}

function homeHtml(base: string): string {
  const total = PUZZLE_LIBRARY.length;
  const count = (category: string) => PUZZLE_LIBRARY.filter((e) => e.category === category).length;
  const picture = (name: string) => `${base}landing/${name}.webp`;

  return /* html */ `
    <section class="lp-hero">
      <div class="lp-hero__text">
        <h1>Turn ${total} twisty puzzles in your browser</h1>
        <p class="lp-lead">These are 3D simulators of real puzzles: gear cubes, Skewbs, Megaminxes, cuboids and
          stranger things. Every one can be turned, scrambled and undone, and there is nothing to install.</p>
        <div class="lp-cta">
          <button type="button" class="btn btn--primary" data-library>Browse all puzzles</button>
          <button type="button" class="btn btn--ghost" data-random>Open a random one</button>
        </div>
        <div class="lp-try">
          <h2>Try the controls</h2>
          <ol class="lp-steps">
            <li data-step="look"><span>Drag the puzzle to look around it.</span></li>
            <li data-step="turn"><span><span class="lp-mouse">Click</span><span class="lp-touch">Tap</span> a piece to turn that part.</span></li>
            <li data-step="back" class="lp-mouse"><span>Hold <kbd>Shift</kbd> and click to turn it the other way.</span></li>
          </ol>
          <p class="lp-steps__done" data-steps-done role="status"></p>
        </div>
      </div>

      <div class="lp-demo" data-demo-host>
        <div class="lp-demo__stage" data-demo="stage">
          <img class="lp-demo__poster" data-demo="poster" src="${picture(DEMOS[0].picture)}" alt="" />
          <p class="lp-demo__status" data-demo="status" role="status"></p>
        </div>
        <div class="lp-demo__bar">
          <strong data-demo="name">${DEMOS[0].name}</strong>
          <button type="button" class="btn btn--ghost" data-press="scramble">Scramble</button>
          <button type="button" class="btn btn--ghost" data-press="reset">Reset</button>
          <a class="lp-link" data-demo="open" data-ahead href="?${DEMOS[0].query}">Open its page</a>
        </div>
        <div class="lp-picks" role="group" aria-label="Puzzle to try">
          ${DEMOS.map(
            (d, i) => `<button type="button" class="lp-pick" data-pick="${i}" aria-pressed="${i === 0}" aria-label="${d.name}" title="${d.name}">
              <img src="${picture(d.picture)}" alt="" width="60" height="60" />
            </button>`,
          ).join('')}
        </div>
      </div>
    </section>

    <section class="lp-section" id="kinds">
      <h2>Puzzles, sorted by how they turn</h2>
      <p class="lp-sub">Puzzles in the same group play alike. Pick a group to see what’s in it.</p>
      ${FAMILY_GROUPS.map(
        (g) => `<h3 class="lp-group">${g.title}</h3>
      <div class="lp-tiles">
        ${g.families
          .map(
            (f) => `<button type="button" class="lp-tile" data-library="${f.category}">
            <img src="${picture(f.picture)}" alt="" width="220" height="220" loading="lazy" />
            <span class="lp-tile__text">
              <span class="lp-tile__name">${f.name} <span class="lp-tile__n">${count(f.category)}</span></span>
              <span class="lp-tile__what">${f.text}</span>
            </span>
          </button>`,
          )
          .join('')}
      </div>`,
      ).join('')}
    </section>

    <section class="lp-section" id="how">
      <h2>How a puzzle page works</h2>
      <p class="lp-sub">Every puzzle opens on a page like this one. The puzzle is on the left (on a phone, on top) and its controls are beside it.</p>
      <div class="lp-page">
        <figure class="lp-page__shot">
          <img class="lp-page__light" src="${picture('screen-light')}" alt="The Pyraminx page: the scrambled puzzle with its control panel" width="1600" height="1375" loading="lazy" />
          <img class="lp-page__dark" src="${picture('screen-dark')}" alt="The Pyraminx page: the scrambled puzzle with its control panel" width="1600" height="1375" loading="lazy" />
          ${PAGE_NOTES.map((n, i) => `<span class="lp-mark" style="left:${n.x}%;top:${n.y}%" aria-hidden="true">${letter(i)}</span>`).join('')}
        </figure>
        <ol class="lp-notes">
          ${PAGE_NOTES.map(
            (n, i) => `<li><span class="lp-mark" aria-hidden="true">${letter(i)}</span><div><h3>${n.title}</h3><p>${n.html}</p></div></li>`,
          ).join('')}
        </ol>
      </div>

      <h3 class="lp-controls__title">Controls</h3>
      <table class="lp-controls">
        <thead><tr><th scope="col">To</th><th scope="col">Mouse and keyboard</th><th scope="col">Touch</th></tr></thead>
        <tbody>
          ${CONTROLS.map(
            (c) => `<tr><th scope="row">${c.action}</th><td data-on="Mouse">${c.mouse}</td><td data-on="Touch">${c.touch}</td></tr>`,
          ).join('')}
        </tbody>
      </table>
    </section>

    <section class="lp-section lp-about">
      <h2>Why this site exists</h2>
      <p class="lp-sub">These models are also what my puzzle-solving neural networks learn from. The About page explains that
        project, and Puzzle Lens, which scans a real puzzle from photos so a solver can work on it.</p>
      <div class="lp-cta"><a class="btn btn--ghost" href="?page=about">Read about the project</a></div>
    </section>`;
}

export function start(which: LandingPage): void {
  const base = import.meta.env.BASE_URL;
  const page = document.createElement('div');
  page.className = 'lp';
  page.innerHTML = pageHtml(which, base);
  document.getElementById('app')!.remove();
  document.body.append(page);
  // On puzzle pages this button floats over the 3D view.
  page.querySelector('.lp-top')!.append(document.getElementById('theme-toggle')!);

  // The library without its usual pill: the home page has its own buttons for it, and / opens it on both.
  const library = mountPuzzleSwitcher(document.createElement('nav'), null, new URLSearchParams(), base);
  if (which === 'about') {
    document.title = 'About · Twisty puzzles';
  } else {
    startHome(page, base, library);
  }
  // The page is built after loading, so a link to one of its sections has to be followed here.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}

function startHome(page: HTMLElement, base: string, library: PuzzleSwitcherHandle): void {
  page.querySelectorAll<HTMLButtonElement>('[data-library]').forEach((b) =>
    b.addEventListener('click', () => {
      const category = LIBRARY_CATEGORIES.find((c) => c.id === b.dataset.library);
      library.open(category?.id ?? 'all');
    }),
  );
  page.querySelector('[data-random]')!.addEventListener('click', () => {
    location.href = PUZZLE_LIBRARY[Math.floor(Math.random() * PUZZLE_LIBRARY.length)].href;
  });

  const done = page.querySelector<HTMLElement>('[data-steps-done]')!;
  const onStep = (step: DemoStep) => {
    page.querySelector(`[data-step="${step}"]`)?.classList.add('is-done');
    const left = [...page.querySelectorAll<HTMLElement>('[data-step]:not(.is-done)')].filter((li) => li.offsetParent);
    if (left.length === 0) done.textContent = 'That’s it. The other puzzles work the same way.';
  };
  mountDemo(page.querySelector<HTMLElement>('[data-demo-host]')!, { base, onStep });
}
