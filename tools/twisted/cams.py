"""python tools/twisted/cams.py   hands the cameras fitted here (fit-out/twisted/*.json) and their photos on to tools/gridmods/layover.py"""
import json, math, numpy as np, cv2, os
HERE = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(HERE, '../gridmods/'); OUT = os.path.join(HERE, '../../fit-out/twisted/')
JOBS = {'curvy': 'manqube-4x4-curvy-mirror', 'burr4': 'manqube-4x4-burr-mirror', 'burr5': 'manqube-5x5-burr-mirror', 'ai': 'xu-ai-bandaged-mirror-4x4', 'super': 'lee-super-mirror-4x4', 'penrose': 'manqube-4x4-penrose-mirror', 'crazy-mirror': 'lee-mirror-crazy-3x3x2', 'crazy-ghost': 'lee-ghost-crazy-3x3x2'}
use, photos = (json.load(open(G + f)) for f in ('layover.json', 'photos.json'))
def add(puzzle, k, name, cam, turn, tilt):
    R = cv2.Rodrigues(np.array(cam[:3], float))[0] @ np.array(turn, float) @ cv2.Rodrigues(np.array(tilt, float))[0]; key = f'{puzzle}-{k}'
    use[key] = {**use.get(key, {}), 'puzzle': puzzle, 'cam': [round(float(x), 5) for x in (*cv2.Rodrigues(R)[0].ravel(), cam[3], cam[4], math.exp(cam[5]), cam[6] + math.log(2))]}; photos[key] = ['twisted-mirrors/photos/' + name, None]
for job, puzzle in JOBS.items():
    if not os.path.exists(OUT + job + '.json'): print('no', job); continue
    for key in [k for k, u in use.items() if u['puzzle'] == puzzle and ('crazy' in job or job == 'penrose')]: use.pop(key); photos.pop(key, 0)
    d = json.load(open(OUT + job + ('-refined.json' if os.path.exists(OUT + job + '-refined.json') else '.json'))); tilt = d['t'][:3] if job == 'crazy-ghost' else [0, 0, 0]
    for k, (name, (cam, turn)) in enumerate(sorted(d['cams'].items()), 1): add(puzzle, k, name, cam, turn, tilt); use[f'{puzzle}-{k}'].update({'turned': d['turned'][name]} if name in d.get('turned', {}) else {})
# The Curvy Mirror lies on cloth in folds: everything outside its outline is left out, and black and yellow are told apart by brightness.
from PIL import Image, ImageOps
for key, u in use.items():
    if u['puzzle'] != 'manqube-4x4-curvy-mirror': continue
    c = u['cam']; w, h = ImageOps.exif_transpose(Image.open(os.path.join(HERE, '../../dev-assets', photos[key][0]))).size; S = max(w, h) / 2; R = cv2.Rodrigues(np.array(c[:3]))[0]
    q = np.array(np.meshgrid(*[(-1, 1)] * 3)).reshape(3, -1).T @ R.T + [c[3], c[4], -c[5]]; f = np.exp(c[6]) / -q[:, 2]; p = np.stack([w / 2 + q[:, 0] * f * S, h / 2 - q[:, 1] * f * S], 1)
    H = cv2.convexHull(p.astype(np.float32))[:, 0]; m = H.mean(0); H = m + (H - m) * 1.012; far = m + (H - m) / np.linalg.norm(H - m, axis=1, keepdims=True) * 4 * S
    u.update(mono=True, clean=True, dark=85 if key.endswith('-1') else 62, blank=[np.array([H[i], H[(i + 1) % len(H)], far[(i + 1) % len(H)], far[i]]).round().astype(int).tolist() for i in range(len(H))])
use.pop('manqube-4x4-penrose-mirror-3', 0); photos.pop('manqube-4x4-penrose-mirror-3', 0)
open(G + 'layover.json', 'w', newline='\n').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in use.items()) + '\n}\n')
open(G + 'photos.json', 'w', newline='\n').write(json.dumps(photos, indent=0))
print(len(use), 'cameras')
