"""Do the traced pieces run into each other? Every piece is a cone from the centre, so it is enough to look at directions.

python motion.py puzzle ...   overlap (in thousandths of the sphere) of every kind of pair through a turn, and where on each piece.
"""
import sys, json, os, cv2, numpy as np
from outlines import OUT, unit, frame, GROUP
from crazy_pose import rot
RES = 700
def raster(points, r=2.2, res=RES):
    """Signed distance to the outline in the plane of the axis: positive inside."""
    m = np.zeros((res, res), np.uint8); p = np.float64(points); q = np.stack([(p[:, 0] + r) / (2 * r) * res - .5, (r - p[:, 1]) / (2 * r) * res - .5], 1)
    cv2.fillPoly(m, [np.int32(np.round(q * 16))], 1, shift=4)
    return (cv2.distanceTransform(m, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)) * 2 * r / res
class Kind:
    def __init__(s, name, points, axis, x, r=1.6): s.name, s.F, s.r, s.d = name, frame(axis, x), r, raster(points, r)
    def at(s, D, M):
        """Depth inside the piece of the directions D when it is turned by M; negative outside."""
        q = D @ (M @ s.F); z = q[:, 2]; ok = z > .2; out = np.full(len(D), -1.)
        x, y = q[ok, 0] / z[ok], q[ok, 1] / z[ok]; res = len(s.d)
        i, j = np.rint((s.r - y) / (2 * s.r) * res - .5), np.rint((x + s.r) / (2 * s.r) * res - .5); on = (i >= 0) & (j >= 0) & (i < res) & (j < res)
        v = np.full(len(x), -1.); v[on] = s.d[i[on].astype(int), j[on].astype(int)]; out[ok] = v
        return out
def copies(axis):
    seen = {}
    for g in GROUP: seen.setdefault(tuple(np.round(g @ np.float64(axis)).astype(int)), g)
    return seen
def sphere(n=160000):
    i = np.arange(n) + .5; z = 1 - 2 * i / n; a = np.pi * (1 + 5 ** .5) * i; r = np.sqrt(1 - z * z); return np.stack([r * np.cos(a), r * np.sin(a), z], 1)
def load(key):
    P = json.load(open(os.path.join(OUT, key + '.json')))['pieces']
    return {k: Kind(k, v['points'], v['axis'], v['x']) for k, v in P.items()}
def gear_cube(kinds, t, spin=300, face=(1, 0, 0)):
    """Bodies (kind, name, rotation) t of the way through a half turn of the right face, clockwise."""
    n = np.float64(face); out = []
    for k in kinds.values():
        ax = dict(corner=(1, 1, 1), edge=(0, 1, 1), centre=(0, 0, 1)).get(k.name)
        if ax is None: continue
        for pos, g in copies(ax).items():
            lay = int(np.sign(np.dot(pos, n))); a = {1: -180 * t, 0: -90 * t, -1: 0}[lay]; M = rot(n, a) @ g
            if k.name == 'edge' and lay == 0: M = rot(n, a) @ rot(pos, spin * t) @ g
            out.append((k, pos, M, lay))
    return out
def timur(kinds, t, dir=1, off=0):
    """A third of a turn of the corner UFR; `off` teeth on all corner gears."""
    v = np.float64((1, 1, 1)); out = []
    for k in kinds.values():
        if k.name in ('corner', 'edge'):
            for pos, g in copies(dict(corner=(1, 1, 1), edge=(0, 1, 1))[k.name]).items():
                p = np.float64(pos); on = np.dot(p, v) > (2.5 if k.name == 'corner' else 1.5); o = rot(p, 40 * off) if k.name == 'corner' else np.eye(3)
                c = rot(v, -120 * t * dir) if on else np.eye(3)
                s = rot(p, (-280 if k.name == 'corner' else 315) * t * dir) if on else np.eye(3)
                out.append((k, pos, c @ s @ o @ g, on))
        elif k.name in ('trapezoid', 'kite', 'triangle'):
            for i, g in enumerate(GROUP):
                a = g @ np.float64((0, 0, 1)); q = g @ (np.float64((1, 1, 1)) if k.name != 'triangle' else np.float64((0, 1, 1)))
                on = np.dot(q, v) > (2.5 if k.name != 'triangle' else 1.5); out.append((k, tuple(q) + tuple(a), (rot(v, -120 * t * dir) if on else np.eye(3)) @ g, on))
    return out
def shift(kinds, t, off=0):
    out = []
    for k in kinds.values():
        for pos, g in copies(dict(large=(1, 1, 1), small=(-1, 1, 1))[k.name]).items():
            pr = np.prod(pos)
            if (k.name == 'large') != (pr > 0): continue
            out.append((k, pos, rot(pos, 40 * t if k.name == 'large' else -60 * t) @ g, 0))
    return out
MOVE = dict(speed=gear_cube, extreme=gear_cube, crazy=lambda k, t: gear_cube(k, t, 240), timur=timur, twocube=shift, ball=shift)
def report(key, steps=13, play=.0, D=None):
    K = load(key); D = sphere() if D is None else D; tot = {}
    for t in np.linspace(0, 1, steps):
        B = MOVE[key](K, t); V = np.stack([k.at(D, M) for k, _, M, _ in B]) - play; o = np.argsort(-V, 0)[:2]; v2 = np.take_along_axis(V, o, 0)
        hit = v2[1] > 0
        for a, b, d in zip(o[0][hit], o[1][hit], v2[1][hit]):
            n = tuple(sorted((B[a][0].name + '*' * int(B[a][3] == 1), B[b][0].name + '*' * int(B[b][3] == 1)))); e = tot.setdefault(n, {}).setdefault(round(float(t), 2), [0, 0]); e[0] += 1; e[1] = max(e[1], d)
    print('==', key)
    for n, e in sorted(tot.items()): print(n, ' '.join(f'{t}:{c * 1000 / len(D):.2f}/{d:.3f}' for t, (c, d) in e.items()))
if __name__ == '__main__':
    for k in sys.argv[1:]: report(k)
