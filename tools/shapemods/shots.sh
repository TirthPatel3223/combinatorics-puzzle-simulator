# bash tools/shapemods/shots.sh OUT W H ids|all step...: three browsers side by side, my dev server on 5391 (or PORT)
O=$1; W=$2; H=$3; L=$4; shift 4; T=$(cygpath -m "$CLAUDE_JOB_DIR/tmp")
[ "$L" = all ] && L=$(grep -o "{ id: '[^']*'" src/shapemods/ids.ts | cut -d"'" -f2 | paste -sd,)
for k in 0 1 2; do g=$(echo $L | tr , '\n' | awk "NR%3==$k" | paste -sd,); [ -z "$g" ] && continue
  python tools/shapemods/jobs.py $T/j$k.json $W $H $g "$@"; (GPU=1 node tools/shapemods/shot.mjs http://127.0.0.1:${PORT:-5391} $O $T/j$k.json > $T/s$k.log 2>&1; cat $T/s$k.log) & done; wait
