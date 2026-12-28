# Twisty Puzzle Simulators

Interactive 3D simulators of real twisty puzzles that run in the browser. Each puzzle is rebuilt from photos and published descriptions, with its own move engine, notation, scramble and undo history.

**Live site:** https://tirthpatel3223.github.io/combinatorics-puzzle-simulator/

## What's in it

More than 750 puzzles, picked from a searchable library (`/` or `Ctrl+K`). It has 17 groups, each for one kind of mechanism (`src/ui/classification.ts`). They include:

- **Cube variants:** Tangram Cube, Gear Cubes, Skewb variants, Mosaic, Andromeda, DeCETH, Quantum Cube, AJ Clover Mastermorphix Plus, LimCube 3x3 Dreidel, LimCube 4x4 Mixup I, II & IV, LimCube 3x3 Mixup Ultimate, LimCube Master Mixup 0, I, II, III & VII, MF8 Son-Mum Hybrid and more
- **Cube mods:** twenty-five from TheCubicle on one engine: Clover Cubes, 2x2 + Skewb hybrids (SuperZ, WonderZ, GhostZ, CakeZ), Crucis Cubes, RexO, Fission Skewb, Mixup Skewb Prism, Six Spot, Eye and Hawkeye Cubes and more ([docs/cubemods.md](docs/cubemods.md))
- **Hybrids and many-axis puzzles:** forty from TheCubicle on one engine: DaYan's eight Bermuda Cubes, Barrel, Houses and Sunflower, the 12-, 16- and 30-Axis Hexadecagons (jumbling), Wheels of Wisdom, Puzzle Ball and Hydrangea, Calvin's wheel cubes, MoYu's time wheels, Grilles I, Super Gem III, Crystal Dreidel, Dreidel V2, the two Kaleidoscopes, Rainbow Cubes, Wolf Tooth, Cane Ball and more ([docs/assorted.md](docs/assorted.md)); WitEden's Wormhole I stands with the Mixup Cubes ([docs/witeden-mixup-cubes.md](docs/witeden-mixup-cubes.md))
- **Cheeses and a wheel cube:** the Kanyon Square Honeycomb, DianSheng 2-Layer Super Square Star, Lefun 2-Layered and Ayi 3-Layered Cheese (layers in sixths, halves that turn over), and the DianSheng Galaxy 2×2 Magic Wheel ([docs/assorted.md](docs/assorted.md#the-cheeses-the-star-and-the-magic-wheel))
- **Crossing circles and a ring of balls:** the Kanyon 2-Circle and Wavy 2-Circle Puzzles and the VeryPuzzle Seven Star UFO, seven 2×2 balls in a disc that swaps their halves; VeryPuzzle's ten Geraniums, whose crossing circles block each other, the Hex Shaper, Eliac, Snow Mystery and Super Star ([docs/rounds.md](docs/rounds.md))
- **Copters:** Curvy Copter, Curvy Copter Plus, Skewby Copter, and nineteen from TheCubicle on the same engine: Z Helicopter Cubes, mf8 3x3 Curvy Copter and Curvy Copter III, WitEden + SMAZ 2×2 Curvy Chop, Manish Cubo-Copter and Hexacopter, LanLan Honey Copter, Gear Honey Copter, Clover Octahedron and Scopperil, YuXin Corner Helicopter 2×2, LimCube's Morphos (Deidamia, Helena, Marinita, Helenor Octavia), Venom Cube and Circle Pyramorphix I and II ([docs/cubicle-copters.md](docs/cubicle-copters.md))
- **Crazy cubes (circles that stay):** twenty-six from TheCubicle: mf8's Crazy 2×2 Plus 000, 001 and 011, three more crazy 2×2s, DaYan + mf8's 2-Faces, 4-Faces and the eight planets, ShengShou's and Calvin's crazy 3×3s, the DianSheng Crazy 3×3×2, and ShengShou's crazy 4×4s and 5×5s ([docs/crazy.md](docs/crazy.md))
- **Crazy puzzles of other shapes:** thirty-two from TheCubicle with circles that stay or go along: mf8's Crazy Octahedra I to III and the five planets of the Octahedron Plus, the eight Crazy Pentahedra and the 5-Layer, Crazy and Multi Crazy Pyraminx Crystal, Rhomdo Plus (jumbling), Unicorn, Grilles I, Double Crazy Cube, ShengShou's Crazy Towers and Mirror 3×3, Lee's Crazy Mirror 2×2, and the tilted Fisher and Windmill cubes of MoYu, Lee and ZePuzzles ([docs/crazy-shapes.md](docs/crazy-shapes.md))
- **Shape-shifters:** Square-1, Ji Camouflage 2×2×6 SQ2, Bubbloid, Hexastar Prism
- **2×2×2s of other shapes:** fourteen from TheCubicle: QiYi and MoZhi Pyramorphix, Calvin's Pyraminx Star and Meffert's PyraStar, the DianSheng Galaxy Penrose, Squished, Barrel and X2, Calvin's Twisted 2×2, LimCube's Transform Pyraminx, Frame Pyraminx, Transform Rhombohedron II and Rhombohedron III, and Meffert's Pyraminx Diamond ([docs/cubicle-2x2-mods.md](docs/cubicle-2x2-mods.md))
- **Square-1s of other shapes:** seven stickerless Kanyon prisms with three to eight sides (Triangle-1, Pentagon-1, Hexagon-0, Hexagon-0 Tower, Hexagon-1, Heptagon-1, Octagon-1) and the four-layer MF8 Super Square-1 ([docs/polygon-square-1s.md](docs/polygon-square-1s.md))
- **Octahedral Mixups:** seven WitEden octahedra with a Mixup Cube inside: I, I Plus, II, II Plus (Mike Armbrust), III, IV and the 30° Type II ([docs/octahedral-mixups.md](docs/octahedral-mixups.md))
- **Meffert's 4D8:** an eight-pointed star, a 2×2×2 whose eight tips also turn on their own ([docs/mefferts-4d8.md](docs/mefferts-4d8.md))
- **DianSheng Galaxy Dual Octahedron:** stickerless octahedral 3×3×3 (Trajber's Octahedron, 2026): six corner layers and three middle layers ([docs/diansheng-dual-octahedron.md](docs/diansheng-dual-octahedron.md))
- **LanLan 4×4 Octahedron:** a 4×4×4 in the shape of an octahedron (Trajber's 4×4×4): six corners turn 90° in two layers each, 56 one-sticker pieces including eight tiny triangles ([docs/lanlan-4x4-octahedron.md](docs/lanlan-4x4-octahedron.md))
- **LimCube Hexagram Octahedron:** an octahedron whose six corners turn like a 3×3×3 and whose halves turn like a skewb, with a six-pointed star on every face ([docs/limcube-hexagram-octahedron.md](docs/limcube-hexagram-octahedron.md))
- **VeryPuzzle Clover Octahedron:** Leslie Le's jumbling octahedron (2017): 24 discs, two on every edge, 98 pieces and 176 stickers, with stops at 94.5° and 180° ([docs/verypuzzle-clover-octahedron.md](docs/verypuzzle-clover-octahedron.md))
- **Eitan & LanLan Edge Turning Octahedron:** Eitan Cher's ETO (2010, LanLan 2022): twelve edges on flat cuts, 180° turns and jumbling stops at 70.5° and 109.5°, 62 pieces and 104 stickers ([docs/lanlan-edge-turning-octahedron.md](docs/lanlan-edge-turning-octahedron.md))
- **Timur Corner-Turning Gear Octahedron:** Timur Evbatyrov's geared octahedron (2013): six corners turn by 90°, eighteen 8-tooth gears roll on each other, 26 pieces and 56 stickers ([docs/timur-gear-octahedron.md](docs/timur-gear-octahedron.md))
- **Timur Gear Skewb:** Timur Evbatyrov's "Skewb des Soleils" (Calvin's Puzzle, 2015): a Skewb whose six 8-ray suns and four 6-tooth corner gears roll five teeth in every turn, 14 pieces and 66 stickers ([docs/timur-gear-skewb.md](docs/timur-gear-skewb.md))
- **LanLan gear shapes:** the Gear Cube mechanism in seven bodies: octahedron, rhombic dodecahedron, "hexadecahedron", "tetrakaidecahedron", hexagonal prism, hexagonal dipyramid and tetra pyramid ([docs/lanlan-gear-shapes.md](docs/lanlan-gear-shapes.md))
- **Corner-turning tetrahedron:** Pyraminx (WCA notation and random-state scrambles), Master Pyraminx (four layers)
- **Corner-turning octahedron:** Corner-Turning Octahedron (DianSheng Galaxy CTO; 6 corners turning in 90° steps, 24 external pieces, 72 stickers; [docs/cto.md](docs/cto.md)), Master CTO (ZePuzzles 7-layer CTO; 56 external pieces, 128 stickers; [docs/master-cto.md](docs/master-cto.md))
- **More tetrahedra:** Lee Pyraminx II, LimCube Trefoil Tetrahedron V1 to V3, DianSheng Carnation Tetrahedron, HeShu Gear Pyraminx (9- and 6-tooth gears that really mesh), Meffert's Vulcano, ShengShou Q-Platypus V3 and QiYi DuoMo Cube ([docs/tetrahedra.md](docs/tetrahedra.md))
- **Crazy tetrahedra:** tetrahedra with circles in their faces that stay, turn along or are missing: mf8's eight Crazy Tetrahedra Plus (Mercury to Neptune), Calvin's Full-Function Crazy Tetrahedron, the AJ Double Crazy Pyramid with two circles on every face, and Calvin's Crazy Pyraminx, whose circles turn alone ([docs/crazy-tetrahedra.md](docs/crazy-tetrahedra.md))
- **The Pyraminx family:** 29 puzzles from Meffert's, MoYu, QiYi, YuXin, ShengShou, Timur, QJ, YJ, LanLan, Lefun, ZePuzzles, Kanyon, Calvin's, Lee and MF8: Pyraminx Duo, Professor, 5x5, 6x6, Royal, Jing, Clover, Petal, Coin, Tori, Star, Gemini, Mutabilis, More Madness and others ([docs/pyraminxes.md](docs/pyraminxes.md))
- **MF8 Sunminx:** mf8's jumbling dodecahedron (Mr. Fok, 2018): faces turn in 36° steps on curved cuts, 302 pieces and 372 stickers, with shape shifting, blocking and a jumbling scramble ([docs/mf8-sunminx.md](docs/mf8-sunminx.md))
- **AJ Bauhinia Dodecahedron II:** AJ's corner-turning dodecahedron (2020), a Radiolarian 3 in a dodecahedron: 20 corners on spherical cuts, 182 pieces and 252 stickers. 120° turns keep the shape; stops at 44.5° and 75.5° jumble it ([docs/aj-bauhinia-dodecahedron-ii.md](docs/aj-bauhinia-dodecahedron-ii.md))
- **VeryPuzzle Clover Octahedron Fragmentation:** an edge-turning octahedron with two discs on each edge, 290 pieces and 416 stickers. Every turn changes its shape, and its extra cuts let it jumble ([docs/verypuzzle-clover-octahedron-fragmentation.md](docs/verypuzzle-clover-octahedron-fragmentation.md))
- **DaYan Gem Cubes:** all ten (Gem Cube I to VIII, Gem 9, Gem 10): truncated octahedra, a chamfered cube, a truncated tetrahedron and Gem VI's 30-sided solid, turning by edges, corners, faces or 45° wheels; I, II, VII and 10 jumble ([docs/dayan-gem-cubes.md](docs/dayan-gem-cubes.md))
- **Sun family:** MF8 Heaven's Eyes ([docs](docs/mf8-heavens-eyes.md)), MF8 Big Dipper ([docs](docs/mf8-big-dipper.md)) and MF8 Cullinan Cube ([docs](docs/mf8-cullinan-cube.md)): the Sunminx's pieces on a rhombic dodecahedron, on one with a half twisted, and on a cut-off pentagonal dipyramid; 36° turns, jumbling
- **More dodecahedra:** AJ 4x4 Curvy Dinominx ([docs](docs/aj-4x4-curvy-dinominx.md)), MF8 & Vergo Pentagram ([docs](docs/mf8-vergo-pentagram.md)), MF8 Void Master Pentultimate ([docs](docs/mf8-void-master-pentultimate.md)), MF8 Void Megaminx Pentultimate ([docs](docs/mf8-void-megaminx-pentultimate.md)) and LanLan Gear Megaminx, a Gear Cube in a dodecahedron ([docs](docs/lanlan-gear-megaminx.md))
- **XJ Tutt-Starminx:** a truncated icosahedron whose 20 hexagons turn and jumble ([docs](docs/xj-tutt-starminx.md))
- **Dodecahedra from TheCubicle:** 21 puzzles on one engine ([docs/dodecahedra-27.md](docs/dodecahedra-27.md)): face-turning (Pyraminx Crystal, Starminx II, Curvy Starminx, Evgeniy Curvy, Constrained and AJ Split Megaminx, Multi and Skewby Multi Dodecahedron, LanLan 12-Axis, both Hanoiminxes), corner-turning (Starminx I, MeiLong Rediminx, Bauhinia Rex and Bauhinia Ball) and edge- or circle-turning ones that jumble (Helicopter Dodecahedron and Ball, Petal, Clover, Andromeda and Andromeda Plus)
- **Crazy Megaminxes:** thirteen Megaminxes with one to three circles on every face, some of which stay when the face turns: the eight planets of DaYan and mf8, ShengShou, Calvin's Full-Function, AJ Double, mf8 Triple-Crazy and mf8 Crazy Curvy ([docs/crazy-megaminxes.md](docs/crazy-megaminxes.md))
- **Big Megaminxes:** Examinx (11 layers), Zettaminx (13), Yottaminx (15) and Ronnaminx (17, 4332 tiles), and the 1×1 ([docs/big-minxes.md](docs/big-minxes.md))
- **Face-turning:** Kilominx (corners-only Megaminx), Master Kilominx (4-layer Kilominx, face and slice turns), Elite Kilominx (6-layer Kilominx, face and slice turns), 8×8 Kilominx (8-layer Kilominx, face and slice turns), Megaminx (12 faces, face turns only), Gigaminx (5 layers, face and slice turns), Teraminx (7 layers, face and slice turns), Petaminx (9 layers, face and slice turns), Face-Turning Octahedron (8 faces turning in thirds, 42 moving pieces, 72 stickers; [docs/fto.md](docs/fto.md)), Master FTO (4-layer FTO, 86 moving pieces, 128 stickers, face/wide/slice turns; [docs/master-fto.md](docs/master-fto.md))
- **Cuboids:** a gallery of 88 cuboid models (among them the "Super" cuboids with circles in their faces), and the cubes from 2×2×2 to 21×21×21
- **Icosahedra and larger solids:** 25 puzzles from Icosaminx, Icosamate, Eitan's Star, Radiolarian and the Petal, Helicopter and Clover Icosahedra to the Tuttminx family, the Truncated Icosidodecahedra and the Hexecontaminx, with jumbling, curved cuts, void shells and gears ([docs/icosahedra.md](docs/icosahedra.md)). The [Icosahedral Mixup](docs/witeden-icosahedral-mixup.md) is with the Mixup Cubes
- **Prisms and pyramid towers:** thirteen from TheCubicle on one engine: ShengShou and mf8 pentahedra with two to five layers, the J2 Triangular Prism, ShengShou's 4- to 7-layer Pyramid Towers, and three jumbling ones, the Jumble Prisms I and II and the mf8 Rhomdo Plus ([docs/prisms.md](docs/prisms.md))
- **Gear puzzles from TheCubicle:** nine on one engine: QiYi Speed and Crazy Gear Cubes, HelloCube Gear Cube Extreme, LanLan Geary Cube, Timur Gear Cube Extreme, QiYi 2×2 Gear Cube and Gear Ball, and both Sam Gear Orbit Cubes ([docs/gearworks.md](docs/gearworks.md))
- **Clocks:** 24 clock puzzles from QiYi and Cube4You, from the 3×3 to the 8×8 and in maze, uni-wheel, hexagram, triangle and pentagon shapes. They run on their own gear-train engine ([docs/clocks.md](docs/clocks.md))
- **Bandaged, constrained and fused cubes:** 43 puzzles whose layers block each other: TomZ Constrained Cubes, Okamoto Latch and Quarter-Turn Cubes, Evgeniy's Spiral, Bricks and Fence Cubes, Evil Twin, Muscle Man, X-Cube Master, WitEden Roadblocks, Eitan's TriCube, Troy's 3D-Stars and more, most of them scrambled with algorithms searched for that puzzle ([docs/bandaged.md](docs/bandaged.md))
- **Joined (Siamese) puzzles:** 23 puzzles that share pieces with a partner, so one turn can swing the other round: Double and Triple Cubes, 4×4 and 5×5 Double Cubes, Glubicles, Double and Triple Megaminx, Double Pyraminxes, Siamese Octagons and Mirror Cubes, hybrids, and Tony Fisher's Overlapping Cube ([docs/siamese.md](docs/siamese.md))
- **Shape mods:** fifteen from TheCubicle on one engine: mirror, ghost and shift versions of the Square-1 and Square-2, a two-layer Super Square-1 and Cheese, the Container Cube, Golden Dodecahedron, Pillowed Hexaminx, Corner and Ivy Mastermorphix, Slim Pyraminx and Pyramonx ([docs/shapemods.md](docs/shapemods.md))
- **2×2×2 mods:** ten puzzles from TheCubicle that turn like a 2×2×2: QiYi Sail and 2×2 FTO, LevinStone, Square Wheel (six Square-1 layers on a cube), XingLun Star, DianSheng's Circus House, Lefun Dart, Calvin's Horror Mirror, WitEden 2×2 Megaminx and LanLan Dodecahedron ([docs/twos.md](docs/twos.md))
- **Squares:** eleven more of the Square-1 family on the same engine: ShengShou's Mr. M Square-0, Calvin's Square-2 and both Square-3 Plus, the YLogic Square-4, the Square-5 with its 9° steps, the golden Lam Curvy Square-5, Kanyon's Square-Equal and 2×3 Square-1, and two that block themselves and are scrambled with algorithms: Kanyon's 2×2 Constrained and Bandaged Circle Square-1 ([docs/squares.md](docs/squares.md))
- **N×N mods:** forty-six 4×4 to 10×10 and cuboid mods from TheCubicle on one engine: Fisher, windmill, axis and halfish 4×4s, mirror and ghost cubes up to 7×7, the Mastermorphix family up to 10×10, the UFO, Meson and Glassy House builds, 3×3×5, 4×4×5, 4×4×6 and 2×4×6 Fisher cuboids, the Octic and the QiYi Sail cubes ([docs/gridmods.md](docs/gridmods.md))
- **2×2 mods:** eleven from TheCubicle on the same engine: the QiYi Mirror Cube, LimCube's three Ghost Cubes, Lee's Ghost Fisher, Ghost Windmill, Axis, Fisher, Dual Fisher and Windmill cubes, and Calvin's Ghost Heart ([docs/gridmods-2x2.md](docs/gridmods-2x2.md))
- **Twisted cubes, DNA cubes and ghosts:** Eitan's Twist and FisherTwist Cubes, the metal MFJS DNA 3x3, Fisher DNA and Windmill DNA Cubes, the LanLan Curvy Windmill Cube with ball cuts, the clear Ninja Ghost Cube, Meffert's round Ghost Hedgehog and Tony Fisher's Pineapple ([docs/twists-and-ghosts.md](docs/twists-and-ghosts.md))
- **3×3 mods:** nine from TheCubicle: Z-Cube's Mirror Blocks, Axis Cube, Barrel and Cylinder, and YJ's Fisher, Windmill, Mastermorphix, Star Cube and Star Barrel, a pentagonal prism whose sides also stop halfway ([docs/gridmods-3x3.md](docs/gridmods-3x3.md))
- **Skewb, minx and Pyraminx mods:** thirty from TheCubicle on one engine: Skewbs as octahedron, dodecahedra, ghost, mirror, Fisher and twisted cubes; Megaminxes as icosahedron, ball, barrels, ghosts and mirror; Pyraminxes as cone, ghost, mirror, Penrose and pillow; the Dinomorphix and the three FanXin pyraminxes ([docs/remold.md](docs/remold.md))
- **Skewb, Dino, Redi, Ivy and 4-Corner cubes:** thirty-four more from TheCubicle on the same engine: Skewbs and Master Skewbs, squashed, nested, grid and maple-leaf ones; Dino and Redi Cubes, pillowed, hollow, as cylinder and barrel; Ivy and Rex Cubes; the Unicorn, Octo-Star and Pentacle Cube; and David Pitcher's jumbling 4-Corner Cubes, scrambled with algorithms ([docs/remold-cubes.md](docs/remold-cubes.md))

The bare site URL opens a landing page with a puzzle to try, the library's 17 groups and the controls. `?page=about` explains the solver project behind the site and links to the Puzzle Lens scanner. Each puzzle has its own link (`?puzzle=<id>`), and adding `&embed=1` shows only the puzzle.

**Solver rungs:** many puzzle pages (not yet those of the puzzles added last) have a button that opens the stages ("rungs") of that puzzle's solver on its own 3D model (`?puzzle=<id>&rungs=1`): which pieces each rung solves, which it keeps in place, which it disturbs, and one of its moves. See [docs/solver-rungs.md](docs/solver-rungs.md).

Controls: drag to rotate, click a piece to turn it (shift-click or right-click turns the other way), plus algorithm input, scramble, undo/redo and light/dark themes.

## Run locally

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # engine and notation tests
npm run build   # type-check and production build into dist/
npm run bake    # ready-made geometry, models and scrambles, after a change to an engine
```

Built with TypeScript, three.js, manifold-3d and Vite. Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.

## More

- `src/` holds one folder per puzzle (engine, rendering, UI).
- `src/rungs/` is the solver rung viewer; `tools/rungs/` exports its data and checks it in a browser.
- `src/landing/` is the landing page; `tools/landing/capture.mjs` retakes its pictures from the running app.
- `public/geometry/` holds what puzzle pages need ready-made, so that they open fast ([docs/ready-made-files.md](docs/ready-made-files.md)).
- `docs/` holds per-puzzle research notes and a playbook for adding a new puzzle.

## Credits

Every puzzle belongs to its designer and maker. Please support them by buying the real puzzles. This is an unofficial fan project, not affiliated with or endorsed by any puzzle maker, and it uses no official logos or artwork.
