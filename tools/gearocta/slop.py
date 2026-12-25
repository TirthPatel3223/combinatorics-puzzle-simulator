"""Second pass of the shape fit. The real gears sit up to a degree or two off (play in the mechanism), so every
sticker of every photographed face gets its own small shift in the face plane; the outline constants are then fitted to
all of them at once. Reads joint.json, writes shape2.json."""
import json, numpy as np, cv2
from scipy.optimize import minimize
from shapely.affinity import translate, rotate
from pose import OUT
import shape
from joint import Photo, FIT, unpack
J = json.load(open(f'{OUT}/joint.json')); x = np.array(J['x'])
# only the clearest faces
USE = {'GearOctahedronPhoto': ['xyz', 'xzY'], 'jaap': ['zYx', 'xYZ'], 'jr272': ['xyz'], 'jr320': ['xyz']}
ph = [Photo(n, f, J['poses'][n]['p'], J['poses'][n]['c']) for n, f in USE.items()]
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
def total(y, S):
    try: St = shape.stickers(unpack(y))
    except Exception: return 9
    L = 0
    for q, sl in zip(ph, S):
        for f, (T, reg, m), row in zip(q.faces, q.T, sl):
            r = cv2.GaussianBlur(q.render([move(g, s) for g, s in zip(St, row)], f), (0, 0), 1.5).astype(float) / 255
            L += ((r - T)[reg] ** 2).mean()
    return L
def dices(y, S):
    St = shape.stickers(unpack(y)); o = {}
    for q, sl in zip(ph, S):
        for f, (T, reg, m), row in zip(q.faces, q.T, sl):
            a = (q.render([move(g, s) for g, s in zip(St, row)], f) > 127) & reg; b = (m > .5) & reg
            o[q.name[:5] + f] = round(float(2 * (a & b).sum() / (a.sum() + b.sum())), 3)
    return o
for it in range(3):
    for q in ph: q.fitpose(shape.stickers(unpack(x)), (3, 1.2) if it == 0 else (1.2,)); q.targets()
    S = [slips(q, shape.stickers(unpack(x))) for q in ph]
    r = minimize(total, x, args=(S,), method='Nelder-Mead', options=dict(maxfev=260, initial_simplex=np.vstack([x] + [x * (1 + .04 * (np.arange(12) == j)) for j in range(12)]))); x = r.x
    print(it, round(r.fun, 4), np.round(x, 4).tolist(), dices(x, S), flush=True)
    json.dump(dict(x=list(x), poses={q.name: dict(p=list(q.p), c=list(q.c)) for q in ph}), open(f'{OUT}/shape2.json', 'w'))
print('mean slip px', [np.round(np.abs(np.array(s)).mean((0, 1)), 1).tolist() for s in S])
