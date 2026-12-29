"""Layover of the big bandaged cubes (src/bandaged/specs/big.ts) over their photos, with the fit of layover.py, one photo after
another in this one process. After layover.gen.ts: python tools/bandaged/layover_big.py [part of a name...]
The photos are in dev-assets/bandaged-big/photos (see docs/bandaged.md). Writes fit-out/bandaged-big/layover/.
Where the search over all the ways of holding a cube goes wrong, the camera starts from the cube's corners as marked on the photo,
which also give the length of its lens."""
import itertools, json, os, sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Rot

sys.path.insert(0, 'tools/bandaged')
import layover

layover.OUT = 'fit-out/bandaged-big/layover/'
os.makedirs(layover.OUT, exist_ok=True)

# mesh, photo, yaw, pitch of the camera to start from
SHOTS = [
    ('cubetwist-4x4-wall-cube', '00612-06', -45, 28), ('cubetwist-4x4-wall-cube', '00612-07', -45, 28),
    ('cubetwist-4x4-b234', '00538-01', -45, 30), ('cubetwist-4x4-b234', '00538-02', -45, 30),
    ('cubetwist-4x4-b334', '00530-01', -30, 30), ('cubetwist-4x4-b334', '00530-02', -30, 30),
    ('cubetwist-4x4-b443a', '00550-01', -30, 30), ('cubetwist-4x4-b443a', '00550-02', -30, 30),
    ('cubetwist-4x4-b244', '00600-01', -45, 30), ('cubetwist-4x4-b244', '00600-02', -45, 30),
    ('cubetwist-bandaged-revenge-3', '00599-01', -35, 20), ('cubetwist-bandaged-revenge-3', '00599-02', -45, 20),
    ('calvins-dia-cube-4x4', '04682-04', -45, 40), ('calvins-dia-cube-4x4', '04682-05', -45, 40),
    ('calvins-burr-cube-5', 'burr5-1', -40, 30), ('calvins-burr-cube-5', 'burr5-2', -40, 30),
    ('calvins-master-6x6-ai-bandage', 'ai6-calvin-white', -45, 30), ('calvins-master-6x6-ai-bandage', 'ai6-calvin-white2', -40, 30),
]

# The corners of the cube on a photo, in its pixels: C is the near corner where the three faces meet, T the far one of the top
# face, L and R the other two of the top face, BL, B and BR the lower ones. The letters are the faces on top, left and right.
CORNERS = {
    '00612-06': ('UFR', dict(T=(154, -1), L=(5, 57), C=(207, 126), R=(346, 52), BL=(12, 267), B=(196, 352), BR=(326, 252))),
    '00612-07': ('DLB', dict(T=(192, -1), L=(3, 36), C=(147, 114), R=(349, 62), BL=(3, 245), B=(137, 352), BR=(326, 281))),
    '04682-04': ('UFR', dict(T=(174, -3), L=(8, 99), C=(192, 226), R=(341, 92), BL=(51, 240), B=(194, 350), BR=(309, 231))),
    '04682-05': ('DLB', dict(T=(171, -2), L=(8, 105), C=(196, 235), R=(341, 96), BL=(49, 240), B=(193, 350), BR=(303, 230))),
    'burr5-1': ('UFR', dict(T=(299, 4), L=(29, 120), C=(356, 231), R=(608, 95), BL=(48, 469), B=(353, 640), BR=(592, 425))),
    'burr5-2': ('DLB', dict(T=(355, 0), L=(22, 93), C=(241, 257), R=(618, 124), BL=(28, 401), B=(238, 640), BR=(587, 484))),
    'ai6-calvin-white': ('RUF', dict(T=(395, 138), L=(121, 230), C=(375, 345), R=(663, 225), BL=(163, 543), B=(393, 703), BR=(633, 543))),
    'ai6-calvin-white2': ('LUB', dict(T=(437, 158), L=(188, 237), C=(403, 333), R=(689, 232), B=(415, 678), BR=(668, 538))),
}
NORMAL = dict(U=(0, 1, 0), D=(0, -1, 0), R=(1, 0, 0), L=(-1, 0, 0), F=(0, 0, 1), B=(0, 0, -1))
# The second 6x6x6 photo is the white-bodied cube in a hand: white plastic (the model's body, -1, takes the white face's colour),
# the colours of two faces the other way round, the cube's outline traced and the thumb left out.
MORE = {
    'ai6-calvin-white2': dict(
        swap={-1: 0, 0: 5, 5: 0},
        outline=[[x * 1.75, y * 1.75] for x, y in ((437, 158), (689, 232), (668, 538), (415, 678), (221, 527), (188, 237))],
        hide=[[(x / 800, y / 800) for x, y in ((170, 462), (216, 448), (238, 500), (250, 550), (190, 565))]],
    ),
}
layover.P[:] = [(name, f'../bandaged-big/photos/{photo}.jpg', None, yaw, pitch, MORE.get(photo, {})) for name, photo, yaw, pitch in SHOTS]


