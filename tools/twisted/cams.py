"""python tools/twisted/cams.py   hands the cameras fitted here (fit-out/twisted/*.json) and their photos on to tools/gridmods/layover.py"""
import json, math, numpy as np, cv2, os
HERE = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(HERE, '../gridmods/'); OUT = os.path.join(HERE, '../../fit-out/twisted/')
JOBS = {'burr4': 'manqube-4x4-burr-mirror', 'burr5': 'manqube-5x5-burr-mirror', 'ai': 'xu-ai-bandaged-mirror-4x4', 'super': 'lee-super-mirror-4x4', 'penrose': 'manqube-4x4-penrose-mirror', 'crazy-mirror': 'lee-mirror-crazy-3x3x2', 'crazy-ghost': 'lee-ghost-crazy-3x3x2'}
use, photos = (json.load(open(G + f)) for f in ('layover.json', 'photos.json'))
def add(puzzle, k, name, cam, turn, tilt):
    R = cv2.Rodrigues(np.array(cam[:3], float))[0] @ np.array(turn, float) @ cv2.Rodrigues(np.array(tilt, float))[0]; key = f'{puzzle}-{k}'
    use[key] = {**use.get(key, {}), 'puzzle': puzzle, 'cam': [round(float(x), 5) for x in (*cv2.Rodrigues(R)[0].ravel(), cam[3], cam[4], math.exp(cam[5]), cam[6] + math.log(2))]}; photos[key] = ['twisted-mirrors/photos/' + name, None]
for job, puzzle in JOBS.items():
    if not os.path.exists(OUT + job + '.json'): print('no', job); continue
    d = json.load(open(OUT + job + '.json')); tilt = d['t'][:3] if job == 'crazy-ghost' else [0, 0, 0]
    for k, (name, (cam, turn)) in enumerate(sorted(d['cams'].items()), 1): add(puzzle, k, name, cam, turn, tilt)
for k, name in enumerate(('092520', '091642', '091723', '092500'), 1):
    f = OUT + f'curvy-{name}.json'
    if os.path.exists(f): add('manqube-4x4-curvy-mirror', k, f'curvy/{name}.jpg', json.load(open(f))['cam'], np.eye(3).tolist(), [0, 0, 0])
open(G + 'layover.json', 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in use.items()) + '\n}\n')
open(G + 'photos.json', 'w', newline='\n').write(json.dumps(photos, indent=0))
print(len(use), 'cameras')
