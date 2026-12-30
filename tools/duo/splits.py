"""python tools/duo/splits.py PUZZLE: which way every cell of the 3x3x3 is split in two, and how deep, measured on the photos.
For a cell and an axis: how much darker (more plastic) the photo is on the line where the split would come out than beside it."""
from fit import *
# nice numbers for the fitted frames: axes 1, 2 (main), 3 as rows, resting angles of the lower and upper layer
r = math.sqrt(.5)
SNAP = {'axis2': ([[1,-2,2],[2,2,1],[-2,1,2]], (0, 0)), 'slice': ([[.5,r,.5],[r,0,-r],[-.5,r,-.5]], (0, 0)), 'trapezoid': ([[-.5,r,.5],[r,0,r],[.5,r,-.5]], (45, 45))}
def snap(k):
    if k not in SNAP: return np.load(f'{OUT}/fit_{k}.npy')
    A = np.array(SNAP[k][0], float); A /= np.linalg.norm(A, axis=1, keepdims=True)
    if np.linalg.det(A) < 0: A[2] *= -1
    return np.r_[Rn.from_matrix(A.T).as_rotvec(), 0, 0, 0, 1 / 3, np.radians(SNAP[k][1])]
def local(x, P, N):
    """Coordinates and normals in the frame of the layer a point is in."""
    R = Rn.from_rotvec(x[:3]).as_matrix(); q = (P - x[3:6]) @ R; n = N @ R; c = x[6]; a = np.where(q[:, 1] > c, x[8], np.where(q[:, 1] < -c, x[7], 0)); cs, sn = np.cos(a), np.sin(a)
    f = lambda v: np.stack([cs * v[:, 0] - sn * v[:, 2] * -1, v[:, 1], cs * v[:, 2] - sn * v[:, 0]], 1); return f(q), f(n)
def cellof(q, c): return (q > c).astype(int) - (q < -c)
def evidence(S, x, d):
    q, n = local(x, S.P, S.N); cell = cellof(q, x[6]); inv = 1 / np.sqrt(np.maximum(1 - n ** 2, 1e-2)); g = dist(x, S.P, S.N); rim = np.sort(abs(S.P), 1)[:, 1]; ok = (g > .055) & (rim < .95); out = {}
    for c in np.ndindex(3, 3, 3):
        c = np.array(c) - 1; m = ok & (cell == c).all(1)
        for k in range(3):
            if not c[k]: continue
            e = (q[:, k] * c[k] - d) * inv[:, k]; on, off = m & (abs(e) < .02), m & (abs(e) > .07) & (abs(e) < .13)
            if on.sum() > 25 and off.sum() > 25: out[tuple(c.tolist()), k] = (S.V[on].mean() - S.V[off].mean(), int(on.sum()))
    return out
if __name__ == '__main__':
    k = sys.argv[1]; S = Sides(k, 240); x = np.load(f'{OUT}/fit_{k}.npy') if 'fit' in sys.argv else snap(k); print(k, 'loss', round(loss(thin(Sides(k, 90), 2500), x), 4), 'cut', x[6].round(4))
    best = max((np.sort([max((v[0] for (c, a), v in ev.items() if c == cc), default=0) for cc in {c for c, _ in ev}])[-12:].mean(), d) for d in np.arange(.56, .78, .01) for ev in [evidence(S, x, d)]); d = best[1]; print('split depth', round(d, 3)); ev = evidence(S, x, d)
    for c in sorted({c for c, _ in ev}, key=lambda c: (-sum(map(abs, c)), c)): print(['centre', 'edge  ', 'corner'][sum(map(abs, c)) - 1], c, '  '.join(f'axis{a} {ev[c, a][0]:+.2f} ({ev[c, a][1]})' for a in range(3) if (c, a) in ev))
