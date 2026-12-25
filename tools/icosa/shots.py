"""Screenshots of the running app:  python tools/icosa/shots.py <out.png> <puzzle id | id:js> ...   (dev server on port 5226)"""
import sys, json, subprocess, os, cv2, numpy as np
out, jobs = sys.argv[1], sys.argv[2:]; d = 'fit-out/icosa/shots'; os.makedirs(d, exist_ok=True); W, H = int(os.environ.get('W', 1000)), int(os.environ.get('H', 640)); job = []; files = []
for i, j in enumerate(jobs):
    k, _, js = j.partition(':'); f = f'{i}.png'; files.append(f); full = 'FULL' in os.environ
    job.append(dict(url=f'?puzzle={k}' + ('' if full else '&embed=1'), w=W, h=H, load=int(os.environ.get('LOAD', 3500)), steps=[*([dict(js=js), dict(wait=int(os.environ.get('WAIT', 800)))] if js else []), dict(shot=f)]))
json.dump(job, open(d + '/job.json', 'w')); print(subprocess.run(['node', 'tools/icosa/shot.mjs', 'http://localhost:5226/', d, d + '/job.json'], capture_output=True, text=True, env={**os.environ, 'GPU': '1'}).stdout[-2500:])
ims = [cv2.imread(f'{d}/{f}') for f in files]; n = int(os.environ.get('COLS', 3)); ims += [np.full_like(ims[0], 255)] * (-len(ims) % n)
cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]))
