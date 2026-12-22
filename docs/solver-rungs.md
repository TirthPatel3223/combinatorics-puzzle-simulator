# Solver rungs

`?puzzle=<id>&rungs=1` (the "Solver rungs" button on every puzzle page) shows how the solving pipeline takes a puzzle apart. The
solver works in rungs: each one puts a group of pieces right, using only moves that keep the earlier rungs solved.

For every rung the page shows the puzzle before and after it, one of its moves, and:

| Look | Meaning |
| --- | --- |
| own colours, light blue plastic | solved by this rung |
| own colours, muted | solved earlier and kept in place, or nothing to solve |
| dark grey | a later rung solves it, and this rung's moves disturb it |
| light grey | a later rung solves it, and this rung leaves it alone |

`&rung=3` opens a rung directly. The arrow keys step through them.

## Where the data comes from

`public/rungs/<ladder>.json` is written by `tools/rungs/export_rungs.py` from the shared ladders of the solving pipeline
(`Cube_Solving_Pipeline`, `data/auto/<puzzle>/shared_r7`). Which pieces a rung solves and disturbs is worked out from the ladder's own
moves, and the positions before and after the rungs belong to one real solve. The script stops with an error for a puzzle if the
ladder was made for another version of it, if a rung breaks an earlier one, or if a piece would have to bend.

What the numbers are:

- **Positions** are exact for ladders with a certificate and an estimate for the Gigaminx, Teraminx, Petaminx, Sunminx and Time Machine.
- **Turns** are estimates from the design of the ladder, not measured solves.
- **Neural network** means a rung has too many positions for a table. Those networks are not trained yet.
- For puzzles that change shape, the rungs start once the solved shape is back. Getting there is a separate step of the solver.

The Maltese Gear Cube on tirthpatel.org shows an older ladder of five rungs, which is trained. The one here has four.

To update after the ladders change:

```bash
npx vitest run --config tools/rungs/vitest.config.ts     # sticker frames of the three Copters, into tools/rungs/out
python tools/rungs/export_rungs.py [puzzle ...]
npm run dev
python tools/rungs/check.py                              # in another terminal: all puzzles in a browser, about a minute
```

## How it works

- `data.ts`: the file format, and the names of the ladders (`ladderId`).
- `match.ts`: finds the solver's pieces on the puzzle's 3D model. The solver knows where every sticker is, so whatever is drawn there
  belongs to that sticker's piece. No puzzle needs code of its own, except that the Gear Ball, Egg and Mastermorphix are cubes to the
  solver and are matched by the names of their parts.
- `view.ts`: draws copies of the app's meshes in the positions and colours of a rung. The app's own puzzle is hidden and stays solved.
- `start.ts`: the page. `src/render/stageHook.ts` hands it the stage and turns off tapping.

A new puzzle needs a ladder in the pipeline, an export, and a line in `ladderId` if its name differs. `tests/rungs.test.ts` fails for a
library entry without a file.
