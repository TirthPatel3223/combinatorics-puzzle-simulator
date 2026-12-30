# The side panel

The same order for every puzzle: title, Scramble / Reset / Undo / Redo (they stay in sight while the panel scrolls), the scramble once there is one, the turns, the moves, the algorithm field, the view. `tests/panels.test.ts` holds the panels to it.

## Moves

`MoveHistory` (`src/puzzle/history.ts`) keeps every move for undo. `push` is for a move of the player, whether made by a button, a key, a click on the puzzle or an algorithm: it is listed. `mix` is for a move of a scramble: it can be undone and is not listed.

## Turn tiles

A panel writes plain buttons (`.mv`) in rows or grids and lights up the pieces of a part when its button is hovered. `src/ui/turnTiles.ts` gathers the buttons that turn the same part into a tile: a picture of the puzzle with that part standing out, its name, and an arrow button for each way. The buttons stay the panel's own, so listeners, `is-blocked`, `disabled` and new texts keep working, but they leave their rows: find them by their own data, never through the row.

- Which buttons belong together is read from their data attributes (`PART_DATA`), otherwise from the name.
- A button that only knew Shift-click gets a second one for the way back. Half turns do not.
- `src/ui/turnNames.ts` puts names into words (DBL: bottom back left). Panels whose parts are lettered A, B, C or after colours get no words.
- `data-spins` on a card: the pieces spin in place, so the part is not nudged. `data-cube-axes`: the names float beside the axis, so the axis is taken from the name.
- Four tiles a row, five from 17 parts on, six from 33 on.

## Pictures and hovering

`src/render/spotlight.ts` finds the lit pieces in the scene (emissive light, or the colour of a copy in an instanced mesh), so it knows no puzzle in particular. It pales the puzzle and draws the lit pieces again in their own colours, still covered by what is in front of them. For a picture of a part at the back or below, the puzzle is turned until its stickers can be seen. The pictures are taken one per frame in a corner of the stage's canvas while nobody touches the puzzle, and again after another mode is chosen. While a button is hovered the part is nudged a few degrees the way it would turn.

A part that faces away from the viewer cannot be shown that way, so the puzzle on the stage leans round, upright, until the part is in sight, and goes back when the pointer leaves the tiles. After a tap it does so while the part turns. This is `lean` on the `Stage`: a rotation on top of how the user holds the puzzle, which it does not change. Taking hold of the puzzle ends it: `rotateBy` makes it part of the pose, so a drag goes on from what is seen. Slices through the middle and flat puzzles do not need it. Nothing is ever painted over the puzzle: no arrows, no tinted shapes.

A hover ends when the pointer is outside the tile, whether or not a `pointerleave` came: a panel that writes its buttons anew after a move takes the tile away from under the pointer. The panel's handler has to obey the end of a hover also while something turns.

## Checks

    node tools/panel/shots.mjs <out dir> megaminx square-1 --hover=3 --theme=dark
    node tools/panel/audit.mjs <out.json> megaminx --turns=6
    node tools/panel/mouse.mjs megaminx cuboid:3x3x3

The audit opens puzzles in Chrome and checks that every tile has a picture, that the nudge has the axis and the way of the real turn, that hovered parts at the back come into sight and the puzzle goes back after, that a scramble leaves Moves empty, and that buttons and clicks on the puzzle fill it. `mouse.mjs` works with a real mouse: after a click and leaving, nothing stays lit, and a drag turns the puzzle with the hand.
