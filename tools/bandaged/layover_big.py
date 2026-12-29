"""Layover of the big bandaged cubes (src/bandaged/specs/big.ts) over their photos, with the fit of layover.py, one photo after
another in this one process. After layover.gen.ts: python tools/bandaged/layover_big.py [part of a name...]
The photos are in dev-assets/bandaged-big/photos (see docs/bandaged.md). Writes fit-out/bandaged-big/layover/.
Where the search over all the ways of holding a cube goes wrong, the camera starts from the cube's corners as marked on the photo,
which also give the length of its lens."""
import itertools, json, os, sys

import numpy as np
from scipy.optimize import least_squares, minimize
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
    'burr5-2': ('DLB', dict(T=(355, 0), L=(22, 93), C=(243, 222), R=(618, 124), BL=(28, 401), B=(238, 640), BR=(587, 484))),
    'ai6-calvin-white': ('RUF', dict(T=(395, 138), L=(121, 230), C=(375, 345), R=(663, 225), BL=(163, 543), B=(393, 703), BR=(633, 543))),
    'ai6-calvin-white2': ('LUB', dict(T=(437, 158), L=(188, 237), C=(403, 333), R=(689, 232), B=(415, 678), BR=(668, 538))),
}
# Where the corners alone leave the camera off (the second Burr-Cube-5 photo, cut off at two edges): the middles of the plates, as
# marked on the photo, under the number of the face whose colour they have. The camera is then fitted to these.
CENTRES = {
    'burr5-2': {
        3: [(255, 184), (405, 148), (549, 110), (85, 70)],
        4: [(39, 161), (71, 152), (110, 220), (156, 215), (201, 295)],
        5: [(444, 218), (368, 402), (445, 374), (514, 352), (584, 215), (579, 325), (571, 428), (286, 304), (286, 430), (282, 542),
            (433, 524)],
    },
}
NORMAL = dict(U=(0, 1, 0), D=(0, -1, 0), R=(1, 0, 0), L=(-1, 0, 0), F=(0, 0, 1), B=(0, 0, -1))
# The second 6x6x6 photo is the white-bodied cube in a hand: white plastic (the model's body, -1, takes the white face's colour),
# the colours of two faces the other way round, the cube's outline traced and the thumb left out.
MORE = {
    # The automatic cut-out loses the lower right white plate against the white background: the outline is traced instead.
    'burr5-2': dict(
        outline=[[x * 1400 / 640, y * 1400 / 640] for x, y in (
            (355, 0), (383, 0), (620, 122), (617, 150), (603, 360), (593, 487), (543, 504), (420, 562), (245, 640), (236, 640),
            (60, 440), (28, 402), (22, 93), (40, 70), (62, 60), (300, 5))],
    ),
    'ai6-calvin-white2': dict(
        swap={-1: 0, 0: 5, 5: 0},
        outline=[[x * 1.75, y * 1.75] for x, y in ((437, 158), (689, 232), (668, 538), (415, 678), (221, 527), (188, 237))],
        hide=[[(x / 800, y / 800) for x, y in ((170, 462), (216, 448), (238, 500), (250, 550), (190, 565))]],
    ),
}
layover.P[:] = [(name, f'../bandaged-big/photos/{photo}.jpg', None, yaw, pitch, MORE.get(photo, {})) for name, photo, yaw, pitch in SHOTS]


THICK = ('calvins-dia-cube-4x4', 'calvins-burr-cube-5')


def view(m, c, size, k=1, flat=False):
    """layover.view, and with c[7:9]: how far the middle of the puzzle stands off the camera's axis. A photo cropped off centre
    needs it (the vanishing points of the Burr-Cube-5's photos put the axis at their top edge). These puzzles have no loose layers,
    which would use the same places of c."""
    q = m.p @ Rot.from_rotvec(c[:3]).as_matrix().T
    if len(c) > 7:
        q = q + (c[7], c[8], 0)
    z = np.exp(c[5]) - q[:, 2]
    x = np.stack([c[3] + np.exp(c[6]) * q[:, 0] / z, c[4] - np.exp(c[6]) * q[:, 1] / z], 1) * k
    return layover.raster(x.reshape(-1, 3, 2), (1 / z).reshape(-1, 3), np.arange(len(m.c)), size[0] * k, size[1] * k)


