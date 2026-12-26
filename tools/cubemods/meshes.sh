#!/bin/sh
# Writes the final meshes of all puzzles (or those named) for layover.py, a few at a time.
A=${*:-$(grep -o "{ id: '[^']*" src/cubemods/ids.ts | cut -c8-)}; echo $A | tr ' ' '\n' | awk '{g[NR%4]=g[NR%4] (g[NR%4]?",":"") $1} END {for (k in g) print g[k]}' > fit-out/cubemods/groups.txt
while read -r G; do ONLY=$G timeout 100 npx vitest run --config tools/cubemods/vitest.config.ts tools/cubemods/layover.gen.ts 2>&1 | grep -E "×|rror" & done < fit-out/cubemods/groups.txt; wait
