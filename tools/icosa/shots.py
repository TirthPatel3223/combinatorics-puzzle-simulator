"""Screenshots of the running app:  python tools/icosa/shots.py <out.png> <puzzle id | id:js> ...   (dev server on port 5226)"""
import sys, json, subprocess, os, cv2, numpy as np
out, jobs = sys.argv[1], sys.argv[2:]; d = 'fit-out/icosa/shots'; os.makedirs(d, exist_ok=True); W, H = int(os.environ.get('W', 1000)), int(os.environ.get('H', 640)); job = []; files = []
READY = "const nap=t=>new Promise(r=>setTimeout(r,t));const q=s=>document.querySelector(s);for(let i=0;i<200&&(!q('[data-ref=speed]')||/Building/.test(q('[data-ref=status]').textContent));i++)await nap(100);const sp=v=>{const r=q('[data-ref=speed]');r.min=.001;r.max=400;r.step=.001;r.value=v;r.dispatchEvent(new Event('input'))};"
WRAP = lambda b: '(async()=>{' + READY + b + '})()'
SCR = "sp(400);q('[data-action=scramble]').click();for(let i=0;i<900&&(!q('[data-ref=scrambleText] span')||q('[data-ref=scrambleText] .is-ahead'));i++)await nap(50);await nap(200)"
MID = lambda a, b: f"sp(400);const f=q('[data-ref=algForm]'),go=t=>{{q('[data-ref=alg]').value=t;f.requestSubmit()}};if({json.dumps(a)}){{go({json.dumps(a)});await nap(2500)}}sp(.1);go({json.dumps(b)});await nap(1700)"
def script(j):
    """'' | view=face | scr | mid=<played before>;<caught half way> | any javascript; joined with '&&'"""
    out = ''
    for part in filter(None, j.split('&&')):
        if part == 'scr': out += SCR + ';'
        elif part.startswith('mid='): a, _, b = part[4:].rpartition(';'); out += MID(a, b) + ';'
        elif part.startswith('view='): out += f"q('[data-view={part[5:]}]').click();await nap(900);"
        else: out += part + ';'
    return WRAP(out)
for i, j in enumerate(jobs):
    k, _, js = j.partition(':'); f = f'{i}.png'; files.append(f); full = 'FULL' in os.environ
    job.append(dict(url=f'?puzzle={k}' + ('' if full else '&embed=1'), w=W, h=H, load=int(os.environ.get('LOAD', 600)), steps=[dict(js=script(js)), dict(wait=int(os.environ.get('WAIT', 300))), dict(shot=f)]))
json.dump(job, open(d + '/job.json', 'w')); print(subprocess.run(['node', 'tools/icosa/shot.mjs', 'http://localhost:5226/', d, d + '/job.json'], capture_output=True, text=True, env={**os.environ, 'GPU': '1'}).stdout[-2500:])
ims = [cv2.imread(f'{d}/{f}') for f in files]; n = int(os.environ.get('COLS', 3)); ims += [np.full_like(ims[0], 255)] * (-len(ims) % n)
cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]))
