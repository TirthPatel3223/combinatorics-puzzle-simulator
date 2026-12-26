#!/bin/sh
# Plays every puzzle on the running site: scramble, undo all, example, a click on the puzzle, overflow at 1280 and 390 px. Shots in fit-out/cubemods/walk.
P=$(cat fit-out/cubemods/port); mkdir -p fit-out/cubemods/walk
python - "$@" <<'P'
import json,sys
Q="const q=(s)=>document.querySelector(s),st=()=>q('[data-ref=status]').textContent,nap=(t)=>new Promise(r=>setTimeout(r,t));"
OVER="[document.documentElement.scrollWidth-innerWidth,q('#panel').scrollWidth-q('#panel').clientWidth]"
F=lambda b:"(async()=>{"+Q+b+"})()"
jobs=[{'url':'/?puzzle='+i,'w':1280,'h':820,'load':4000,'steps':[
 {'js':F("return ['start',st(),q('.brand__title').textContent,'overflow',"+OVER+",'link hidden',q('#rungs-link').hidden,'favicon',(await fetch(q('link[rel~=icon]').href)).status]")},
 {'click':[420,440]},{'wait':700},
 {'js':F("const m=q('[data-ref=history]').textContent,s=st();q('[data-action=undo]').click();await nap(500);return ['clicked',m,s,'after undo',st()]")},
 {'js':F("const r=q('[data-ref=speed]');r.value=2.5;r.dispatchEvent(new Event('input',{bubbles:true}));q('[data-ref=alg]').value=q('[data-ref=alg]').placeholder;q('.alg button').click();await nap(300);const e=q('[data-ref=algError]');const m=q('[data-ref=history]').textContent;q('[data-action=reset]').click();return ['example',m,'error',e.hidden?'none':e.textContent,'reset',st()]")},
 {'js':F("q('[data-action=scramble]').click();await nap(1500);return ['scrambled',st(),'moves',q('[data-ref=count]').textContent,'listed',document.querySelectorAll('.history__move').length]")},
 {'wait':17000 if i in('rhomdo-plus',) else 10000 if 'jumble' in i else 6500},{'shot':i+'-mixed.png'},
 {'size':[390,844]},{'wait':700},{'js':F("return ['390 overflow',"+OVER+"]")},{'shot':i+'-390.png'},{'size':[1280,820]},
 {'js':F("let n=0;const u=q('[data-action=undo]');while(!u.disabled&&n<400){u.click();n++}return ['undone',n,st()]")}]} for i in sys.argv[1:]]
for k in range(5): json.dump(jobs[k::5],open(f'fit-out/cubemods/walk{k}.json','w'))
P
for k in 0 1 2 3 4; do GPU=1 timeout 85 node tools/cubemods/shot.mjs http://localhost:$P fit-out/cubemods/walk fit-out/cubemods/walk$k.json & done; wait
