# bash tools/bandaged/algs.sh SECONDS [ids]: four searches side by side
S=$1; L=$2; [ -z "$L" ] && L=$(grep -o "{ id: '[^']*'" src/bandaged/ids.ts | cut -d"'" -f2 | paste -sd,)
for k in 0 1 2 3; do g=$(echo $L | tr , '\n' | awk "NR%4==$k" | paste -sd,); [ -z "$g" ] && continue
  (ONLY=$g SECONDS=$S npx vitest run --config tools/bandaged/vitest.config.ts tools/bandaged/algs.gen.ts 2>&1 | grep -E "Error|FAIL" | head -5) & done; wait
python - <<'P'
import json,glob
for f in sorted(glob.glob('fit-out/bandaged/algs/*.json')):
    d=json.load(open(f))
    if 'pool' not in d: continue
    print(d['id'],d['shapes'],'whole' if d['whole'] else 'part','depth',d['depth'],'pool',d['pool'],'| pieces',d['pieces'],'reach',tuple(d['reach'].values()),'got',tuple(d['got'].values()),[a['n'] for a in d['algs']],d['ms'])
P
