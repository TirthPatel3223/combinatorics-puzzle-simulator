"""Puts the crazy cubes' photos, cut out round the cube, with the cameras crazyfit.py found, into photos.json."""
import json, glob, numpy as np
import sys; sys.path.insert(0, 'tools/assorted')
from crazyfit import project, K
J = json.load(open('tools/assorted/photos.json')); cams = {}
for f in sorted(glob.glob('fit-out/assorted/crazy-*.json')):
    for p, (H, W), c in json.load(open(f))['cams']: cams.setdefault(p, []).append((W, H, np.array(c)))
def arg(photo, k=0, flags='!mono'):
    W, H, c = cams[photo][k]; q = project(c, np.array([[x, y, z] for x in (-1.06, 1.06) for y in (-1.06, 1.06) for z in (-1.06, 1.06)]) * ([1, 1, .72] if photo.endswith('3x3x2-1') else [1, .72, 1] if photo.endswith('3x3x2-2') else 1), W, H); m = .012 * W
    a, b = np.maximum(q.min(0) - m, 0) / [W, H]; x, y = np.minimum(q.max(0) + m, [W, H]) / [W, H]; F = np.exp(c[6]); u, v = x - a, (y - b) * H / W
    d = c.copy(); d[3] += (.5 - a - u / 2) / F; d[4] -= (H / W / 2 - b * H / W - v / 2) / F; d[6] = np.log(F / u)
    return f'../crazy/photos/{photo}.jpg@{a:.4f},{b:.4f},{x:.4f},{y:.4f}{flags}!cam=' + ','.join(f'{x:.4f}' for x in d)
P = 'dayan-mf8-crazy-3x3-plus-'; T = 'mf8-crazy-2x2-plus-type-'
for p in 'mercury venus earth mars jupiter saturn uranus neptune'.split():
    for n in (1, 2): cams.setdefault(f'{P}{p}-{n}', cams[f'{P}earth-{n}'])
    J[P + p] = [arg(f'{P}{p}-2', 0, '!stickers!unmarked'), arg(f'{P}{p}-1')]
for c in ('000', '001', '011'): J[T + c] = [arg(T + '000-1', 0, '!mono!unmarked'), arg(T + '001-1', 0, '!mono!after=L'), arg(T + '011-1', 0, '!mono!after=B')]
J['shengshou-crazy-2x2'] = [arg('shengshou-crazy-2x2-1', 0, '!mono!unmarked'), arg('shengshou-crazy-2x2-2', 0, "!mono!after=R u'")]
J['shengshou-full-function-crazy-2x2'] = [arg('shengshou-full-function-crazy-2x2-1')]
J['super-crazy-2x2'] = [arg('super-crazy-2x2-1', 0, '')]
J['dayan-mf8-crazy-3x3-2-faces'] = [arg('dayan-mf8-crazy-3x3-2-faces-1'), arg('dayan-mf8-crazy-3x3-2-faces-2'), arg('dayan-mf8-crazy-3x3-2-faces-2', 1)]
J['dayan-mf8-crazy-3x3-4-faces'] = [arg('dayan-mf8-crazy-3x3-4-faces-1'), arg('dayan-mf8-crazy-3x3-4-faces-2'), arg('dayan-mf8-crazy-3x3-4-faces-2', 1)]
J['shengshou-crazy-3x3'] = [arg('shengshou-crazy-3x3-1', 0, '!mono!after=M2 E2 S2')]
J['calvins-full-function-crazy-3x3-center-locking'] = [arg('calvins-full-function-crazy-3x3-center-locking-1', 0, '!after=M2 E2 S2')]
J['diansheng-crazy-3x3x2'] = [arg('diansheng-crazy-3x3x2-1', 0, '!after=M2 S2'), arg('diansheng-crazy-3x3x2-2', 0, '!like=f0efec')]
for n in ('4x4', '4x4-v2', '4x4-v3', '5x5-v1', '5x5-v2', '5x5-v3', '5x5-v4'): J['shengshou-crazy-' + n] = [arg(f'shengshou-crazy-{n}-1')]
json.dump(J, open('tools/assorted/photos.json', 'w', newline='\n'), indent=1, ensure_ascii=False); print(len(J))
