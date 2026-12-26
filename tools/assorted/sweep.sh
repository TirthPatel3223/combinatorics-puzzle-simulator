#!/bin/sh
# Scores of other proportions on the photos: tools/assorted/sweep.sh <id> '{"deep":0.5}' ...  (names as in SIZES)
I=$1; shift; k=0; rm -f fit-out/assorted/mesh/$I~*.json; A=
for t in "$@"; do TUNE="[$t]" FROM=$k ONLY=$I timeout 100 npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts 2>&1 | grep -E "rror" & A="$A $I~$k"; k=$((k+1)); [ $((k%6)) = 0 ] && wait; done; wait
k=0; for t in "$@"; do echo "$k $t"; k=$((k+1)); done
python tools/assorted/lay.py $A | sed 's/!hull=[^ ]*//' | cut -d' ' -f1-2,3-
