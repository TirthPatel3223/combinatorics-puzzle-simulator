# Playbook: adding a real twisty puzzle to this site

For an agent given only a puzzle's name and told to follow this file. Do the whole job without waiting to be walked through it: research the real puzzle, model its cuts, build the engine, render it, wire it into the site, add an animated scramble, and prove the model against photos of the real thing. Sections 0–8 are the workflow, in order; section 9 is a reference of techniques and gotchas from earlier builds. Numbers here are defaults that worked before, not laws: adapt them to the puzzle and say why.

**The one rule:** get the geometry and sticker shapes from real photos of the exact puzzle *before* building rendering or UI, and **finish by laying renders of the final 3D model over those photos**. Never invent piece shapes, cut depths or gear ratios from move logic or sibling puzzles alone. A synthetic model can pass every group-theory and overlap test and still look nothing like the real puzzle.

## Definition of done

- [ ] Identity settled (maker, name, version, designer, year); sources listed in `docs/<puzzle>.md`.
- [ ] Every move the real puzzle makes, at the real angles and stops, and no move it can't make.
- [ ] Cut geometry fitted to real photos; every free parameter in one config constant, with how it was fitted.
- [ ] Stickers centred on their pieces, one uniform visible black border on every side.
- [ ] Tab, library entry, favicon and README row; Corner / Face-on / Edge views (a flat puzzle of turning tiles: Front only; a clock: Front / Back); panel looks like the other puzzles'; nothing spills out of its box at desktop or phone width; no console errors.
- [ ] **Scramble** plays every move of a real sequence from solved, lists it, mixes measurably, and undo returns to solved.
- [ ] **Layover:** the final meshes rendered face-on over ≥ 2 independent real face-on photos, Dice ≥ 0.85 on each, per-family scores, sheet saved under `fit-out/<puzzle>/`.
- [ ] `npm test` and `npm run build` pass.
- [ ] Final report: Dice table, what is still a guess, known limits.

## 0. Start from the closest puzzle already built

- Skim the README table and `src/`. Find the puzzle that works most like the new one and read its `docs/` page. Copy its folders (`src/<x>`, `tests/<x>`, `tools/<x>`) and change what differs; don't rebuild from scratch. Rough map:
  - planar face/slice turns, cuboids: `cuboids`, `eliteskewb`, `grilles2`
  - spherical cuts, corner turning: `bubbloid`, `mosaic`, `masterclover`
  - cone cuts, edge turning, jumbling: `curvy`, `twinsskewb`, `skewbyextreme`, `deceth`
  - gears: `maltese`, `mixup`, `david`, `gear3`, `gear5`
  - shape-shifting: `square1`, Tangram (`apps/tangram.ts` + `puzzle/`), `crazybad`
  - many tilted axes, jumbling only: `andromeda`, `insanity`, `hexastar`
- Work on a branch or worktree: `main` often has someone's uncommitted work. **Pushing `main` deploys the live site**, so merge and push only when the user asks.
- Long builds outlive a session: keep a short status note (memory) of what is settled, what is guessed and what is next.

## 1. Research the real puzzle (web and YouTube)

Answer these, citing a source for each, and mark anything unconfirmed as a guess:

- identity, and which lookalikes it is *not* ("Mixup", "Gear", "Plus", "Extreme" are reused a lot; one photo of the wrong puzzle ruins a fit);
- axes, layers per axis, turn angles and jumbling stops; cut type (plane, cone, sphere);
- behaviour: doctrinaire, bandaged, shape-shifting or jumbling (users often say "jumbling" for shape-shifting; check);
- piece types and counts, stickers per face, colour scheme and its handedness, size in mm;
- notation, published algorithms, and **how people scramble it by hand**.

Where to look:

- **Twisty Puzzles museum:** `https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=N` (the `cgi-bin` URLs and plain curl are blocked; use the browser). Description, section, mechanism name, piece signature (Nortmann's `PieceSignature.pdf`). Photos download as `https://twistypuzzles.com/museum/large/NNNNN-0k.jpg`.
- **Forums and wikis:** the twistypuzzles.com forum (search the title directly; general web search misses threads), Jaap's Puzzle Page, Ruwix, Speedsolving wiki, Jim Storer's archive (`cs.brandeis.edu/~storer/JimPuzzles/`: solved, one-move and scrambled photos).
- **Maker and shops:** product pages can state geometry outright ("cut at 32 degrees"), and assembly PDFs show the mechanism. Shopify stores expose `…/products/<handle>.json` with every image URL; if a shop returns 403/429, use the browser. Collect white-body photos too: they show bevels and recesses that black plastic hides.
- **YouTube** (reviews, unboxings, tutorials, solves). Use the browser tool: open the video, read the description and chapters (algorithms often live there) and the transcript ("Show transcript"; fetching the caption URL directly has come back empty). Seek and pause to capture **face-on frames** (layover input), **mid-turn frames** (stops, gear engagement), **one move from solved**, and **scrambled frames** (which stickers move together). Note video ID and timestamp for every frame used.
- **Prove piece ownership** from 3–5 scrambled photos: an inner sticker that always moves with, and keeps the colour of, a neighbour is part of that piece.
- Skip 3D models with no-AI or restrictive licences; prefer photos and first principles.

Keep downloads in gitignored `dev-assets/<puzzle>/photos/` with a short sources list. Keep research proportionate: once photos and a first layover settle the cuts, stop and build.

**Asking the user.** Don't block on questions. If something can't be settled (no usable face-on photo, sources disagree on the mechanism, a direction only an owner can check), carry on with a recorded best guess and ask in one batch: whether they own it, a straight-on face photo, a solved photo from two opposite corners, a video of each move type (for gears, one turn held half way), edge length and cut distance, and 10-second physical checks ("turn the top clockwise: which way does the front gear spin?").

## 2. Model the cuts (the critical step)

1. **Parametric model.** Write every cut as a surface (plane `n·x = d`, cone, sphere) grouped by axis and layer. Symmetry usually leaves 1–5 unknowns.
2. **Predict, then count.** Compute the lines each cut leaves on a face, count shapes per face and pieces per type, and compare with the research. A wrong family of guesses can match some counts; check all of them.
3. **Rectify photos.** Map 3–4 independent near-face-on photos onto the canonical face with a symmetry-constrained homography. Check the residual first (30–50 px means the corner picks are wrong). Scale from the outer plastic edges, not the stickers. Measure photo-to-photo disagreement to know the noise floor.
4. **Fit by optimisation when there are curves or many cuts.** Don't eyeball:
   - *Forward model:* parameters → predicted groove curves, or a rasterised sticker mask, on the rectified face.
   - *Objective:* chamfer distance from the predicted curves to the photo's groove centre lines (dark gaps found with OpenCV), or blurred-mask pixel loss / Dice.
   - *Optimiser:* `scipy.optimize.least_squares` for a few smooth parameters; a grid or differential evolution over discrete choices (plane vs cone vs sphere, which symmetry orbit, mirror-image axis set), then a local refine; coordinate descent on Dice when the score isn't smooth.
   - *Model selection:* fit every plausible family and keep the one that is clearly better, not just slightly. Spheres beat cones on the Master Clover; a near-duplicate plane family explained the Hexastar's sides but scored 34 vs 10.4 on the top.
   - *Hold out:* fit on one photo or face type, then test on another before building anything.
   - *Snap:* compare fitted values with "nice" ones (1/3, golden ratio, arccos(1/3), a maker-stated angle) and keep the one the photos support.
5. **Prototype numerically.** A small Python prototype (cells, clearances, stops, the action of known algorithms) catches mechanism errors before any TypeScript. Reuse its numbers in tests.
6. **Exit:** fitted values in `config.ts` with a comment saying how they were fitted; predicted counts match the research.

See §9 for handedness, hidden bevels, jumble angles and sticker-outline fitting.

## 3. Engine (pure TypeScript, no DOM)

- Pieces as cells of the cut arrangement: sign combinations of the cuts per layer, H-representation and vertex enumeration for planar cuts; mesh booleans (`manifold-3d`) or constraint lists for curved cuts. Build only distinct shapes and place copies with the symmetry group.
- State: for doctrinaire puzzles with axes through the centre, an orientation index into a finite rotation group with integer multiplication tables. For jumbling or partial angles, interned exact matrices (keyed to 1e-9) and stops computed exactly. For geared mixups, (slot, k) with move tables. Details in §9.
- A move is a region plus a rotation. Legality: no piece straddles the region boundary; for bandaging, also sweep the turn and block on real collisions.
- Separate, testable modules: notation parsing, scramble, undo/redo history, animation queue.

## 4. Render and stickers

- Bodies: inset each face polygon in its own plane and hull it (planar), or subtract swept fillets from exact solids (curved). Matte stickers and plastic: reuse `src/render/vinylSticker.ts` and the recipe the other puzzles use; `NeutralToneMapping`.
- **Stickers are centred with one uniform margin:** the black has to *look* equally wide on every side. One sees a piece end at the middle of its rounded edge, so a slanting cut or a rounder outer edge needs another inset than a right-angled cut: `edgeLoss` in `src/render/crisp.ts` gives the difference. Corners are cut crisp: `crispCorner(border, most)`, at most 0.3 of the border. Do not round the puzzle's own edges so much that their stickers have to keep further away than from the cuts, even if the real one does.
- **Check every puzzle:** `node tools/stickers/audit.mjs <out> [ids]` measures the border round every sticker in the browser (margin, how lopsided, how round the corners), `--masks` draws them, and `node tools/stickers/shots.mjs <out> [ids]` photographs the puzzles on sheets.
- Check it numerically: ray-cast the plastic rim around every sticker and report min/max width per sticker; on a fitted puzzle, also fit the margins to the photos. Test that no sticker overhangs its body and none split into islands (§9, narrow necks).
- Interaction: fixed camera, trackball rotation of the puzzle root, click-to-turn picking the nearest handle, hover highlight.

## 5. UI: wire it in and make it look right

- **Wiring:** a line in `src/apps/loader.ts`; an entry in `PUZZLE_TABS` (`src/ui/puzzleTabs.ts`); an entry in `NON_CUBOID_ENTRIES` (`src/ui/puzzleLibrary.ts`) (name, texts, favicon) and its id in the section of `src/ui/classification.ts` where its family stands, or, if it is another puzzle with other stickers, in that puzzle's family in `src/ui/variants.ts`; `public/favicons/<id>.svg` rendered from the real meshes (`tools/<puzzle>/favicon.gen.ts`, using `tools/favicons/svgRaster.ts`); the slow parts wrapped in `baked()`, `stored()` and `scrambleNow()`, then `npm run bake` ([ready-made-files.md](ready-made-files.md)); `pace.run(animator, now)` in the animation loop; update the tab and library counts in `tests/puzzleTabs.test.ts`; a README row.
- **Panel:** copy the closest puzzle's `ui/panel.ts` and `ui/keyboard.ts` so controls look and behave the same: exactly three views (Corner, Face-on, Edge), undo/redo, notation input, scramble, reset, move list, keyboard shortcuts. Use the shared classes in `src/styles.css`; if you must change shared CSS, recheck the other tabs.
- **Check it in a real browser** (`npm run dev -- --port <free port>`, browser tool), at desktop width and at 390 px:
  - press every button, turn every axis by click, drag and keyboard, run a scramble, undo all of it;
  - fill the move list with a long scramble and type a long notation string; check long labels and tooltips;
  - run an overflow check and fix anything it finds:
    ```js
    [...document.querySelectorAll('body *')].filter(e => {
      const r = e.getBoundingClientRect(), p = e.parentElement?.getBoundingClientRect();
      const clipped = e.scrollWidth > e.clientWidth + 1 && !/auto|scroll/.test(getComputedStyle(e).overflowX);
      const outside = p && r.width > 0 && (r.right > p.right + 1 || r.left < p.left - 1);
      return clipped || outside;
    }).map(e => e.className || e.tagName)
    ```
  - take screenshots and look at them; read the console (no errors or warnings).
  - Stop the dev server you started.

## 6. Scramble

- **Always a real move sequence from solved.** List every move and animate every one (speed playback up for long scrambles, e.g. a `scrambleMoveMs` timing). Never jump to a random state and animate a few turns.
- **Pick the method by puzzle class:**
  - *Doctrinaire:* random turns, no immediate cancellations or redundant same-axis runs (or a standard random-state scramble if one exists, as on the Square-1).
  - *Bandaged, jumbling, shape-shifting:* random turns lock up or leave orbits unmixed. Scramble the way owners do by hand (from tutorials and forum posts): mix while the shape is kept, then apply algorithms in random orientations, then shape-changing or jumbling stops. Use published algorithms where they exist; otherwise find them on the engine itself by searching short commutators `A B A' B'` and conjugates `A B A'` (breadth-first or beam search) for sequences that move pieces plain turns can't. Every move must be legal in the engine. Say in the docs which algorithms were generated.
- **Measure mixing** over several seeds: share of pieces off their home slot, orientation spread, every piece orbit touched. Pick the length from where those numbers stop rising.
- **Keep the page responsive:** if building a scramble takes more than ~50 ms, build it in a Web Worker (`scrambler.ts` pattern, e.g. `src/insanity/`), with a synchronous fallback.
- **Tests:** a seeded scramble is deterministic, replays from its own text to the same state, and undoes to solved.

## 7. Verify: the photo layover is the final gate

- **Unit tests:** piece and sticker counts; shapes per face; volumes sum to the solid; single watertight components; face-pattern edges on the predicted lines; move orders; published algorithms do what their authors say (exact pieces changed); random walk + inverse = solved; legality and blocked sets; notation round-trips; undo/redo through the real animator.
- **Overlaps:** intersect the exact solids at rest (solved and scrambled) and part way through turns; worst case under 0.01 mm³, and report any real contact.
- **Layover (mandatory):**
  1. Render the *final* meshes (rounded bodies and stickers, not a 2D blueprint) face-on, orthographic, headless in Node, mapping the face onto a fixed pixel square (`tools/skewby-extreme/render.gen.ts` is a template).
  2. Rectify each real face-on photo onto the same square. Register with features the model doesn't depend on (outer edges, straight cuts), allowing only a small scale and shift, so curves and sticker shapes remain an independent check.
  3. Save a sheet per photo: `real | render | 50/50 blend | photo + render outlines` (`tools/skewby-extreme/layover.py` is a template).
  4. Report Dice and IoU of the sticker masks, overall and per piece family, plus connected-component count (catches split or merged stickers).
  5. **Target Dice ≥ 0.85 on each of ≥ 2 independent photos**, at least one not used in the geometry fit, ideally close to photo-to-photo agreement. 0.85 can be loose (a 4% radius error still passed on the Master Clover), so also score a deliberately perturbed model and confirm it scores clearly lower.
  6. Fix what the blend shows in the geometry constants, not the registration, and rerun until every family locks in.
  7. No face-on photo anywhere? Use the most face-on video frame, or fit a perspective camera to an angled photo (from the outline and straight cuts) and render the model through it (as on the Andromeda and Gear Ball). Skipping the layover is a last resort: if you do, say so plainly in the docs and the report.
- **Beyond face-on** where photos exist: perspective views matched to studio photos, one move from solved (which pieces moved, shape change, gear spin), mid-turn, scrambled.
- **Measure visual complaints** before and after a fix, rather than judging by eye.

## 8. Finish

- `docs/<puzzle>.md`: the real puzzle and sources (with video timestamps), settled facts vs guesses, fitted values and how, moves and notation, scramble method and mixing numbers, layover table, known limits.
- README row; `npm test`; `npm run build`; regenerate the favicon if the geometry changed.
- Photos and fit outputs stay out of git (`dev-assets/`, `fit-out/` are gitignored).
- Tell the user: what was built, the Dice table, what is guessed, what is left. Merge and push only when they ask.

## 9. Reference: techniques and gotchas from earlier builds

**Geometry**
- *Handedness:* mirror-image cut sets and colour schemes look almost identical. Match an asymmetric feature and check `U/F/R` order on 3-face corner photos.
- *Coincidences show intent:* cuts meeting on cube edges (Tangram `c + b = 1`). On mixups, one extruded cone cut by different face planes can make several piece families (Geared Mixup: `+` centres and `T` edges from one 4-tooth cone).
- *Jumble angles come from the axes, not the cut shape:* a partial turn unlocks a neighbour when it carries one axis onto another at the same angle. Edge axes: arccos(1/3) = 70.53° and 109.47°. Owners call these "60°/120°".
- *Plus/unbandaged variants* are often the original cuts turned by a jumble angle (Curvy Copter Plus triangle = FR cone turned −70.53° about UF).
- *When symmetry and photos disagree, look for hidden geometry* (bevels, cut-away vertices) before doubting the symmetry (Maltese hubs).
- *Never copy a gear ratio from a sibling:* published solve algorithms (e.g. `(R2 U2)3`) pin down ratios and spin directions.
- *Sticker outlines:* fit low-DOF constrained sketches (lines, tangent arcs, exact mirror symmetry) by rasterise-blur-compare against the multi-photo consensus; have the fit script write the TS constants and a fixture checked to `< 1e-6`. Fourier traces look wobbly. Traced drawings: symmetrise by averaging signed distance fields, not silhouettes.

**Engine**
- *Jumbling state:* store full transforms, interned; jumble rotations often have rational entries (k/3), so they stay exact. Represent pieces by constraint lists (inside/outside each cut) plus surface sample points for exact point-in-piece tests.
- *Legality in two stages:* no straddlers → free. Otherwise anchor pieces to their own axis, assign the rest by majority, sweep in small steps and block on collisions deeper than ~0.3 mm, so overhangs into empty space pass.
- *Stops:* angles where a moving piece's cut axis lands on another axis (atan2), clear at the stop but not just before or after. Context-dependent notation (`UF+` = next stop) stores the exact angle so undo is exact.
- *Geared mixups:* pieces as (slot, k); a gear carried 45° lands in the next slot's frame turned 180°, plus its own spin.
- *Performance:* cache per-state stop tables, pre-filter sweep pairs by height along the axis, compute tooltip data on hover.

**Rendering**
- Rolling-ball rounding erodes faces at acute cuts and makes stickers overhang; inset faces in-plane instead. For curved pieces, sweep "outside a ball of radius r" along each convex crease and subtract; use analytic normals; pick against a sharp hidden mesh.
- Bodies that turn about axes through the centre: make each a cone from the centre over its region, so a 2D clearance check on the sphere of directions covers the whole depth.
- Multi-island rigid pieces: union the islands onto a recessed floor shell so the piece is one solid (`decompose().length === 1`).
- Faceted spheres: concentric `Manifold.sphere` shells 0.02 mm apart pass at rest but collide mid-turn by the sagitta `R(1 − cos(π/segs))`. Keep ≥ 0.25 mm radial clearance.
- `CrossSection.extrude(h, n, twist, scaleTop)`: pass `scaleTop` as `[s, s]`; a bare number makes a wedge.
- Simplify offset outlines (`CrossSection.simplify`, a few µm) before booleans or fillets; round-join offsets leave spikes.
- Curved stickers: slice the solid just under the face, offset by −(margin + r) then +r. If that exceeds half a narrow neck the sticker splits; assert one component.
- Glossy black plastic reads grey head-on: lower `specularIntensity` (~0.35) plus a little clearcoat.
- Vertex-coloured meshes need `svgRaster.ts` to read vertex colours or the favicon renders white.

**Testing and browser**
- Background tabs throttle `requestAnimationFrame`; animations look stuck in automated tests. Simulate touch with `PointerEvent`s and trackpad with `WheelEvent`s.
- On bandaging puzzles a hand-written sequence can be legitimately blocked: take test sequences from verified sources or generate them with the engine.
- Cross-check with any other simulator or the user's own model using convention-free quantities (how many pieces a macro changes).

**Shipping**
- GitHub Pages: `base: './'` in `vite.config.ts`; `.github/workflows/deploy.yml` deploys on every push to `main`.
- Each puzzle is a `?puzzle=<id>` tab loaded by dynamic `import()`, so heavy dependencies (the manifold WebAssembly kernel) load only where needed.