layover.view = view


class Mesh(layover.Mesh):
    """With two places of c taken for the shift: layover.py makes c as long as 7 and the loose layers ask."""

    def __init__(s, *a, **k):
        super().__init__(*a, **k)
        s.loose = [None, None]


layover.Mesh = Mesh


def plates(name):
    """Of each plate of a mesh: the face whose colour it has, the middle of its top and the way the top looks."""
    J = json.load(open(f'fit-out/bandaged/mesh/{name}.json'))
    tri = (np.array(J['p']).reshape(-1, 3) - J['middle']).reshape(-1, 3, 3)
    cross = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    area = np.linalg.norm(cross, axis=1)
    unit = cross / np.maximum(area, 1e-12)[:, None]
    groups = {}
    for i, key in enumerate(zip(J['piece'], J['c'])):
        if key[1] >= 0 and np.abs(unit[i]).max() > .99 and area[i] > 1e-9:
            groups.setdefault(key, []).append(i)
    out = []
    for (_, colour), ids in groups.items():
        ids = np.array(ids)
        way = np.round(unit[ids[np.argmax(area[ids])]])
        height = tri[ids].mean(1) @ way
        top = ids[(height > height.max() - 1e-3) & (unit[ids] @ way > .99)]
        out.append((colour, (tri[top].mean(1) * area[top][:, None]).sum(0) / area[top].sum(), way))
    return out


def on_centres(name, marks, c, a, b, k, F0):
    """The camera c fitted again to the marked middles of plates: each mark takes the nearest plate of its colour that shows."""
    all_ = plates(name)
    found = {colour: (np.array([q for q in all_ if q[0] == colour], dtype=object)) for colour in marks}
    for _ in range(6):
        turn = Rot.from_rotvec(c[:3]).as_matrix().T
        A, B = [], []
        for colour, at in marks.items():
            mids = np.array([q[1] for q in found[colour] if (q[2] @ turn)[2] > 0])
            q = mids @ turn + (c[7], c[8], 0)
            x = c[3:5] + np.exp(c[6]) * (q[:, :2] * (1, -1)) / (np.exp(c[5]) - q[:, 2])[:, None]
            for m in at:
                mark = (np.array(m) - (a, b)) * k
                A.append(mids[np.argmin(((x - mark) ** 2).sum(1))])
                B.append(mark)
        A, B = np.array(A), np.array(B)

        def off(c):
            q = A @ Rot.from_rotvec(c[:3]).as_matrix().T + (c[7], c[8], 0)
            z = np.exp(c[5]) - q[:, 2]
            return np.r_[c[3] + np.exp(c[6]) * q[:, 0] / z - B[:, 0], c[4] - np.exp(c[6]) * q[:, 1] / z - B[:, 1],
                         3 * (c[6] - np.log(F0)), c[7:9]]

        fit = least_squares(off, c, loss='soft_l1', f_scale=2)
        c = fit.x
    return c, np.hypot(fit.fun[:len(A)], fit.fun[len(A):2 * len(A)]) / k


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
    mesh = layover.Mesh(name)
    A = np.array([at[q] for q in marks], float) * mesh.h
    B = (np.array(list(marks.values()), float) - (a, b)) * k
    F0 = 3.4 * layover.S

    def off(c):
        q = A @ Rot.from_rotvec(c[:3]).as_matrix().T + (c[7], c[8], 0)
        z = np.exp(c[5]) - q[:, 2]
        return np.r_[c[3] + np.exp(c[6]) * q[:, 0] / z - B[:, 0], c[4] - np.exp(c[6]) * q[:, 1] / z - B[:, 1], 3 * (c[6] - np.log(F0)), c[7:9]]

    far = np.log(F0 * np.ptp(A[:, 0]) * 1.6 / max(np.ptp(B, axis=0)))
    starts = [np.r_[(layover.base(yaw, 30) * turn).as_rotvec(), B.mean(0), far, np.log(F0), 0, 0] for turn, yaw in itertools.product(layover.TURNS, (-45, 45))]
    best = min((least_squares(off, s) for s in starts), key=lambda q: q.cost)
    # Thick tiles stand in from the edges, so the cube's mathematical corner is nowhere on the puzzle. Each mark of the outline is
    # moved to the point of the mesh that sticks out that way, and the middle one (C) to the corner of the cube without tiles.
    half = np.abs(mesh.p.reshape(-1, 3, 3)[mesh.c == -1]).max()
    for _ in range(4):
        c = best.x
        lens = lambda q: c[3:5] + np.exp(c[6]) * ((q[:, :2] + c[7:9]) * (1, -1)) / (np.exp(c[5]) - q[:, 2])[:, None]
        turn = Rot.from_rotvec(c[:3]).as_matrix().T
        for i, q in enumerate(marks):
            if q == 'C':
                A[i] = at[q] * half
                continue
            near = mesh.p[np.linalg.norm(mesh.p - at[q] * half, axis=1) < 0.9]
            middle = lens(np.zeros((1, 3)))[0]
            out = B[i] - middle
            A[i] = near[np.argmax((lens(near @ turn) - middle) @ (out / np.linalg.norm(out)))]
        best = least_squares(off, c)
    if photo in CENTRES:
        c, off_by = on_centres(name, CENTRES[photo], best.x, a, b, k, F0)
        best.x = c
        print(f'{photo}: {len(off_by)} plate middles off by {np.median(off_by):.1f} photo px (median), {off_by.max():.1f} at most', flush=True)
    # Close-up photos converge more than layover's usual lens allows: hold the fit to the lens that the corners give.
    more['near'] = float(np.exp(best.x[6]) / F0)
    # Thick tiles show shaded sides: sort the photo's pixels by the colours found on it, as for the joined puzzles.
    if name in THICK:
        more['at'] = True
    print(f'{photo}: marked corners off by at most {np.abs(best.fun[:2 * len(A)]).max() / k:.1f} photo px, lens {more["near"]:.2f} of the usual', flush=True)
    return [float(v) for v in best.x]


