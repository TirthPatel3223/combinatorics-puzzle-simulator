# Playbook: building a 3D twisty-puzzle web app

Context for an agent asked to recreate a physical twisty puzzle as an interactive 3D web app. It is deliberately short: puzzles vary a lot, so use it as a checklist and adapt. It was written after building the DaYan Tangram Cube Extreme simulator in this repo and extended after the Curvy Copter and Curvy Copter Plus (curved cuts, jumbling, bandaging), the Maltese Gear Cube (geared mixup, shape-shifting gears), and **Meffert's Mixup Gear Cube** (multi-photo consensus fitting, shared-cone pieces, and 3D render-over-photo layover verification).

**The one rule:** get the real geometry and sticker shapes from real photos of the exact physical puzzle *before* building rendering or UI, and **verify the finished 3D model by laying renders directly over those real photos**. Never invent piece shapes or gear ratios from move logic or sibling puzzles alone — a synthetic model can pass every group-theory and overlap test while looking nothing like the real puzzle.

## 1. Ask the user first

Ask in one batch (most users are happy to help, and many own the puzzle):

1. **Which puzzle exactly?** Get the maker, name, version and year, plus any links. Ask whether they own it.
2. **Photos**, the most valuable input:
   - One straight-on, high-resolution photo of a face (perpendicular, whole face in frame, good light). A scrambled puzzle is fine, as long as its outline is still the original shape.
   - The solved puzzle from two opposite corners, to get the colour scheme.
   - Optionally, a short video of each move type. For geared puzzles, ask for one turn held half way, then finished: it shows how the gears move mid-turn.
3. **Measurements.** Edge length, and the distance from an edge to the nearest cut line (ruler or calipers).
4. **Scope.**
   - Variants to include.
   - Turning UI: buttons, keyboard, click-to-turn, drag-to-turn.
   - Extras: undo/redo, notation input, scramble, timer, solve detection, share links.
   - Visual style.
   - Platform (web, or Blender for renders).
   - Hosting (GitHub Pages, Vercel, etc.).

Say clearly which facts are still guesses. Ask again the moment the evidence and the model disagree.

Ask for quick physical checks of directions, e.g. "turn the top clockwise: which way does a front middle gear spin?" It takes the user ten seconds and settles what photos can't. On the Maltese Gear Cube the user's own earlier model had the spin backwards.

## 2. Research (what to find, where)

