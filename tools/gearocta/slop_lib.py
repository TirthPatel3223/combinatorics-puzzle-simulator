"""Second pass of the shape fit. The real gears sit up to a degree or two off (play in the mechanism), so every
sticker of every photographed face gets its own small shift in the face plane; the outline constants are then fitted to
all of them at once. Shared by slop.py and sticker_fit.py."""
import json, numpy as np, cv2
from scipy.optimize import minimize
from shapely.affinity import translate, rotate
from pose import OUT
import shape
from joint import Photo, FIT, unpack
# only the clearest faces
USE = {'GearOctahedronPhoto': ['xyz', 'xzY'], 'jaap': ['zYx', 'xYZ'], 'jr272': ['xyz'], 'jr320': ['xyz']}
def load(poses): return [Photo(n, f, poses[n]['p'], poses[n]['c']) for n, f in USE.items()]
def plain(y): return shape.stickers(unpack(y))
def move(g, s): return translate(rotate(g, s[2], origin='centroid'), s[0], s[1])
def slips(q, St):
    out = []
    for f, (T, reg, m) in zip(q.faces, q.T):
        row = []
        for g in St:
            def L(s):
                r = cv2.GaussianBlur(q.render([move(g, s)], f), (0, 0), 1.5).astype(float) / 255
                w = cv2.dilate((q.render([g.buffer(14)], f) > 0).astype(np.uint8), None) > 0
                return ((r - T)[w & reg] ** 2).mean() + 1e-4 * (s[0] ** 2 + s[1] ** 2) / 25 + 1e-4 * s[2] ** 2 / 9
            row.append(minimize(L, [0, 0, 0], method='Nelder-Mead', options=dict(maxfev=60, initial_simplex=[[0, 0, 0], [6, 0, 0], [0, 6, 0], [0, 0, 3]])).x)
        out.append(row)
    return out
def total(y, S, ph, make=plain):
    try: St = make(y)
    except Exception: return 9
    L = 0
    for q, sl in zip(ph, S):
        for f, (T, reg, m), row in zip(q.faces, q.T, sl):
            r = cv2.GaussianBlur(q.render([move(g, s) for g, s in zip(St, row)], f), (0, 0), 1.5).astype(float) / 255
            L += ((r - T)[reg] ** 2).mean()
    return L
def dices(y, S, ph, make=plain):
    St = make(y); o = {}
    for q, sl in zip(ph, S):
        for f, (T, reg, m), row in zip(q.faces, q.T, sl):
            a = (q.render([move(g, s) for g, s in zip(St, row)], f) > 127) & reg; b = (m > .5) & reg
            o[q.name[:5] + f] = round(float(2 * (a & b).sum() / (a.sum() + b.sum())), 3)
    return o
