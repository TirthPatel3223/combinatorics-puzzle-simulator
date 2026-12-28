"""Cameras for tools/rounds/lay.py from points marked on the photos of the ring puzzles and the Screw-Enigma:
python tools/rings/marks.py   (after layover.gen.ts). Adds them to tools/rounds/photos.json. Photos: dev-assets/hkcircles7."""
import json, math, os, sys

import numpy as np

sys.path[:0] = ['tools/assorted', 'tools/petals', 'tools/rings']
sys.argv += [''][len(sys.argv) - 1:]  # the tool below wants a folder
from scipy.optimize import least_squares  # noqa: E402
from scipy.spatial.transform import Rotation as Rot  # noqa: E402

from cams import colours, moved  # noqa: E402  (tools/petals)
from pose import load, project  # noqa: E402
from puzzles import CURVY, FAR, GAP, S, SMALL  # noqa: E402

A = os.environ.get('ASSETS', 'dev-assets') + '/hkcircles7'
q = math.sqrt(1 - GAP**2 / 4)
# Where the large circle's rim meets the small one's.
b = SMALL - 1 / (2 * SMALL)
bq = math.sqrt(1 - (SMALL - b) ** 2)
# id, photo, height of the marked points, [x, y on the puzzle, pixel], more
MARKS = [
    ('pocket-quatrium', 'pocket-quatrium.jpg', .227, [(0, q, 147, 27), (0, -q, 149, 160), (-GAP / 2 - 1, 0, 15, 97), (GAP / 2 + 1, 0, 284, 102), (-GAP / 2, 1, 86, 15), (GAP / 2, -1, 216, 181)], {'backdrop': True}),
    ('pocket-tritium', 'pocket-tritium-hollow.jpg', .219, [(-S - 1, -S / 2, 18, 143), (S + 1, -S / 2, 283, 145), (0, S / 2 + 1, 150, 19), (-S, -S / 2 - 1, 87, 212), (S, -S / 2 - 1, 214, 213)], {'two': ['black', 70, 60], 'backdrop': True}),
    ('bauhinium', 'bauhinium.jpg', .175, [(-SMALL / 2 - 1, 0, 12, 100), (1.5 * SMALL, 0, 285, 100), (-SMALL / 2, 1, 92, 11), (-SMALL / 2, 0, 114, 101), (SMALL / 2, -SMALL, 208, 178)], {'backdrop': True}),
    ('bauhinium-plus', 'bauhinium-plus.jpg', .175, [(-2 * SMALL, 0, 13, 89), (2 * SMALL, 0, 285, 92), (0, 1, 153, 9), (0, -1, 150, 168), (0, 0, 149, 89)], {'backdrop': True}),
    ('9p-ring', '9p-ring.jpg', .211, [(-GAP, GAP + 1, 72, 14), (GAP, GAP + 1, 223, 14), (-GAP - 1, 0, 23, 120), (GAP + 1, 0, 275, 127), (-GAP, -GAP - 1, 63, 255), (GAP, -GAP - 1, 235, 256), (GAP + 1, -GAP, 285, 200), (-GAP - 1, -GAP, 18, 192)], {}),
    ('curvystar', 'curvystar.jpg', .104, [(-FAR / 2 - 1, 0, 20, 113), (FAR / 2 + CURVY, 0, 272, 113), (-FAR / 2, 1, 114, 19), (-FAR / 2, -1, 114, 208), (FAR / 2 - CURVY, 0, 99, 113), (FAR / 2, CURVY, 187, 26), (FAR / 2, -CURVY, 187, 201)], {'clear': True}),
]
R = math.sqrt(2) / 2
T = 1 / 3
def rim(circle, degrees):
    """The gap between two stickers of the frame, at their outer edge."""
    return circle * R + 1.25 * math.cos(math.radians(degrees)), 1.25 * math.sin(math.radians(degrees))


