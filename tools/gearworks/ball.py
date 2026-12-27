"""The Gear Ball: pose of the ball in each picture from its own symmetry, then the outlines of its gears on the sphere."""
import os, json, cv2, numpy as np
from scipy.optimize import minimize
from outlines import *
SRC = [('frames/s21.jpg', (0, 0, 520, 468), (316, 241, 183)), ('frames/s21.jpg', (644, 0, 1130, 468), (891, 218, 219)), ('frames/s21.jpg', (730, 476, 1287, 922), (978, 714, 184)), ('photos/qiyi-gear-ball-1.jpg', None, None)]
T = [g for g in GROUP if round(np.prod(g @ np.ones(3))) == 1 and np.allclose(sorted(map(tuple, (np.array([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)]) @ g.T).round().astype(int).tolist())), sorted([(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)]))]
MIR = [t @ s for t in T for s in (np.eye(3), np.eye(3)[[1, 0, 2]])]
def masks():
    out = []
    for f, box, c in SRC:
        im = cv2.imread(os.path.join(ROOT, 'dev-assets', 'gears9', f)); h, s, v = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))
        if c is None:
            H = im.shape[0]; w = im.shape[1]; g = cv2.imread(os.path.join(ROOT, 'dev-assets', 'gears9', f)); k = np.any(g < 235, 2); ys = np.where(k.any(1))[0]; xs = np.where(k.any(0))[0]; q = (xs[-1] - xs[0]) / 640
            c = (xs[0] + 1134 * q - 640 * q, ys[0] + 172 * q, 146 * q)
        m = ((s > 110) & (v > 110)).astype(np.float32); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3)))
        out.append([im, m, np.float64(c)])
    return out
def seen(p, D):
    """Picture coordinates of the directions D, and which of them show. p: rotation vector, centre, radius, distance in radii."""
    R = cv2.Rodrigues(np.float64(p[:3]))[0]; q = D @ R.T; d = p[6]; s = p[5] * np.sqrt(d * d - 1) / (d - q[:, 2]); return p[3] + s * q[:, 0], p[4] - s * q[:, 1], (q[:, 2] - 1 / d) > .12
def look(m, x, y): return cv2.remap(m, np.float32(x).reshape(-1, 200), np.float32(y).reshape(-1, 200), cv2.INTER_LINEAR).ravel()
i = np.arange(24000) + .5; z = 1 - 2 * i / 24000; a = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
def spread(p, m, D=D, ops=None):
    S = N0 = S2 = 0
    for g in ops or MIR:
        x, y, ok = seen(p, D @ g.T); v = look(m, x, y); S = S + v * ok; S2 = S2 + v * v * ok; N0 = N0 + ok
    use = N0 > 1; mean = S[use] / N0[use]; return float((S2[use] / N0[use] - mean ** 2).sum() / max((mean * (1 - mean) + .05).sum() * 0 + use.sum(), 1))
def fit(k):
    im, m, c = masks()[k]; b = cv2.GaussianBlur(m, (0, 0), c[2] / 40); D0 = D[::3]; best = []
    rng = np.random.default_rng(1)
    for _ in range(260):
        q = rng.normal(size=4); q /= np.linalg.norm(q); an = 2 * np.arccos(abs(q[0])); v = q[1:] * np.sign(q[0]); r = v / np.linalg.norm(v) * an
        p = np.r_[r, c, 6]; best.append((spread(p, b, D0[:4000 // 200 * 200], T[1:5] + T[:1]), p))
    best.sort(key=lambda t: t[0]); out = []
    for s, p in best[:7]:
        f = lambda q, mm=b, n=8000: spread(np.r_[q[:3], c + q[3:6] * 8, 6 + q[6]], mm, D[:: 24000 // n][:n]) + .002 * float((q[3:] ** 2).sum())
        r = minimize(f, np.r_[p[:3], 0, 0, 0, 0], method='Powell', options=dict(maxiter=3, xtol=.004, ftol=1e-3)); out.append((r.fun, r.x))
    out.sort(key=lambda t: t[0]); q = out[0][1]
    r = minimize(lambda q: f(q, cv2.GaussianBlur(m, (0, 0), c[2] / 120), 24000), q, method='Powell', options=dict(maxiter=4, xtol=.001, ftol=1e-4)); q = r.x
    return r.fun, np.r_[q[:3], c + q[3:6] * 8, 6 + q[6]], [round(o[0], 4) for o in out[:4]]
if __name__ == '__main__':
    import sys
    k = int(sys.argv[1]); s, p, o = fit(k); print(k, round(s, 4), np.round(p, 3).tolist(), o); json.dump(p.tolist(), open(os.path.join(OUT, f'ball{k}.json'), 'w'))
