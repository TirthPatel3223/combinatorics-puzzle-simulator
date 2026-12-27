#!/bin/bash
# bash tools/gearworks/shots.sh <port> <out dir> [id ...] - three views of each puzzle, and sheets of them
O="$2"; mkdir -p "$O/shots"; node tools/gearworks/jobs.mjs "$(cygpath -m "$O")" "${@:3}"
for i in 0 1 2; do GPU=1 timeout 100 node tools/clocks/shot.mjs "http://localhost:$1" "$O/shots" "$O/job$i.json" & done; wait
python - "$(cygpath -m "$O/shots")" "${@:3}" <<'P'
import sys,cv2,numpy as np,glob,os
d=sys.argv[1]; ids=sys.argv[2:] or sorted({os.path.basename(f)[:-11] for f in glob.glob(d+'/*-corner.png')})
for k in range(0,len(ids),3):
    rows=[]
    for i in ids[k:k+3]:
        r=[cv2.imread(f'{d}/{i}-{v}.png') for v in ('corner','mid','face')]
        rows.append(np.hstack([x[110:800,:830] if x is not None else np.zeros((690,830,3),np.uint8) for x in r]))
    cv2.imwrite(f'{d}/sheet{k//3}.png',cv2.resize(np.vstack(rows),None,fx=.72,fy=.72,interpolation=3))
print(ids)
P