- **Disambiguate lookalike puzzles first.** Many puzzles share words like "Mixup", "Gear", "Extreme", or "Plus" (e.g. Meffert's Geared Mixup vs. Maltese Gear Cube vs. FangCun Rapid Mixup Gear). Verify the exact maker, edition, and SKU on TwistyPuzzles Museum before collecting images — mixing reference photos from two different puzzles ruins the fit.
- **Twisty Puzzles museum.** Use `https://twistypuzzles.com/app/museum/museum_showitem.php?pkey=N`; the old `cgi-bin` URLs block automated fetches. Read:
  - the description (often states the axes, the turn angles, and whether the shape changes);
  - the section (e.g. "Shape Preserving" or "Shape Changing");
  - the mechanism, the designer and the year;
  - the *piece-type signature*, decoded with Andreas Nortmann's `PieceSignature.pdf`. For example, `PIII2mp` means 3 side axes, 2 cuts per axis, and 3 layers (a hexagonal prism).
- **Jaap's Puzzle Page, Ruwix, Speedsolving wiki, collector archives.** Mechanism, piece counts, notation, state counts. Jim Storer's Brandeis archive (`cs.brandeis.edu/~storer/JimPuzzles/`) often includes crisp solved, after-1-move, and scrambled photos plus exact move notes.
- **Museum image URLs (MF8 Grilles II, 2026-12-10).** Museum photos download directly as `https://twistypuzzles.com/museum/large/NNNNN-0k.jpg` (350 × 350, the thumbnails link to these). The `museum/small/…gif` thumbnails are 60 × 60 and too small to measure. Use the `app/museum/museum_showitem.php?pkey=N` form, since `cgi-bin/puzzle.cgi` returns 403. Shop `…/products/<handle>.json` returned 429 with `Retry-After: 60` on repeated tries, so wait out the window before retrying. Keep the downloaded photos in a gitignored folder such as `dev-assets/<puzzle>/photos/`.
- **Retail pages & replacement sticker shops.** Shopify stores expose `…/products/<handle>.json`, which lists every product image URL. Many shops return 403/429 to fetchers, so open them in the browser tool instead. Collect **both black-body and white-body** photos when available: white plastic exposes recessed walls, bevel widths, and internal gear steps that black plastic hides in shadow. Replacement sticker sheets (e.g. Chewie's, Oliver's) are helpful sanity checks on sticker counts and shapes, though always calibrate final dimensions to real photos of the assembled puzzle.
- **YouTube unboxings, reviews, and solve tutorials.** When retail photos are all 3/4-angle studio shots, YouTube videos are often the best source for:
  - **dead face-on frames** (pauses during unboxing or review) to measure true sticker shapes;
  - **mid-turn frames** showing real gear tooth engagement and spin direction;
  - **scrambled pauses** to confirm which stickers move together as one rigid piece;
  - **physical solve algorithms** in video descriptions (e.g. RedKB's `(R2 U2)3`, `(R4 U R4 U')3`). These mathematically pin down gear ratios and spin directions — **never copy a gear ratio from a sibling puzzle** (Meffert's Geared Mixup is 16:4 / +180° spin per 90° turn, whereas Maltese Gear Cube is 24:4 / +270°).
- **Prove piece ownership from scrambled photos.** Solved faces hide whether a small inner sticker belongs to a corner, centre, or floating pin. Check 3–5 independent scrambled and post-move photos: if an inner sticker *always* keeps the adjacent corner's colour and moves rigidly with it (like the Geared Mixup's diagonal teardrop pins), it is molded integrally onto the corner over a recessed floor, not an independent piece.
- **The box and packaging.** These can reveal counts (the Tangram Extreme box says "11 Tangram", meaning 11 shapes per face).
- **The maker's own words.** Product pages can state the geometry outright. Meffert's Curvy Copter page says the cut is "placed at an angle of 32 degrees"; the photo fit gave 32.5°. Archived copies (web.archive.org, collectors' PDFs) help when shops block fetchers.
- **Forum threads by the designer and owners.** They hold notation, known algorithms with their orders (e.g. a commutator of order 6), and which moves real puzzles block. All of these make good tests.
- **Classify the puzzle.**
  - Turning type: face, corner, edge, or a hybrid.
  - Axes and layers per axis, and the turn angles.
  - Cut type: plane, or curved. A turning part must be a solid of revolution about its axis, so a curved cut is a cone or sphere centred on the axis ("parabolic" lines on a face are cone sections).
  - Behaviour: *doctrinaire* (cuts always realign), *bandaged*, *shape-shifting*, or *jumbling*. A puzzle jumbles when it "cannot be unbandaged into a doctrinaire puzzle" (van Deventer & Cohen); the Helicopter Cube's 70.5° turns are the classic case. Users often say "jumbling" to mean shape-shifting, so clarify.
- **Licences.** 3D models online may be off-limits as input; Sketchfab "NoAI" tags, for example. Prefer photos and first principles.

## 3. Pin down the geometry (the critical step)

1. **Build a parametric model.** Write every cut as a plane `n·x = d` (or a sphere), grouped by axis and layer. Symmetry usually leaves only 1–3 unknown offsets.
2. **Predict the face pattern.** Compute the lines each cut leaves on a face, then count shapes per face and total pieces. Check these against known numbers (museum text, box, reviews, piece lists). A wrong family of guesses can match some counts; check them all.
3. **Rectify multiple independent photos and build a consensus.** Don't trust a single angled shot (lens distortion and hand-applied stickers introduce bias):
   - Rectify 3–4 independent photos (ideally including a straight-on photo or YouTube frame) into the canonical face square `[-L/2, +L/2]²` via a symmetry-constrained homography (e.g. D4 symmetry on a square face).
   - Calibrate physical scale from the **outer plastic cube edges** (not just sticker edges, which stop short of edge bevels).
   - Average the rectified sticker masks across photos into a consensus target, and measure the pairwise RMS between the real photos themselves to know the manufacturing noise floor.
   - For planar cuts, sample the centre lines of the black gaps (OpenCV, by darkness), least-squares fit offsets and homography together, and compare with candidate "nice" values (1/3, golden ratio, etc.). Keep the fitted value in one config constant.
4. **Check handedness and colour chirality.** Mirror-image cut sets and colour schemes look almost identical. Match an asymmetric feature (full-length vs. partial cut) and confirm opposite-face pairs and handedness (`U/F/R` cyclic order) against 3-face corner photos.
5. **Look for coincidences and shared-solid geometry.** Cuts meeting on cube edges (Tangram `c + b = 1`) reveal design intent. On mixup/geared puzzles where different piece types trade slots, test whether a **single extruded cone** sliced by different cube face planes generates multiple piece families automatically (on Meffert's Geared Mixup, the `+` centre and the `T`-lobed edge — pinched necks and flared ridge paddles included — are the exact same 4-tooth cone cut by `z = 1` vs. the two 45° roof planes).
6. **Jumble angles come from the axes, not the cut shape.** A partial turn unlocks a neighbour only when it carries one axis onto another at the same angle from the turning axis. For the 12 edge axes that is arccos(1/3) = 70.53° and 109.47°. Owners often describe these clicks as "60°" or "120°", so show them the numbers.
7. **Prototype numerically before building the app.** A Python voxel/2D-clearance prototype reproduces piece counts, resting clearances, continuous mid-turn gear sweeps, unlock pairs, corner/edge swaps, blocked turns, and the exact action of known community algorithms before writing any TypeScript. Reuse those numbers in the engine tests.
8. **Fit the free parameters, then test alternatives.** For cones, fit the tilt, then move the apex off the face centres and confirm the fit gets worse. A wrong family of guesses can still match a few counts.
9. **When symmetry and photos disagree, look for hidden geometry before doubting the symmetry.** The Maltese Gear Cube's 22.5° gear axes predict hubs at 0.414 of the half-width, but the photos gave 0.47–0.49. The cause: the stickers stop short of bevelled edges and cut-away vertices. Edge-on photos showed the bevel band.
10. **Fit constrained parametric sketches (and lock Python ↔ TypeScript parity).** Instead of wobbly Fourier traces, model each sticker with low-DOF tangent-fillet polygons and circular arcs enforcing exact D4/mirror symmetry, fitted with a differentiable/rasterised forward model (rasterise, blur, compare pixels) against the multi-photo consensus. Have the fitting script (`tools/<puzzle>/fit_stickers.py --write`) generate both `stickers.ts` constants and a reference polygon fixture checked to `< 1e-6` by Vitest. Watch arc sampling: include both tangent endpoints of connecting arcs so polygons are mirror-symmetric to `< 1e-6`.

*Lesson from the Tangram build:* the first hypothesis put a corner cut on the face diagonal. It reproduced some counts but was wrong. One straight-on photo from the user fixed it immediately. Ask for that photo in step 1, not after building.

*Lesson from the Curvy Copter build:* the extra pieces of a "plus" or unbandaged variant are often the original cuts turned by a jumble angle. On the Plus, the small triangle's third cut is the FR cone turned −70.53° about UF. That makes it mechanically identical to a corner, which is why the two swap places.

*Lesson from Meffert's Mixup Gear Cube:* an earlier model guessed 24-tooth corners, 54 stickers, and 270° gear spin by analogy with the Maltese Gear Cube; it passed unit and overlap tests but barely resembled the physical puzzle. Rectifying 4 real photos, checking scrambled photos (revealing 78 stickers = 13 per face with integral corner teardrop pins), testing RedKB's solve algorithms + Storer's `Move1.jpg` (proving 16:4 / 180° spin), and deriving both `+` centres and `T` edges from one 4-tooth cone raised 3D-over-photo Dice agreement to `0.87–0.92`.

*Lesson from the LimCube Discrete Pyraminx:* a shop page with one oblique photo and no description was not enough, but the museum entry's *mechanism name* ("Cross Cube (2x2x2): a 2x2x2 core plus one layer on each side") plus a video review's transcript (the review's own words, read from the auto-generated transcript with the video paused on key frames) fixed the whole move structure. Rectifying one near-face-on photo by its three tips and centre, then fitting 6 pattern numbers to three photos by coordinate descent on the mask Dice, gave 0.96 in an afternoon; per-family scores (blades, wings, cap) and a piece-count test on the render (13 pieces per face) caught a bevel that had quietly shrunk the outline. When no scramble algorithm is published, generate it from the mechanism's own prerequisites (line up, turn, restore) and say so.

*Lesson from the Galaxy Hexastar Prism:* a plane-orbit fit (differential evolution over a symmetry group, scored by chamfer distance to the rectified seams) found two families that both explained the side faces; the second was a near duplicate (doubled seam lines). **A different face type decided it**: rectifying the top face gave 10.4 for one family and 34 for the other. Fit on one face type, then test on another before building. The manufacturer's assembly PDF (halves, rails, stagger angle), the museum entry (`museum_showitem.php?pkey=`), the forum thread and a reviewer's video transcript together settled the move structure when no tutorial existed; search the forum by title directly, since general web search missed it. Check the rectification residual (a 30 to 50 px residual meant the corner picks were wrong) before trusting any fit built on it.

## 4. Architecture that works

- **Stack.** Vite + TypeScript + three.js, Vitest for the engine, no UI framework needed.
- **Engine (pure TypeScript, no DOM).**
  - Pieces are convex cells: enumerate the sign combinations of the cut planes per layer, then use the H-representation and vertex enumeration. Drop empty cells.
  - Non-planar cuts (curvy/spherical) need mesh booleans instead (e.g. `manifold-3d`).
    - A cone is a ruled surface: one ring of triangles is exact along its generators.
    - Offset a cone by sliding its apex along the axis by offset / sin(half-angle); that gives the piece gaps.
    - Build only the distinct shapes. The cube's 24 rotations turned 3 or 4 prototype shapes into 44 or 68 pieces, which takes milliseconds.
  - **Doctrinaire, all axes through the centre:** store each piece's orientation as an index into a finite rotation group, built by closure with integer multiplication tables. Nothing drifts.
  - **Jumbling or partial angles:** store full transforms. A move is legal when no piece straddles the moving region's boundary; snap only to angles where cuts realign.
    - Intern orientations (a table of matrices keyed to 1e-9) so long sessions don't drift and states compare by id. Jumble rotations are often rational (entries k/3), so matrices stay exact.
    - Represent pieces by constraint lists (inside/outside each cut, inside the cube, outside the core) with surface sample points. Point-in-piece tests are then exact, and no mesh is needed in the engine.
    - Physical legality has two stages:
      1. No straddlers means the turn is free.
      2. Otherwise, anchor edge pieces to their own axis and assign other crossing pieces by majority. Then sweep the turn in small steps and block on collisions deeper than a small tolerance (0.3 mm). Overhangs into empty space then pass and real collisions don't, which is what owners see.
    - Find stops exactly: the angles where a moving piece's cut axis lands on another turning axis (atan2 from the vectors), and that edge's cut is clear there but not just before or after.
    - Context-dependent notation (`UF+` = to the next stop) needs the exact angle in the history, so undo stays exact.
  - A move is a region (`n·x > d`) plus a rotation. Apply it to the pieces whose centroid is in the region.
- **Geared mixups (pieces trading slots through 45° turns):**
  - Store each piece as (slot, k), meaning k quarter turns about the slot's outward axis.
  - Pick slot frames so every move maps frames to frames, then build the move tables by matching rotated frames. The state stays exact and finite.
  - A gear carried 45° lands in the next slot's frame turned 180°, so add the gear spin on top of that.
  - Keep notation parsing, scramble (seeded random moves), undo/redo history and an animation queue as separate, testable modules.
- **Rendering.**
  - Bodies: take the convex hull of each face polygon inset *within its own plane*. Rolling-ball rounding erodes faces at acute cuts, which makes stickers overhang the plastic.
  - Non-convex (curved) bodies can't use a hull, and a general Minkowski rounding takes seconds per piece. If each piece is an intersection of smooth regions, every crease is convex: sweep "the corner outside a ball of radius r" along each crease (found by tracing each output triangle back to its input surface), extend it a little past the ends, and subtract it. Use analytic normals (cone, sphere, and the swept fillet normal), so a coarse mesh still shades smoothly, and pick against the light sharp mesh on a hidden layer. Test that no vertex sits deeper than r(1 − cos φ/2) below its surfaces, and that the ball under every sticker point fits inside the body.
  - Bodies that must stay clear of each other while layers turn about axes through the centre: make each one a cone from the centre over its top region. Rotations keep cones cones, so two bodies only meet where their footprints on the sphere of directions meet, and a 2D clearance check (project everything from the centre onto a face) covers the whole depth.
  - Multi-island rigid pieces (e.g. a corner carrying an outer chevron plus inner diagonal pins): union the separate outer cones onto a recessed spherical octant floor shell (`r ∈ [R_core + clear, R_floor]`, `x, y, z >= gap`), keeping adjacent radial gear cones strictly outside `R_floor + clear`. That produces one connected watertight solid (`decompose().length === 1`) with zero mid-turn collisions.
  - **Faceted-sphere sagitta gotcha:** two concentric `Manifold.sphere(R, segs)` shells separated by `0.02 mm` pass resting overlap tests (their facets align!) but **collide mid-turn** when rotated relative to each other by the chord sagitta `R · (1 − cos(π / segs))` (~`0.05 mm` at 72 segments). Keep radial clearance between rotating spherical shells `>= 0.25 mm`.
  - manifold-3d gotcha: `CrossSection.extrude(h, n, twist, scaleTop)` reads a bare number `scaleTop` as `[s, 0]` and builds a wedge. Always pass `[s, s]`.
  - Rolling-ball fillets on acute edges reach far onto the faces (r·tan(φ/2)); cap that reach where a sticker's margin is thin, and add profiles where a crease turns tightly (around a sticker's sharp point), or the sweep cuts across the turn.
  - Simplify every offset outline (`CrossSection.simplify`, a few µm) before building walls or analytic surfaces from it: round-join offsets leave near-duplicate vertices and microscopic spikes whose segment directions are noise, which gives a rolling ball wrong normals (jagged dents) and makes every boolean slower.
  - Outlines traced from a drawing: symmetrise by averaging signed distance fields (not the silhouettes, which leaves a 50% band where the drawing is lopsided), contour, then a light periodic smoothing spline and curvature-adaptive resampling.
  - Sticker outlines from photos: fit a constrained sketch (lines, tangent arcs, mirror symmetry) to the photo with a forward model (rasterise, blur, compare pixels) after rectifying the photo by its own symmetry. Fourier-smoothed traces look wobbly.
  - Stickers: the face polygon inset by a margin, with rounded corners, lifted slightly off the surface. For curved pieces: slice the exact solid just under the face, then use a 2D offset of −(margin + r) followed by +r with round joins. Subtract any printed details, such as the Plus's dot. **Narrow-neck pinching gotcha:** if `margin + r` exceeds half the narrowest neck of a sliced sticker (such as a `T`-edge crossbar near a bevel), the opening silently splits one sticker into disconnected islands — keep `r` small enough to preserve the neck and assert single-polygon Euler connectivity (`verts - tris === 2`) in tests.
  - Tone mapping: `NeutralToneMapping` keeps sticker colours true.
  - Glossy black plastic seen head-on reads as grey under a wide specular lobe. A lower base `specularIntensity` (about 0.35) plus a little clearcoat keeps it black.
- **Interaction.**
  - Fixed camera; rotate the puzzle root like a trackball (free rotation, no pole limits).
  - Pointer events: drag rotates, two-finger trackpad (wheel) rotates, Ctrl+wheel or pinch zooms. Treat a press as a tap only if it moved less than about 6 px and involved one pointer.
  - Click-to-turn: of the parts containing the clicked piece, pick the one whose handle (corner or edge midpoint) is nearest the hit point. Highlight it on hover.

## 5. Verify, with numbers where possible

- **Unit tests.**
  - Piece and sticker counts, and shapes per face (plus single-polygon connectivity `verts - tris === 2` on sliced roof stickers).
  - Fitted sticker parity: verify the TypeScript sketch reproduces the Python fitting script's fixture to `< 1e-6` and obeys exact mirror/rotational symmetry.
  - Cell volumes sum to the solid; sharp and rounded prototypes are single watertight components (`decompose().length === 1`) with healthy volume retention (`> 95%`).
  - Face-pattern edges lie on the predicted lines.
  - Rotation group size, move orders (`Uⁿ = id`), and **known physical community algorithms** (e.g. RedKB/forum commutators and edge-flip macros, asserting exact changed pieces and orientations).
  - A random walk followed by its inverse returns to solved.
  - Legality, and shape-shift expectations (how many pieces protrude after a turn).
  - Notation round-trips.
  - Undo/redo through the real animator, headless.
- **3D render-over-photo layover verification (mandatory for physical accuracy).** Do not stop at 2D blueprint overlays or eyeball side-by-sides — render the **actual final rounded 3D meshes** (bodies, bevels, and lifted/sliced stickers) and overlay them directly onto the real reference photos:
  - **Headless exact orthographic render:** rasterise the real Three.js meshes in Node with a Z-buffer + Phong shading (as in `tools/favicons/gears.gen.ts`) mapping `[-1, +1]²` directly to `[0, 600]²`. It runs in ~2 seconds with zero browser/WebGL flakiness and zero perspective distortion.
  - **4-column face-on layover sheet** across 3–4 independent rectified real photos: `[Real Rectified Photo | 3D Ortho Render | 50/50 Alpha Layover | Real Photo + Crisp 3D Sticker Outlines]`.
  - **Quantitative mask metrics:** compute overall and per-piece-family **IoU and Dice** between the 3D render's front-face sticker mask and each real photo's sticker mask (allowing a tiny similarity scale/shift to remove photo-crop margin bias), plus connected-component count (catching pinched/split stickers immediately). Target **Dice ≥ 0.85** across independent photos — close to real photo-to-photo agreement.
  - **Iterate from what the layover exposes:** sub-millimetre defects (edge stickers running too close to a bevel, pinched `T`-edge necks, oversized pins, shifted hubs, mismatched corner bevels) jump out instantly in a 50/50 blend and outline overlay in ways unit tests never catch. Fix the underlying geometry constants, re-test, and re-run the layover until every piece family locks in.
  - **Multi-angle & post-move 3D comparison:** render perspective views matched to real studio photos — solved (same camera angle and colour orientation), **after 1 move** (confirming exact piece swap, protrusion height, and gear spin orientation piece-for-piece against a real post-move photo), **mid-turn** (`t ≈ 0.4–0.5`, checking tooth engagement visually), edge-on bevel close-up, and scrambled.
- **Browser & UI checks.**
  - Phone width, using an iframe at 390 px.
  - The production build (`npm run build`), with no console errors, plus regenerated SVG favicon from the real 3D meshes.
- **Measure visual complaints.** When the user reports a visual flaw, measure it before and after the fix (e.g. ray-cast the plastic rim around every sticker).
- **Cross-check against the user's own model, if they have one** (e.g. a macro catalogue). Compare quantities that don't depend on conventions, such as how many pieces each macro changes.
- **Overlaps.** Intersect the exact solids (manifold booleans) at rest in solved and scrambled states **and** across continuous mid-turn sweeps (e.g. `t ∈ {0.15, 0.35, 0.5, 0.69, 0.85}`), asserting `< 0.01 mm³` (`0.000 mm³`) worst-case overlap and reporting any real contact honestly.
- **Testing gotchas.** Background tabs throttle `requestAnimationFrame`, so animations look stuck in automated tests. Simulate touch with synthetic `PointerEvent`s and trackpad swipes with `WheelEvent`s.
- **Jumbling tests.** On a bandaging puzzle a hand-written sequence can be legitimately blocked. Take test sequences from verified sources (the user, forum algorithms) or generate them with the engine, and assert the blocked sets exactly.

## 6. Ship

- **GitHub Pages:** set `base: './'` in `vite.config.ts` and deploy `dist/` with a GitHub Actions workflow (`actions/upload-pages-artifact` + `actions/deploy-pages`). Free accounts need a public repo for Pages.
- **Before the first commit:** keep personal photos and other large reference files out of the repo (`.gitignore`), and document the research and its sources in `docs/`.
- **Several puzzles on one site:** give each puzzle (and each variant worth its own page) a tab that is a plain `?puzzle=` link, and load each app with a dynamic `import()`. A heavy dependency, such as the 208 kB gzipped WebAssembly geometry kernel, is then downloaded only on the tabs that need it.
