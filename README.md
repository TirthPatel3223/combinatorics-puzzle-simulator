# Twisty Puzzle Simulators

Interactive 3D simulators of real twisty puzzles that run in the browser. Each puzzle is rebuilt from photos and published descriptions, with its own move engine, notation, scramble and undo history.

**Live site:** https://tirthpatel3223.github.io/combinatorics-puzzle-simulator/

## What's in it

Dozens of puzzles, picked from a searchable library (`/` or `Ctrl+K`). They include:

- **Cube variants:** Tangram Cube, Gear Cubes, Skewb variants, Mosaic, Andromeda, DeCETH, Quantum Cube, AJ Clover Mastermorphix Plus, LimCube 3x3 Dreidel and more
- **Copters:** Curvy Copter, Curvy Copter Plus, Skewby Copter
- **Shape-shifters:** Square-1, Bubbloid, Hexastar Prism
- **DianSheng Galaxy Dual Octahedron:** stickerless octahedral 3×3×3 (Trajber's Octahedron, 2026): six corner layers and three middle layers ([docs/diansheng-dual-octahedron.md](docs/diansheng-dual-octahedron.md))
- **LanLan 4×4 Octahedron:** a 4×4×4 in the shape of an octahedron (Trajber's 4×4×4): six corners turn 90° in two layers each, 56 one-sticker pieces including eight tiny triangles ([docs/lanlan-4x4-octahedron.md](docs/lanlan-4x4-octahedron.md))
- **LimCube Hexagram Octahedron:** an octahedron whose six corners turn like a 3×3×3 and whose halves turn like a skewb, with a six-pointed star on every face ([docs/limcube-hexagram-octahedron.md](docs/limcube-hexagram-octahedron.md))
- **VeryPuzzle Clover Octahedron:** Leslie Le's jumbling octahedron (2017): 24 discs, two on every edge, 98 pieces and 176 stickers, with stops at 94.5° and 180° ([docs/verypuzzle-clover-octahedron.md](docs/verypuzzle-clover-octahedron.md))
- **Eitan & LanLan Edge Turning Octahedron:** Eitan Cher's ETO (2010, LanLan 2022): twelve edges on flat cuts, 180° turns and jumbling stops at 70.5° and 109.5°, 62 pieces and 104 stickers ([docs/lanlan-edge-turning-octahedron.md](docs/lanlan-edge-turning-octahedron.md))
- **Timur Corner-Turning Gear Octahedron:** Timur Evbatyrov's geared octahedron (2013): six corners turn by 90°, eighteen 8-tooth gears roll on each other, 26 pieces and 56 stickers ([docs/timur-gear-octahedron.md](docs/timur-gear-octahedron.md))
- **Corner-turning tetrahedron:** Pyraminx (WCA notation and random-state scrambles), Master Pyraminx (four layers)
- **MF8 Sunminx:** mf8's jumbling dodecahedron (Mr. Fok, 2018): faces turn in 36° steps on curved cuts, 302 pieces and 372 stickers, with shape shifting, blocking and a jumbling scramble ([docs/mf8-sunminx.md](docs/mf8-sunminx.md))
- **Face-turning:** Kilominx (corners-only Megaminx), Master Kilominx (4-layer Kilominx, face and slice turns), Elite Kilominx (6-layer Kilominx, face and slice turns), 8×8 Kilominx (8-layer Kilominx, face and slice turns), Megaminx (12 faces, face turns only), Gigaminx (5 layers, face and slice turns), Teraminx (7 layers, face and slice turns), Petaminx (9 layers, face and slice turns)
- **Cuboids:** a gallery of 68 cuboid models, and the cubes from 2×2×2 to 9×9×9

The bare site URL opens a landing page with a puzzle to try, the library's nine groups and the controls. `?page=about` explains the solver project behind the site and links to the Puzzle Lens scanner. Each puzzle has its own link (`?puzzle=<id>`), and adding `&embed=1` shows only the puzzle.

**Solver rungs:** almost every puzzle page (not yet the newest octahedra) has a button that opens the stages ("rungs") of that puzzle's solver on its own 3D model (`?puzzle=<id>&rungs=1`): which pieces each rung solves, which it keeps in place, which it disturbs, and one of its moves. See [docs/solver-rungs.md](docs/solver-rungs.md).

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
