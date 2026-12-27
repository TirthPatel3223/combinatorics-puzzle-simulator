"""First cameras of the 3x3 shape mods for layover.py, from three_marks.py.  python tools/gridmods/three_seed.py"""
import json, os, sys
import numpy as np
from scipy.spatial.transform import Rotation as Rn
HERE = os.path.dirname(os.path.abspath(__file__)); T = json.load(open('fit-out/gridmods/three.json'))
# The mark's name: puzzle, number, photo, how the marked body is turned in the model's frame.
TOWARDS = Rn.from_matrix(np.array([[0, 0, -1], [1, 0, 0], [0, -1, 0]]).T).inv()   # yellow bottom to the viewer, red up, blue right
VIEWS = {'mirror1': ('z-3x3-mirror-blocks', 1, 'mirror-1.jpg'), 'mirror4': ('z-3x3-mirror-blocks', 2, 'mirror-1.jpg'), 'mirror6': ('z-3x3-mirror-blocks', 3, 'mirror-1.jpg'),
         'axis1': ('z-axis-cube', 1, 'axis-1.jpg'), 'axis3': ('z-axis-cube', 2, 'axis-1.jpg'), 'axis5': ('z-axis-cube', 3, 'axis-1.jpg'),
         'fisher1': ('yj-fisher-cube', 1, 'fisher-1.jpg'), 'fisher2': ('yj-fisher-cube', 2, 'fisher-2.jpg'), 'fisher3': ('yj-fisher-cube', 3, 'fisher-3.jpg', TOWARDS),
         'wind1': ('yj-windmill-cube', 1, 'wind-1.jpg'), 'wind2': ('yj-windmill-cube', 2, 'wind-2.jpg'), 'wind3': ('yj-windmill-cube', 3, 'wind-3.jpg', Rn.from_rotvec([0, 0, np.pi])),
         'morphix1': ('yj-mastermorphix', 1, 'morphix-1.jpg'), 'morphix2': ('yj-mastermorphix', 2, 'morphix-2.jpg'),
         'barrel1': ('z-barrel-cube', 1, 'barrel-1.jpg'), 'barrel4': ('z-barrel-cube', 2, 'barrel-4.webp'), 'barrel5': ('z-barrel-cube', 3, 'barrel-5.webp'),
         'cyl1': ('z-3x3-cylinder', 1, 'cyl-1.jpg')} | {f'cstar{i}': ('yj-star-cube', n + 1, f'cstar-{i}.jpg') for n, i in enumerate((2, 3, 4, 5))} | {'star2': ('yj-star-cube', 5, 'star-2.jpg')}
RIM = [(937, 180), (960, 135), (1010, 95), (1080, 62), (1170, 45), (1280, 40), (1390, 52), (1490, 78), (1570, 118), (1615, 160), (1625, 195), (1612, 560), (1598, 640), (1590, 745), (1560, 790), (1500, 825), (1400, 855), (1280, 867), (1180, 858), (1080, 835), (1000, 795), (950, 740), (930, 690), (930, 500)]   # white on white: traced on the enlarged cut-out
MORE = {k: {'bright': 'hull' if k[0] == 'b' else True} for k in ('barrel1', 'barrel4', 'cstar2', 'cstar3', 'cstar4', 'cstar5', 'star2')} | {'barrel5': {'mesh': 'pattern', 'bright': 'hull'}, 'cyl1': {'outline': [[round((x - 900) / 2.5, 1), round(y / 2.5, 1)] for x, y in RIM]}}
if __name__ == '__main__':
    P = json.load(open(HERE + '/photos.json')); U = json.load(open(HERE + '/layover.json')); want = sys.argv[1:]; cams = {k: v for f in T.values() for k, v in f['cams'].items()}
    for k, (id, n, f, *g) in VIEWS.items():
        if want and not any(w in (k, id) for w in want): continue
        c = list(cams[k]['cam'])
        if g: c[:3] = [round(float(x), 5) for x in (Rn.from_rotvec(c[:3]) * g[0]).as_rotvec()]
        P[f'{id}-{n}'] = [f'three9/photos/{f}', cams[k]['box']]; U[f'{id}-{n}'] = {'puzzle': id, 'cam': c, **MORE.get(k, {})}
    json.dump(P, open(HERE + '/photos.json', 'w'), indent=0); open(HERE + '/layover.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in U.items()) + '\n}\n')
