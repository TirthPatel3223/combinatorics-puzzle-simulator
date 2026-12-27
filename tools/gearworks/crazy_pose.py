"""Which rotation of the Gear Cube mechanism lies inside the Crazy Gear Cube: the Speed Gear Cube's mean face, thrown on a sphere and cut by a turned cube."""
import numpy as np, cv2, itertools
from faces import *
def mean(key, sym, ids=None):
    W = 0; M = 0
    for f in FACES[key]:
        if ids and f['id'] not in ids: continue
        c, m, s = load(f, sym)
        for o in SYM[sym]: M = M + o(m) * o(s); W = W + o(s)
    return M / (W + 1e-6), W
def rot(ax, deg):
    a = np.float64(ax) / np.linalg.norm(ax); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def sample(M, x, y):
    k = N / (2 * SPAN); return cv2.remap(M.astype(np.float32), ((x + SPAN) * k - .5).astype(np.float32), ((SPAN - y) * k - .5).astype(np.float32), cv2.INTER_LINEAR, borderValue=0)
def on_cube(M, d):
    a = np.sort(np.abs(d), -1); return sample(M, a[..., 0] / a[..., 2], a[..., 1] / a[..., 2])
X, Y = grid(); D = np.stack([X, Y, np.ones_like(X)], -1); IN = (abs(X) < .93) & (abs(Y) < .93)
if __name__ == '__main__':
    M, _ = mean('speed', 'D4')
    g = [load(f, '1', False)[1] for f in FACES['crazy']]
    out = []
    for ax in itertools.product((1,), (1, -1), (1, -1)):
        for deg in (60, -60):
            P = on_cube(M, D @ rot(ax, deg))      # rows: R^-1 d
            for k in range(4):
                Q = np.rot90(P, k); s = [float(2 * (Q * a)[IN].sum() / (Q + a)[IN].sum()) for a in g]
                out.append((s[0] + s[1] + s[2], ax, deg, k, [round(v, 3) for v in s], Q))
    out.sort(key=lambda t: -t[0])
    for o in out[:6]: print(o[1:5])
    b = lambda a: (np.clip(a, 0, 1) * 255).astype(np.uint8)
    cv2.imwrite('../../fit-out/gearworks/crazy.png', np.vstack([np.hstack([cv2.merge([b(out[i][5]), b(a), b(a)]) for a in g]) for i in (0, 2)]))
