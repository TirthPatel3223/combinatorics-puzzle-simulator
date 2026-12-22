import { REPO_URL, SCANNER_REPO_URL, SCANNER_URL, SOLVER_URL } from './content';

/** The About page (`?page=about`): who made the site, what the simulators are for, the solvers, and the Puzzle Lens scanner. */

const out = (href: string, text: string, cls = 'lp-link') =>
  `<a class="${cls}" href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

/** Outline icons from Lucide (ISC licence), the set the author's own website uses. */
const ICONS = {
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" />',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect width="4" height="12" x="2" y="9" /><circle cx="4" cy="4" r="2" />',
  mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" /><rect x="2" y="4" width="20" height="16" rx="2" />',
};

const contact = (href: string, icon: keyof typeof ICONS, label: string) =>
  `<a class="btn btn--ghost" href="${href}"${href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener noreferrer"'}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg>
            ${label}</a>`;

export function aboutHtml(base: string): string {
  return /* html */ `
    <section class="lp-me">
      <div class="lp-me__text">
        <h1>Tirth Patel</h1>
        <p class="lp-lead">I’m interested in combinatorics and reinforcement learning, and in bringing the two together to
          solve combinatorial problems: ones with more possibilities than there are atoms in the observable universe.</p>
        <p>I did my Master of Science in Business Analytics at UCLA Anderson and my Bachelor of Technology in Chemical
          Engineering at IIT Madras.</p>
        <div class="lp-cta">
          ${contact('https://github.com/TirthPatel3223', 'github', 'GitHub')}
          ${contact('https://www.linkedin.com/in/tirthpatel3223', 'linkedin', 'LinkedIn')}
          ${contact('mailto:tirthpatel3223@gmail.com', 'mail', 'Email')}
        </div>
      </div>
      <div class="lp-me__portrait">
        <img class="lp-only-light" src="${base}landing/portrait-light.webp" alt="Portrait of Tirth Patel drawn in blue letters" width="1224" height="1221" loading="lazy" />
        <img class="lp-only-dark" src="${base}landing/portrait-dark.webp" alt="Portrait of Tirth Patel drawn in blue and white letters" width="1224" height="1221" loading="lazy" />
      </div>
    </section>

    <article class="lp-article">
      <h2>These puzzles are here to train a solver</h2>
      <p class="lp-lead">I’m working on neural networks that solve twisty puzzles. Right now each puzzle needs networks of
        its own. The goal is one general network that solves many puzzles, including ones it was never trained on.</p>
      <p>A network like that has to learn from a lot of different puzzles, and every one of them has to be right. If a model
        allows a turn that the real puzzle blocks, the network learns something false. So the puzzles on this site are
        rebuilt from real ones, down to where they are cut and which turns get stuck. You can play with the same models the
        solvers use.</p>

      <h3>What the solvers take from this site</h3>
      <dl class="lp-uses">
        <div>
          <dt>Pieces and moves</dt>
          <dd>The 3D models are exported with their pieces, stickers and turns, and the solver turns that into tables it can
            search and train on.</dd>
        </div>
        <div>
          <dt>Rules</dt>
          <dd>The solver has its own fast copy of the rules for the cuboids and mixup cubes. It was compared with the models
            here on 4.2 million checks of whether a turn is allowed, and they agreed on all of them.</dd>
        </div>
        <div>
          <dt>Proof</dt>
          <dd>A solution can be played back on the model here, move by move, to confirm that the puzzle really ends up solved.</dd>
        </div>
      </dl>

      <h3>How far the solvers are</h3>
      <p>The solvers that work today split a puzzle into stages. Small stages are looked up in exact tables, and a neural
        network handles each stage that is too big for one. This has solved the Maltese Gear Cube, which has about
        4.5 × 10<sup>58</sup> positions, and both Tangram Cubes, from scrambles thousands of moves long.</p>
      <p>The general network is still in progress. The code and the measurements so far are in the
        ${out(SOLVER_URL, 'solver’s repository')}.</p>
    </article>

    <section class="lp-section lp-lens" id="scanner">
      <div class="lp-lens__text">
        <h2>Puzzle Lens, the scanner</h2>
        <p>A solver can’t start until it knows where everything on the puzzle is. For a Maltese Gear Cube that means 144
          values, and typing them in is slow and easy to get wrong. Puzzle Lens reads them from photos of the puzzle in your
          hands.</p>
        <ol class="lp-steps lp-steps--plain">
          <li><span>Take six photos, one of each face, in any order.</span></li>
          <li><span>Check what it read on a 3D model, and fix any mistakes.</span></li>
          <li><span>Follow the solution one move at a time.</span></li>
        </ol>
        <p>It runs in your browser, and downloads its networks first (85 MB for the Maltese Gear Cube). It reads that cube
          best. The Tangram Cube Extreme and Curvy Copter Plus also work, but expect to correct some stickers.</p>
        <div class="lp-cta">
          ${out(SCANNER_URL, 'Open Puzzle Lens', 'btn btn--primary')}
          ${out(SCANNER_REPO_URL, 'Its code on GitHub', 'btn btn--ghost')}
        </div>
      </div>
      <a class="lp-lens__shot" href="${SCANNER_URL}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">
        <img src="${base}landing/puzzle-lens.webp" alt="" width="1600" height="1000" />
      </a>
    </section>

    <section class="lp-section lp-about">
      <h2>Where the models come from</h2>
      <div class="lp-about__text">
        <p>Each model is rebuilt from photos and published descriptions of the real puzzle, including where it is cut and
          how its gears mesh. The ${out(`${REPO_URL}/tree/main/docs`, 'build notes')} give the sources and say which details
          are still a guess.</p>
        <p>The puzzles belong to the people who designed and made them. If you like one here, buy the real one.</p>
      </div>
    </section>`;
}
