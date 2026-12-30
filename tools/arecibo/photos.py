"""Adds the six puzzles to tools/rounds/photos.json: a camera out of every plane fit, and the colours as the photo shows them.

    python tools/arecibo/photos.py <dev-assets/hkcircles> <fit-out/arecibo>

Reads cams.json (camfit.py), algolcams.json (algolfit.py) and colours.json (colours.py)."""
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'assorted'))
from pose import project  # noqa: E402

A, OUT = Path(sys.argv[1]), Path(sys.argv[2])
read = lambda f: json.loads((OUT / f).read_text())
cams, algol, seen = read('cams.json'), read('algolcams.json'), read('colours.json')
data = (ROOT / 'src/rounds/puzzles/arecibo.data.ts').read_text(encoding='utf-8')
source = (ROOT / 'src/rounds/puzzles/arecibo.ts').read_text(encoding='utf-8')
thick = dict(re.findall(r"'?([a-z-]+)'?: ([\d.]+)", re.search(r'const THICK.*?= \{(.*?)\};', (ROOT / 'src/rounds/render/crossing.ts').read_text(encoding='utf-8')).group(1)))


# These show the back: the same colours, mirrored.
BACK = {'rainbow-2', 'algol-2'}


def crossing(name):
    body = re.search(rf"export const {name.upper().replace('-', '_')}: Crossing = \{{(.*?)\n\}};", data, re.S).group(1)
    circles = json.loads('[' + re.search(r'circles: \[(.*)\],\n', body).group(1) + ']')
    pieces = json.loads('[' + body.split('pieces: [')[1].rsplit('],', 1)[0].strip().rstrip(',') + ']')
    colors = re.findall(r"'(#\w{6})'", re.search(rf"crossing\('{name}', \{{(.*?)\n  \}}\)", source, re.S).group(1))
    return np.array(circles), pieces, colors


def camera(h_inv, circles, size, up, below):
    """The camera of lay.py that puts the plane where the fit has it."""
    mid = (circles.min(0) + circles.max(0)) / 2
    t = np.linspace(0, 2 * np.pi, 25)
    flat = np.concatenate([c + r * np.c_[np.cos(t), np.sin(t)] for c in circles for r in (0.5, 1)])
    q = np.c_[flat, np.ones(len(flat))] @ h_inv.T
    pix = q[:, :2] / q[:, 2:]
    p = flat - mid
    solid = np.c_[p[:, 0], np.full(len(p), -up), p[:, 1]] if below else np.c_[p[:, 0], np.full(len(p), up), -p[:, 1]]
    best = None
    for tilt in (0, 25, -25):
        for f in (0.6, 1.3, 2.2):
            r0 = Rotation.from_euler('x', (-90 if below else 90) + tilt, degrees=True).as_rotvec()
            s = least_squares(lambda v: np.r_[(project(v, solid, *size) - pix).ravel() * 400 / size[0], 0.3 * (v[6] - 1.0)], [*r0, 0, 0, f + 1.5, f], max_nfev=300)
            if best is None or s.cost < best.cost:
                best = s
    print('   camera off by', round(float(np.abs(project(best.x, solid, *size) - pix).mean() / size[0] * 1000), 2), 'thousandths of the width')
    return [round(float(x), 4) for x in best.x]


photos = json.loads((ROOT / 'tools/rounds/photos.json').read_text())
for key, cam in [*cams.items(), *algol.items()]:
    name, file = cam['puzzle'], cam['file']
    if name != 'algol' and key not in seen:
        continue
    circles, pieces, colors = crossing(name)
    height, width = cv2.imread(str(A / file)).shape[:2]
    h_inv = np.diag([1 / cam.get('scale', 1)] * 2 + [1]) @ np.linalg.inv(np.array(cam['h']))
    if name == 'algol':
        ink, back, mesh = {colors[0]: '#40dcc8', colors[1]: '#8a1cb0'}, '#dcdcdc', 'verypuzzle-algol'
    else:
        votes, back, mesh = {}, '#ffffff', name
        of = seen[key]['of']
        if key in BACK:
            y = (circles[:, 1].min() + circles[:, 1].max())
            of = [of[int(np.argmin([(q[1] - p[1]) ** 2 + (q[2] - (y - p[2])) ** 2 for q in pieces]))] for p in pieces]
        for p, v in zip(pieces, of):
            votes.setdefault(p[4], []).append(v)
        ink = {colors[c]: seen[key]['ink'][max(set(v), key=v.count)] for c, v in votes.items()}
        assert name != 'arecibo-plus' or len(colors) == 7
        if name == 'arecibo-plus':
            ink[colors[6]] = '#dcdcdc'
    print(key, ink)
    # The faces of the pieces, not of the frame or of Algol's cover: SHEET and SUNK of crossing.ts.
    level = 0.054 if name == 'algol' else float(thick[name]) / 2 - 0.018
    entry = {'photo': file, 'pose': None, 'cam': camera(h_inv, circles, (width, height), level, key in BACK),
             'look': ['#1c1c1e', *dict.fromkeys(ink.values()), back], 'skip': ['#1c1c1e', back], 'plate': 1, 'turns': [[0, 0, 0]], 'as': ink}
    if name == 'algol':
        entry['bare'] = 1
    photos[mesh] = [*[e for e in photos.get(mesh, []) if e['photo'] != file], entry]
(ROOT / 'tools/rounds/photos.json').write_text(json.dumps(photos, indent=1) + '\n', newline='\n')
