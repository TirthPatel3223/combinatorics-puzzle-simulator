# The meshes of the 14 pocket puzzles in four runs side by side, then their layovers: sh tools/assorted/pocket.sh [id...]
ids=${*:-qiyi-pyramorphix mozhi-pyramorphinx mefferts-pyraminx-diamond calvins-pyraminx-star-2x2 mefferts-pyrastar fangshi-limcube-2x2-transform-pyraminx limcube-2x2-transform-rhombohedron-ii limcube-rhombohedron-iii fangshi-limcube-2x2-frame-pyraminx diansheng-galaxy-penrose-2x2 calvins-twisted-2x2 diansheng-galaxy-squished-2x2 diansheng-galaxy-barrel-2x2 diansheng-x2-cube}
mkdir -p fit-out/assorted
echo $ids | tr ' ' '\n' | awk '{g[NR%4]=g[NR%4] (g[NR%4]?",":"") $0} END {for (i in g) print g[i]}' > fit-out/assorted/groups.txt
n=0; while read -r g; do n=$((n+1)); ONLY=$g npx vitest run --config tools/assorted/vitest.config.ts tools/assorted/quick.gen.ts tools/assorted/layover.gen.ts > fit-out/assorted/q$n.log 2>&1 < /dev/null & done < fit-out/assorted/groups.txt; wait
grep -h "Error" fit-out/assorted/q?.log | sort -u
[ -n "$NOLAY" ] || python tools/assorted/lay.py $ids
