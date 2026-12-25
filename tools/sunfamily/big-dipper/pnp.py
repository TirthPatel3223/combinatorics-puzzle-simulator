"""Start pose for cubein-1 from eight hand-picked corners (pixels in the 800x800 photo)."""
import numpy as np
import cv2
from solid import build

_, _, DIMPLES, VERTS = build()


def vertex(*names):
    return next(p for p, f in VERTS if set(f) == set(names))


def dimple(top, az):
    return next(d for d in DIMPLES if (d['w'][2] > 0) == top
                and int(round(np.degrees(np.arctan2(d['w'][1], d['w'][0])))) % 360 == az)


def crease(d, a, b):
    i = next(i for i in range(4) if {d['faces'][i], d['faces'][(i + 1) % 4]} == {a, b})
    return d['K'][i]


def pose(f=2600.0):
    wd, yd = dimple(False, 30), dimple(True, 30)
    pairs = [(wd['C'], (462, 141)), (yd['C'], (632, 490)), (vertex('T1', 'T2', 'B1'), (195, 325)),
             (vertex('T1', 'T2', 'U1'), (295, 585)), (crease(wd, 'T1', 'B1'), (380, 118)),
             (crease(wd, 'T1', 'T0'), (548, 165)), (crease(yd, 'T1', 'T0'), (652, 420)),
             (crease(yd, 'T1', 'U1'), (605, 567))]
    obj = np.array([p for p, _ in pairs], float)
    img = np.array([q for _, q in pairs], float)
    K = np.array([[f, 0, 400], [0, f, 400], [0, 0, 1.0]])
    _, r, t = cv2.solvePnP(obj, img, K, None, flags=cv2.SOLVEPNP_ITERATIVE)
    err = np.linalg.norm(cv2.projectPoints(obj, r, t, K, None)[0].reshape(-1, 2) - img, axis=1)
    return np.r_[r.ravel(), t.ravel(), f], err


if __name__ == '__main__':
    print(pose())
