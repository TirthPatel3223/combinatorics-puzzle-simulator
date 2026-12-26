"""Joint fit of a cut profile and the cameras on stickerless cubes: helpers, and `python fitseam.py axis` for the Axis Time Wheel."""
import json, sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from scipy.optimize import least_squares, minimize
from scipy.spatial.transform import Rotation as Rot
from pose import load, project
from lay import grooves, look, B
G = np.linspace(-.985, .985, 150)
def crossings(f, inside=lambda P: np.ones(len(P), bool)):
    """Zero lines of a function on the six faces of the cube, as points with normals."""
    out, nor = [], []
    for ax in range(3):
        for sg in (1, -1):
            a, b = [i for i in range(3) if i != ax]; P = np.zeros((150, 150, 3)); P[..., ax] = sg; P[..., a], P[..., b] = np.meshgrid(G, G, indexing='ij'); v = f(P.reshape(-1, 3)).reshape(150, 150)
            for d in (0, 1):
                v0, v1 = (v[:-1], v[1:]) if d == 0 else (v[:, :-1], v[:, 1:]); p0, p1 = (P[:-1], P[1:]) if d == 0 else (P[:, :-1], P[:, 1:]); k = v0 * v1 < 0; t = (v0[k] / (v0[k] - v1[k]))[:, None]; q = p0[k] + t * (p1[k] - p0[k]); q = q[inside(q)]; out.append(q); n = np.zeros((len(q), 3)); n[:, ax] = sg; nor.append(n)
    return np.concatenate(out), np.concatenate(nor)
def bowl(n, r1, h1, r2, h2):
    c = (r2 * r2 + h2 * h2 - r1 * r1 - h1 * h1) / (2 * (h2 - h1)); R = np.hypot(r1, h1 - c); return lambda P: np.linalg.norm(P - n * c, axis=1) - R
def axis_seams(p):
    h1, h2, w = p; M = Rot.from_rotvec(np.radians(60) * np.ones(3) / 3 ** .5).as_matrix(); S, X = [], []
    for k in range(3):
        for sg in (1, -1):
            n = M[:, k] * sg; f = bowl(n, 1, h1, 1.5, h2); g = lambda P: np.linalg.norm(P - (P @ n)[:, None] * n, axis=1) - w
            for a in (crossings(f), crossings(g, lambda P: f(P) > 0)): S.append(a[0]); X.append(a[1])
    return np.concatenate(S), np.concatenate(X)
class Photo:
    def __init__(s, arg, cam):
        f, _, fl = arg.partition('!'); f, _, b = f.partition('@'); s.im = load(B + f, [float(x) for x in b.split(',')] if b else None); s.h, s.w = s.im.shape[:2]; u = max(s.h, s.w) / 100; H = grooves(s.im, s.w); s.L = [np.clip(b / np.percentile(b, 97), 0, 1).astype(np.float32) for b in (cv2.GaussianBlur(H, (0, 0), q * u) for q in (1.2, .5))]; s.cam = np.array(cam)
    def fit(s, S, X, n=12):
        def vis(c): r = Rot.from_rotvec(c[:3]); q = r.apply(S); m = r.apply(X); e = np.array([0, 0, np.exp(c[5])]); return ((e - q) * m).sum(1) > .2 * np.linalg.norm(e - q, axis=1)
        for L in s.L:
            A = S[vis(s.cam)]; A = A[::max(1, len(A) // 1500)]; c0 = s.cam.copy(); s.cam = least_squares(lambda c: np.r_[1 - look(L, project(c, A, s.w, s.h))[:, 0], 5 * (c[5] - c0[5])], c0, max_nfev=n, diff_step=2e-4, x_scale=[.02, .02, .02, .01, .01, .3, .3]).x
        A = S[vis(s.cam)]; return 1 - look(s.L[1], project(s.cam, A, s.w, s.h)).mean()
if __name__ == '__main__':
    cams = json.load(open('fit-out/moyu-axis-time-wheel/cameras.json')); ph = [Photo(a, c) for a, c in cams.items()]
    def cost(p):
        S, X = axis_seams(p); return np.mean([q.fit(S, X, 6) for q in ph])
    p = np.array([.205, .065, .48]); print(cost(p), [q.cam[5:] for q in ph])
    r = minimize(cost, p, method='Nelder-Mead', options=dict(initial_simplex=[p, p + [-.03, 0, 0], p + [0, .025, 0], p + [0, 0, -.03]], maxfev=60, xatol=1e-3, fatol=1e-4)); print(r.x.round(4), r.fun)