def polish(n, r):
    """For the photos of CENTRES, whose colour fit drifts off the marked plates: the camera searched on the score itself, from the
    best one found, for the right model and in the same way for the wrong one. Writes the sheet again."""
    name, path, box, yaw, pitch, more = layover.P[n]
    im, fg, ok, bx = layover.prepare(path, box, more)
    step = np.array([.012, .012, .012, 1.5, 1.5, .012, .03, .03, .03])
    start = np.array(r['cam'])
    for key, wrong in (('right', False), ('wrong', True)):
        m = layover.Mesh(name, wrong)

        def off(x):
            return -layover.score(m, start + step * x, im, fg, ok, path)[0]

        x = np.zeros(len(step))
        for size in (2.0, .7):
            simplex = np.vstack([x, x + size * np.eye(len(step))])
            found = minimize(off, x, method='Nelder-Mead', options=dict(initial_simplex=simplex, maxfev=600, xatol=.05, fatol=1e-4))
            x = found.x
            print(f'{n:2d} {key}: searched camera, dice {-found.fun:.4f}', flush=True)
        if -found.fun > r[key]:
            r[key] = round(float(-found.fun), 4)
        if not wrong:
            c = start + step * x
            r['cam'] = [round(float(v), 4) for v in c]
            layover.cv2.imwrite(layover.OUT + f'{n:02d}.png', layover.score(m, c, im, fg, ok, path)[2])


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
        if photo in CENTRES:
            polish(n, r)
        done[r['key']] = r
        json.dump(list(done.values()), open(path, 'w'))
        print(f"{n:2d} {r['name'][:32]:32s} {r['photo'][-24:]:24s} dice {r['right']:.3f} wrong {r['wrong']:.3f} outline {r['outline']:.3f}"
              + (f" cuts {r['cuts']:.0f} wrong {r['cuts_wrong']:.0f}" if 'cuts_wrong' in r else ''), flush=True)
