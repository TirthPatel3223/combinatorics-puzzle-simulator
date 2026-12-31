# Fast pages: what is worked out ahead

A puzzle page used to cut its pieces with mesh booleans, find its cells by sampling, and search for its first scramble while the visitor waited. That took up to five seconds. Now it is done once, by `npm run bake`, and the results are files in `public/geometry` (gzip; named after the puzzle and the hash of what is in them).

| File | What | Read by |
|---|---|---|
| `<puzzle>-<hash>.geo` | the cut geometry, with thinned-out triangles (no surface moves by more than a tenth of a pixel) | `baked()` in `src/render/baked.ts` |
| `<puzzle>.model-<hash>.geo` | pieces, cells and neighbours that take long to find | `stored()` in `src/render/modelStore.ts` |
| `<puzzle>.scrambles-<hash>.geo` | up to 24 scrambles, for puzzles that need more than 20 ms to find one | `readyScramble()` and `scrambleNow()` in `src/render/readyScrambles.ts` |

`tools/bake/index.json` lists the files and, for every engine, a fingerprint of the code they come from.

## When to run it

Run `npm run bake` after a change to an engine or for a new puzzle, and commit `public/geometry` and `tools/bake/index.json`. It redoes only what is out of date. `-- <engine or puzzle>`, `-- --all`, `-- --models` and `-- --scrambles` choose something else. `BAKE_PAGES=2` opens fewer pages at once, for when memory is short.

Nothing breaks without it: files of changed code are left out of the build, and the page works everything out itself, as slowly as before. `tests/baked.test.ts` fails then, so a deploy does not go out like that.

`npm run bake -- --check` writes nothing. It cuts every puzzle again with the last digits of `Math.sin` and the like changed, and compares. Browsers differ in those digits. If a list is sorted by numbers that are equal up to rounding, its order differs too, and a file made in one browser would not fit the page in another. Round before you sort.

## Scrambles

- The first click plays a stored scramble at once. They come from the same generator as all others. Engines with a scramble worker have a new one ready by the next click; the others use up the stored ones first.
- `src/ui/scramblePace.ts` plays every scramble in at most about 5 seconds. The animation loop of an app calls `pace.run(animator, now)`, not `animator.update(now)`. Short scrambles keep the puzzle's own speed. Long ones run faster, and no move is left out.
- What a generator returns must be plain data (JSON), or it cannot be stored.

## The rest

- `src/main.ts` asks for the files of a puzzle before the puzzle's code has arrived.
- Resting on a tile in the library lets the browser prepare that page (speculation rules in `index.html`, for links with `data-ahead`), so the click shows it at once. Chrome and Edge do this; others load the page as usual.
- `tools/perf/bench.mjs` measures loading and scrambling of all puzzles in headless Chrome, `tools/perf/profile.mjs` looks into one.

## Numbers that count vertices or triangles

Packing joins and thins out triangles, so a number such as "the stickers start at vertex 1700" would point to the wrong place afterwards. `geometryPack.ts` brings `stickersFrom`, `bodyVerts` with `stickers`, and `dullIndices` up to date. Any number it does not know, on a mesh or beside one, stops the bake. Look at the puzzle after baking a new engine: a mistake here shows only in the picture.

## Tests in the deploy

`npm test` runs all tests. The deploy (`.github/workflows/deploy.yml`) spreads them over 18 machines and builds the site beside them. The site goes out only if everything passes.

- **What runs:** a test file that has passed is not run again until its own code or the code it uses changes, the installed packages or the test settings. `tools/test/fingerprint.mjs` bundles each test file, which leaves out what it does not use, so a comment or a new function in a shared file changes nothing for the others. Files that read others from the disk always run.
- **Where it runs:** `tools/test/deal.mjs` deals the files out by how long each took the last time, and cuts long ones into parts by their single cases. `tools/test/parts.mjs` is the vitest runner that runs one part. The times come from the last deploy, or from `tests/timings.json` (`npm run test:time` renews it) for files it does not know.
- **What it remembers:** GitHub's cache keeps the ledger between deploys: what passed, how long it took, and which ready-made files each test reads. Without it, all run.
- **Ready-made files in tests:** `tests/ready.ts` gives tests the models, cut pieces and scrambles that the page loads, as long as they fit the code. `tests/baked.test.ts` checks that they do. `LIVE=1 npm test` works everything out instead. The machines check out without `public/` and fetch only what their tests read. Tests that look at `public/` run beside the build, which has it.
- **Overlap checks:** `tools/test/overlap.ts` measures what two solids share once for each way they lie to each other, however often that comes up in a scramble. Use it in new overlap tests.
- **Everything regardless:** start the workflow by hand and tick "Run all tests". That also works out all models and pieces instead of reading the ready-made ones, so it takes longer. On another branch than `main` the workflow tests and builds but does not deploy.
