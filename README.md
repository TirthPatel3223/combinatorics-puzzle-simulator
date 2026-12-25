# Twisty Puzzle Simulators

Interactive 3D simulators of real twisty puzzles that run in the browser. Each puzzle is rebuilt from photos and published descriptions, with its own move engine, notation, scramble and undo history.

**Live site:** https://tirthpatel3223.github.io/combinatorics-puzzle-simulator/

## What's in it

Dozens of puzzles, picked from a searchable library (`/` or `Ctrl+K`). They include:

- **Cube variants:** Tangram Cube, Gear Cubes, Skewb variants, Mosaic, Andromeda, DeCETH, Quantum Cube, AJ Clover Mastermorphix Plus, LimCube 3x3 Dreidel and more
- **Copters:** Curvy Copter, Curvy Copter Plus, Skewby Copter
- **Shape-shifters:** Square-1, Bubbloid, Hexastar Prism
- **Corner-turning tetrahedron:** Pyraminx (WCA notation and random-state scrambles), Master Pyraminx (four layers)
- **MF8 Sunminx:** mf8's jumbling dodecahedron (Mr. Fok, 2018): faces turn in 36° steps on curved cuts, 302 pieces and 372 stickers, with shape shifting, blocking and a jumbling scramble ([docs/mf8-sunminx.md](docs/mf8-sunminx.md))
- **AJ Bauhinia Dodecahedron II:** AJ's corner-turning dodecahedron (2020), a Radiolarian 3 in a dodecahedron: 20 corners on spherical cuts, 182 pieces and 252 stickers. 120° turns keep the shape; stops at 44.5° and 75.5° jumble it ([docs/aj-bauhinia-dodecahedron-ii.md](docs/aj-bauhinia-dodecahedron-ii.md))
- **Dodecahedra from TheCubicle:** 21 puzzles on one engine ([docs/dodecahedra-27.md](docs/dodecahedra-27.md)): face-turning (Pyraminx Crystal, Starminx II, Curvy Starminx, Evgeniy Curvy, Constrained and AJ Split Megaminx, Multi and Skewby Multi Dodecahedron, LanLan 12-Axis, both Hanoiminxes), corner-turning (Starminx I, MeiLong Rediminx, Bauhinia Rex and Bauhinia Ball) and edge- or circle-turning ones that jumble (Helicopter Dodecahedron and Ball, Petal, Clover, Andromeda and Andromeda Plus)
- **Big Megaminxes:** Examinx (11 layers), Zettaminx (13), Yottaminx (15) and Ronnaminx (17, 4332 tiles), and the 1×1 ([docs/big-minxes.md](docs/big-minxes.md))
- **Face-turning:** Kilominx (corners-only Megaminx), Master Kilominx (4-layer Kilominx, face and slice turns), Elite Kilominx (6-layer Kilominx, face and slice turns), 8×8 Kilominx (8-layer Kilominx, face and slice turns), Megaminx (12 faces, face turns only), Gigaminx (5 layers, face and slice turns), Teraminx (7 layers, face and slice turns), Petaminx (9 layers, face and slice turns)
- **Cuboids:** a gallery of 68 cuboid models, and the cubes from 2×2×2 to 9×9×9

The bare site URL opens a landing page with a puzzle to try, the library's nine groups and the controls. `?page=about` explains the solver project behind the site and links to the Puzzle Lens scanner. Each puzzle has its own link (`?puzzle=<id>`), and adding `&embed=1` shows only the puzzle.

**Solver rungs:** every puzzle page has a button that opens the stages ("rungs") of that puzzle's solver on its own 3D model (`?puzzle=<id>&rungs=1`): which pieces each rung solves, which it keeps in place, which it disturbs, and one of its moves. See [docs/solver-rungs.md](docs/solver-rungs.md).

Controls: drag to rotate, click a piece to turn it (shift-click or right-click turns the other way), plus algorithm input, scramble, undo/redo and light/dark themes.

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # engine and notation tests
npm run build   # type-check and production build into dist/
```

Built with TypeScript, three.js, manifold-3d and Vite. Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## More

- `src/` holds one folder per puzzle (engine, rendering, UI).
- `src/rungs/` is the solver rung viewer; `tools/rungs/` exports its data and checks it in a browser.
- `src/landing/` is the landing page; `tools/landing/capture.mjs` retakes its pictures from the running app.
- `docs/` holds per-puzzle research notes and a playbook for adding a new puzzle.

## Credits

Every puzzle belongs to its designer and maker. Please support them by buying the real puzzles. This is an unofficial fan project, not affiliated with or endorsed by any puzzle maker, and it uses no official logos or artwork.
