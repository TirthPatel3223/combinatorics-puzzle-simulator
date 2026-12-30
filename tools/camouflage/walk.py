"""Plays the seven puzzles on the running dev server: python tools/camouflage/walk.py; then for k in 0 1 2 at once:
  GPU=1 node tools/bandaged/shot.mjs http://localhost:5217 fit-out/camouflage/walk fit-out/camouflage/walk$k.json
Every turn button is pressed from a state where its part can turn (parts that are shut at first are opened by turns), then every other
control. Reads what the panel says, what spills over at 1280 and 390 px, and takes screenshots."""
import json, re, sys
IDS = sys.argv[1:] or re.findall(r"\{ id: '([^']+)'", open('src/bandaged/hiddenIds.ts', encoding='utf8').read())
Q = """const q=(s)=>document.querySelector(s),all=(s)=>[...document.querySelectorAll(s)],st=()=>q('[data-ref=status]').textContent,nap=(t)=>new Promise(r=>setTimeout(r,t)),
count=()=>Number(q('[data-ref=count]').textContent),until=async(f,ms=9000)=>{const t0=performance.now();while(!f()&&performance.now()-t0<ms)await nap(25);return f()},
fast=()=>{const r=q('[data-ref=speed]');r.value=r.max;r.dispatchEvent(new Event('input',{bubbles:true}))},
alg=(t)=>{q('[data-ref=alg]').value=t;q('[data-ref=algForm]').requestSubmit();const e=q('[data-ref=algError]');return e.hidden?null:e.textContent},
reset=async()=>{q('[data-action=reset]').click();await until(()=>st().startsWith('Solved')&&count()===0)},
undos=async()=>{const u=q('[data-action=undo]');let n=0;while(!u.disabled&&n<200){u.click();n++}return n},
spill=()=>{const p=q('#panel'),out=[document.documentElement.scrollWidth-innerWidth,p.scrollWidth-p.clientWidth];
 for(const e of all('#panel button, #panel .card, #panel .shape-row, #panel code, #panel h1, #panel .brand__meta')){const b=e.getBoundingClientRect(),c=(e.closest('.card')??p).getBoundingClientRect();if(b.width&&(b.right>c.right+.6||b.left<c.left-.6||(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)))out.push((e.dataset.grip?'grip ':'')+e.textContent.trim().slice(0,20))}return out};"""
F = lambda b: '(async()=>{' + Q + b + '})()'
jobs = []
for i in IDS:
    o = json.load(open(f'fit-out/camouflage/search/{i}.json'))['openers']
    ways = ["Fw Bw'", "Fw' Bw", "Rw Lw'", "Rw' Lw", 'Rw2 Lw2'] + list(dict.fromkeys(w for v in o.values() for w in v[:2]))
    buttons = F("""fast();const ways=%s,bad=[],opened=[];let ok=0;for(const b of all('[data-grip]')){const n=b.textContent;let way='',k0=0;
if(b.classList.contains('is-blocked')){b.click();if(!q('[data-action=undo]').disabled)bad.push(n+' turned though shut');if(!q('[data-ref=status]').classList.contains('is-flash'))bad.push(n+' shut without a word');
 for(const w of ways){if(alg(w)){continue}const k=w.split(' ').length;await until(()=>count()===k);await nap(60);if(!b.classList.contains('is-blocked')){way=w;k0=k;break}await reset()}
 if(!way){bad.push(n+' never opened');continue}opened.push(n+' after '+way)}
const c=count();b.click();await nap(120);if(count()!==c)bad.push(n+' is in the Moves card');const u=await undos();/* the word that a part is blocked may still stand there */await until(()=>!q('[data-ref=status]').classList.contains('is-flash'),2500);if(u!==k0+1||!st().startsWith('Solved'))bad.push(n+' undone in '+u+', '+st());else ok++;await reset()}
return ['buttons',all('[data-grip]').length,'ok',ok,'bad',bad,'opened',opened]""" % json.dumps(ways))
    jobs.append({'url': '/?puzzle=' + i, 'w': 1280, 'h': 900, 'load': 1500, 'steps': [
        {'js': F("await until(()=>!st().startsWith('Building'),15000);await nap(600);const l=q('link[rel~=icon]').href;return [q('.brand__title').textContent,q('.brand__meta').textContent,st(),'views',all('[data-view]').map(b=>b.textContent).join(),'spill',spill(),'icon',l.split('/').pop(),(await fetch(l)).status]")},
        {'shot': i + '.corner.png'}, {'js': F("q('[data-view=face]').click();await nap(900)")}, {'shot': i + '.face.png'}, {'js': F("q('[data-view=edge]').click();await nap(900)")}, {'shot': i + '.edge.png'},
        {'js': F("q('[data-ref=labels]').click();q('[data-view=corner]').click();await nap(900)")}, {'shot': i + '.names.png'}, {'js': F("q('[data-ref=labels]').click()")},
        {'js': buttons},
        {'js': F("const m=all('[data-mode]');if(!m.length)return 'one mode';m[1].click();const b=all('[data-grip]').find(x=>x.textContent==='2D');b.click();await nap(900);return ['next stop',st()]")},
        {'shot': i + '.stop.png'}, {'js': F("all('[data-mode]')[0]?.click();await reset()")},
        {'js': F("const t=q('[data-ref=alg]').placeholder,e=alg(t);await until(()=>count()===t.split(' ').length);const m=q('[data-ref=history]').textContent;q('[data-action=undo]').click();await nap(700);const u=count();q('[data-action=redo]').click();await nap(700);const r=count();const bad=alg('Xyz');await reset();return ['example',t,'error',e,'listed',m,'undo',u,'redo',r,'nonsense',bad]")},
        {'click': [420, 450]}, {'wait': 700}, {'js': F("const s=st(),u=await undos();await reset();return ['click on the puzzle',s,'turns',u]")},
        {'js': F("fast();q('[data-action=scramble]').click();await nap(300);await until(()=>!all('[data-ref=scrambleText] .is-ahead').length,30000);await nap(400);return [st(),'scramble turns',q('[data-ref=scrambleText]').textContent.trim().split(/\\s+/).length,'Moves card',count(),q('[data-ref=history]').textContent,'spill',spill()]")},
        {'shot': i + '.mixed.png'}, {'size': [390, 844]}, {'wait': 800}, {'js': F("return ['390 px spill',spill()]")}, {'shot': i + '.390.png'},
        {'js': F("const p=q('.actions');p.scrollIntoView({block:'end'});await nap(300)")}, {'shot': i + '.390-turn.png'}, {'js': F("q('#h-moves').scrollIntoView({block:'end'});await nap(300)")}, {'shot': i + '.390-alg.png'}]})
# Three parts, to run side by side; the Lee cube has the most buttons and leads the first one.
for k in range(3): json.dump(jobs[::-1][k::3], open(f'fit-out/camouflage/walk{k}.json', 'w'))
