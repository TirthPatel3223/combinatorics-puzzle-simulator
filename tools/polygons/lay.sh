#!/bin/sh
# Final meshes, then the layovers, puzzles side by side: tools/polygons/lay.sh [id...]
[ $# -gt 0 ] || set -- mf8-super-square-1 kanyon-triangle-1 kanyon-curvy-pentagon-1 kanyon-hexagon-0 kanyon-hexagon-0-tower kanyon-hexagon-1 kanyon-heptagon-1 kanyon-octagon-1
for k in 0 1 2 3; do ids=$(printf '%s\n' "$@" | awk "NR%4==$k" | paste -sd,); [ -z "$ids" ] || ONLY=$ids npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/layover.gen.ts 2>&1 | grep -E "Error|FAIL" & done; wait
python tools/polygons/lay.py "$@"
