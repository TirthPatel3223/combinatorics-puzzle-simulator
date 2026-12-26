import { REPO_URL, SCANNER_REPO_URL, SCANNER_URL, SOLVER_URL } from './content';

/** The About page (`?page=about`): what the simulators are for, the solvers, and the Puzzle Lens scanner. */

const out = (href: string, text: string, cls = 'lp-link') =>
  `<a class="${cls}" href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

export function aboutHtml(base: string): string {
  return /* html */ `
    <article class="lp-article">
      <h1>These puzzles are here to train a solver</h1>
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
        network handles each stage that is too big for one.</p>
      <p>The largest puzzle solved so far is the MF8 Skewby Copter Plus, from any scramble that leaves it cube-shaped. That is
        about 7.6&nbsp;×&nbsp;10<sup>92</sup> positions, more than the number of atoms in the observable universe. The same method has
        solved the Maltese Gear Cube (about 4.5&nbsp;×&nbsp;10<sup>58</sup>), the Megaminx and both Tangram Cubes.</p>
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
