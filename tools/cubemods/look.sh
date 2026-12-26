#!/bin/sh
# Three views of puzzles from the running site in one sheet: tools/cubemods/look.sh <out.png> <id>...
O=$1; shift; P=$(cat fit-out/cubemods/port); mkdir -p fit-out/cubemods/shots
python - "$@" <<'P'
import json,sys
V=lambda v:"document.querySelector('[data-view=%s]').click()"%v
for k in range(3): json.dump([{'url':'/?puzzle='+i,'w':1100,'h':760,'load':3800,'steps':[{'shot':i+'-corner.png'},{'js':V('face')},{'wait':900},{'shot':i+'-face.png'},{'js':V('edge')},{'wait':900},{'shot':i+'-edge.png'}]} for i in sys.argv[1:][k::3]],open(f'fit-out/cubemods/job{k}.json','w'))
P
for k in 0 1 2; do GPU=1 timeout 80 node tools/cubemods/shot.mjs http://localhost:$P fit-out/cubemods/shots fit-out/cubemods/job$k.json & done; wait
python - "$O" "$@" <<'P'
import sys
from PIL import Image
o,*ids=sys.argv[1:]; w,h=560,560; n=2 if len(ids)>2 else 1; S=Image.new('RGB',(w*3*n,h*-(-len(ids)//n)))
for k,i in enumerate(ids):
    for j,v in enumerate(('corner','face','edge')):
        im=Image.open(f'fit-out/cubemods/shots/{i}-{v}.png').convert('RGB').crop((0,90,680,760)); S.paste(im.resize((w,h),Image.LANCZOS),((k%n*3+j)*w,k//n*h))
S.thumbnail((2400,2400)); S.save(o)
P
