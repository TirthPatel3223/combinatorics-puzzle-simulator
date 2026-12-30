#!/bin/sh
# sh tools/dodeca/c1lay.sh [photo ...]   Megaminx Ball C1: the app's meshes, moved as on each fitted photo, laid over it (and the same with other cuts).
python tools/dodeca/c1cam.py || exit 1
while IFS='|' read -r key moves; do
  case " $* " in "  "|*" $key "*) ;; *) continue;; esac
  MOVES="$moves" AS="c1-$key" npx vite-node tools/dodeca/export.gen.ts verypuzzle-megaminx-ball-c1 < /dev/null || exit 1
  WORKERS=1 python tools/dodeca/layover.py "c1-$key" < /dev/null
done < fit-out/dodeca/c1/moves.txt
