#!/bin/sh
# Piece counts, the example and a scramble of the puzzles named, side by side.
for G in "$@"; do ONLY=$G timeout 110 npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/quick.gen.ts 2>&1 | grep -E "×|rror" & done; wait
for G in "$@"; do for I in $(echo $G | tr , ' '); do cat fit-out/assorted/quick-$I.txt; done; done
