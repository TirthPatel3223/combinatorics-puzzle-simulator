# sh tools/fenz/lay.sh right '{}' id...   the final meshes of these puzzles, two at a time, for tools/gridmods/layover.py
name=$1; change=$2; shift 2
printf '%s\n' "$@" | xargs -P 3 -I% npx vite-node tools/assorted/export.gen.ts fenz-bermuda-% $name "$change"