THICK = ('calvins-dia-cube-4x4', 'calvins-burr-cube-5')


def pose(n, photo):
    """The camera that lays the marked corners of the cube on the marked pixels, in the pixels of layover's working image."""
    name, path, box, yaw, pitch, more = layover.P[n]
    view, marks = CORNERS[photo]
    # Crop to the marked corners: the automatic crop looks for colour and dark, and cuts a white face off.
    h, w = layover.cv2.imread(f'dev-assets/bandaged-big/photos/{photo}.jpg').shape[:2]
    xs, ys = zip(*marks.values())
    box = (max(0, min(xs)) / w, max(0, min(ys)) / h, min(w, max(xs)) / w, min(h, max(ys)) / h)
    layover.P[n] = (name, path, box, yaw, pitch, more)
    layover.prepare(path, box, more)
    a, b, k, *_ = layover.META[path]
    t, l, r = (np.array(NORMAL[c]) for c in view)
    assert np.dot(np.cross(t, l), r) == 1, 'not a right-handed corner: ' + view
    at = dict(C=t + l + r, T=t - l - r, L=t + l - r, R=t + r - l, BL=l - t - r, B=l + r - t, BR=r - t - l)
    A = np.array([at[q] for q in marks], float) * layover.Mesh(name).h
    B = (np.array(list(marks.values()), float) - (a, b)) * k
    F0 = 3.4 * layover.S

    def off(c):
        q = A @ Rot.from_rotvec(c[:3]).as_matrix().T
        z = np.exp(c[5]) - q[:, 2]
        return np.r_[c[3] + np.exp(c[6]) * q[:, 0] / z - B[:, 0], c[4] - np.exp(c[6]) * q[:, 1] / z - B[:, 1], 3 * (c[6] - np.log(F0))]

    far = np.log(F0 * np.ptp(A[:, 0]) * 1.6 / max(np.ptp(B, axis=0)))
    starts = [np.r_[(layover.base(yaw, 30) * turn).as_rotvec(), B.mean(0), far, np.log(F0)] for turn, yaw in itertools.product(layover.TURNS, (-45, 45))]
    best = min((least_squares(off, s) for s in starts), key=lambda q: q.cost)
    # Close-up photos converge more than layover's usual lens allows: hold the fit to the lens that the corners give.
    more['near'] = float(np.exp(best.x[6]) / F0)
    # Thick tiles show shaded sides: sort the photo's pixels by the colours found on it, as for the joined puzzles.
    if name in THICK:
        more['at'] = True
    print(f'{photo}: marked corners off by at most {np.abs(best.fun[:-1]).max() / k:.1f} photo px, lens {more["near"]:.2f} of the usual', flush=True)
    return [float(v) for v in best.x]


if __name__ == '__main__':
    layover.cv2.setNumThreads(1)
    path = layover.OUT + 'scores.json'
    done = {r['key']: r for r in json.load(open(path))} if os.path.exists(path) else {}
    for n, shot in enumerate(layover.P):
        if sys.argv[1:] and not any(a in f'{shot[0]} {shot[1]}' for a in sys.argv[1:]):
            continue
        photo = SHOTS[n][1]
        if photo in CORNERS:
            layover.OLD[f'{shot[1]}|{shot[0]}|0'] = dict(cam=pose(n, photo), v=0)
        r = layover.one(n)
        done[r['key']] = r
        json.dump(list(done.values()), open(path, 'w'))
        print(f"{n:2d} {r['name'][:32]:32s} {r['photo'][-24:]:24s} dice {r['right']:.3f} wrong {r['wrong']:.3f} outline {r['outline']:.3f}"
              + (f" cuts {r['cuts']:.0f} wrong {r['cuts_wrong']:.0f}" if 'cuts_wrong' in r else ''), flush=True)
