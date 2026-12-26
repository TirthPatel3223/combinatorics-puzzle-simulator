#!/bin/sh
# Which width of the black border fits the photos best: tools/assorted/borders.sh id,id  (cameras from place.py)
for b in 0.028 0.034 0.040 0.046; do MESH=fit-out/assorted/b$b BORDER=$b ONLY=$1 timeout 90 npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts 2>&1 | grep -E "×|rror" & done; wait
for b in 0.028 0.034 0.040 0.046; do MESH=fit-out/assorted/b$b timeout 50 python tools/assorted/layover.py $(echo $1 | tr , ' ') 2>/dev/null | sed "s/^/$b /" & done | sort -k2; wait
