"""First cameras of the four "super" 3x3 mods for layover.py, from super_marks.py.  python tools/gridmods/super_seed.py"""
import json, os
import numpy as np
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); T = json.load(open('fit-out/gridmods/super.json')); cams = {k: v for f in T.values() for k, v in f['cams'].items()}
# Marked with the fancy side to the front: up in the picture is the model's back.
FRONT = Rn.from_rotvec([np.pi / 2, 0, 0])
VIEWS = {'super1': ('super-fisher-3x3-cube', 1, 'tc-super-silver', None, {'light': True}), 'super2': ('super-fisher-3x3-cube', 2, 'tc-super-gold', None, {'light': True}), 'super3': ('super-fisher-3x3-cube', 3, 'tc-super-blue', None, {'light': True}),
         'lite1': ('calvins-lite-super-fisher-cube-v1', 1, 'tc-lite1', None, {}), 'lite2': ('calvins-lite-super-fisher-cube-v2', 1, 'tc-lite2', FRONT, {}), 'star1': ('calvins-lite-super-star-cube', 1, 'tc-star', FRONT, {})}
P = json.load(open(HERE + '/photos.json')); U = json.load(open(HERE + '/layover.json'))
for k, (id, n, f, g, more) in VIEWS.items():
    c = list(cams[k]['cam'])
    if g: c[:3] = [round(float(x), 5) for x in (Rn.from_rotvec(c[:3]) * g).as_rotvec()]
    P[f'{id}-{n}'] = [f'superfisher4/photos/{f}.jpg', cams[k]['box']]; U[f'{id}-{n}'] = {'puzzle': id, 'cam': c, **more}
json.dump(P, open(HERE + '/photos.json', 'w'), indent=0); open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