NOTCH = (0, -math.sqrt(1.25**2 - .5))
L_, R_ = -1, 1
SCREW = [
    ('screw-enigma-1.jpg', None, [(rim(L_, 150), 102, 169), (rim(L_, 210), 38, 256), (rim(L_, 270), 256, 324), (rim(R_, -90), 578, 322), (rim(R_, -30), 776, 258), (rim(R_, 30), 702, 172), (NOTCH, 418, 301), (rim(L_, 90), 285, 139), (rim(R_, 90), 506, 139)]),
    ('screw-enigma-2.jpg', 'two', [(rim(L_, 150), 105, 130), (rim(L_, 210), 45, 240), (rim(L_, 270), 300, 358), (rim(R_, -90), 630, 374), (rim(R_, -30), 780, 318), (NOTCH, 462, 338), (rim(L_, 90), 298, 118)]),
    ('screw-enigma-3.jpg', 'three', [(rim(L_, 210), 36, 300), (rim(L_, 270), 258, 384), (rim(R_, -90), 585, 372), (rim(R_, -30), 768, 284), (NOTCH, 420, 348)]),
]


def front(cam):
    """Too little, if anything, of the puzzle's upper side turned up the picture: its near edge is always the lower one."""
    return max(0, .12 - Rot.from_rotvec(cam[:3]).apply([0, 1, 0])[1])


def camera(P, Y, w, h, above=False):
    """Camera for points of the model (P) and of the picture (Y), seen from the front."""
    best = None
    for tilt in (.2, .5, .8):
        q = np.r_[Rot.from_euler('x', np.pi / 2 - tilt).as_rotvec(), 0, 0, np.log(11.), 0]
        q[6] += np.log(np.ptp(Y, 0).max() / np.ptp(project(q, P, w, h), 0).max())
        r = least_squares(lambda v: np.r_[(project(v, P, w, h) - Y).ravel(), 3 * (v[5] - np.log(11.)), 0 if above else 100 * front(v)], q, max_nfev=80)
        best = r if best is None or r.cost < best.cost else best
    return best.x, np.sqrt(np.mean((project(best.x, P, w, h) - Y) ** 2) * 2)


def entry(name, photo, P, Y, more, pose=None):
    M = json.load(open(f'fit-out/assorted/mesh/{name}.json'))
    im = load(f'{A}/{photo}')
    h, w = im.shape[:2]
    mesh = moved(M['right'], M['poses'].get(pose)) if pose else M['right']
    cam, rms = camera(np.array(P), np.array(Y, float), w, h, more.get('clear', False))
    got = colours(M, mesh, cam, im)
    look, as_ = ['#202020'], {}
    for c, v in got.items():
        if name in MARKED and M['colors'].index(c) >= len(M['colors']) // 2:
            continue
        as_[c] = v
        look.append(v)
    out = dict(photo=photo, pose=pose, cam=[round(float(x), 4) for x in cam], turns=[[0, 0, 0]], skip=['#ffffff'])
    if more.get('backdrop'):
        out['backdrop'] = '#ffffff'
    if more.get('clear'):
        out['skip'].append('#202020')
    if more.get('two'):
        out['two'] = more['two']
        # The dark walls inside the hollow pieces look like the ring.
        out['skip'].append('#202020')
    # The shade in the grooves counts as the piece's own colour.
    n = len(M['colors']) // 2
    if name in MARKED:
        as_ |= {M['colors'][i + n]: as_[M['colors'][i]] for i in range(n) if M['colors'][i] in as_}
    print(f'{name:20s} {photo:28s} rms {rms:.2f} px', got, flush=True)
    if more.get('glare'):
        # Hardly any red shows on the third photo, and light on the black walls is a colour of its own.
        red = M['colors'][6]
        look = [more['red'] if c == as_[red] else c for c in look] + [more['glare']]
        as_[red] = more['red']
        out['skip'].append(more['glare'])
    return out | {'look': look + ['#ffffff'], 'as': as_}


MARKED = {m[0] for m in MARKS}
if __name__ == '__main__':
    J = json.load(open('tools/rounds/photos.json'))
    for name, photo, top, marks, more in MARKS:
        J[name] = [entry(name, photo, [(x, top, -y) for x, y, _, _ in marks], [m[2:] for m in marks], more)]
    J['oskar-screw-enigma'] = [entry('oskar-screw-enigma', p, [(x, T, -y) for (x, y), _, _ in m], [k[1:] for k in m], {'glare': '#9a8c78', 'red': '#d8584c'}, pose) for p, pose, m in SCREW if m]
    json.dump(J, open('tools/rounds/photos.json', 'w'), indent=1)
