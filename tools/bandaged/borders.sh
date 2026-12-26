#!/bin/bash
# Scores several sticker borders (added to each puzzle's own) with the cameras held: bash tools/bandaged/borders.sh "-0.02 0.0 0.02" [names]
B=$1; shift
for b in $B; do SUFFIX=-b$b python tools/bandaged/layover.py "$@" > /dev/null || echo bad; done
python - $B <<'P'
import json, sys
B = sys.argv[1:]; R = [{r['n']: r for r in json.load(open(f'fit-out/bandaged/border-b{b}.json'))} for b in B]
for n in R[0]: v = [r[n]['right'] for r in R]; print(f"{n:3d} {R[0][n]['name'][:30]:30s}", ' '.join(f'{x:.3f}' for x in v), ' best', B[v.index(max(v))], ' cuts', ' '.join(f"{r[n]['cuts']:.0f}" for r in R))
P
