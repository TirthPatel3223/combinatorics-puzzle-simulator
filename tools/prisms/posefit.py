"""Joint fit of a puzzle's dimensions and every photo's camera to hand-marked points.

A mark is a point where three surfaces meet (two faces and a cut, a face and two cuts ...), read off a photo.
`surfaces(params)` gives each named surface as ('p', n, d) for the plane n.x = d, ('b', c, r) for a ball,
or ('c', apex, axis, k) for a cone: axis.(x-apex) = k |x-apex|.
"""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as R

PP = 20  # weight that keeps the optical axis near the middle of the picture

def val(s, p):
    if s[0] == 'p': return s[1] @ p - s[2], s[1]
    if s[0] == 'b':
        v = p - s[1]; l = np.linalg.norm(v); return l - s[2], v / l
    if s[0] == 'q':  # n, d, u, 1/Ru, w, 1/Rw : a dome with its own curvature along u and w
        a, b = s[3] @ p, s[5] @ p; return s[1] @ p - s[2] + (a * a * s[4] + b * b * s[6]) / 2 + s[7] * (a * a + b * b) ** 2 / 4 + s[8] * a * a * b * b / 2, s[1] + (a * s[4] + s[7] * (a * a + b * b) * a + s[8] * a * b * b) * s[3] + (b * s[6] + s[7] * (a * a + b * b) * b + s[8] * a * a * b) * s[5]
    v = p - s[1]; l = np.linalg.norm(v); return s[2] @ v - s[3] * l, s[2] - s[3] * v / l

def flat(s):
    """A plane near the surface, for the first guess."""
    if s[0] in 'pq': return s[1], s[2]
    if s[0] == 'b':
        n = -s[1] / np.linalg.norm(s[1]); return n, n @ s[1] + s[2]
    return s[2], s[2] @ s[1]

def meet(S, names, guess=None):
    if guess is None:
        A = np.array([flat(S[n])[0] for n in names]); b = np.array([flat(S[n])[1] for n in names])
        guess = np.linalg.lstsq(A, b, rcond=None)[0]
    p = np.array(guess, float)
    for _ in range(30):
        g = [val(S[n], p) for n in names]
        d = np.linalg.solve(np.array([x[1] for x in g]), -np.array([x[0] for x in g]))
        l = np.linalg.norm(d); p = p + d * min(1, .5 / max(l, 1e-9))
        if l < 1e-10: break
    return p

def project(cam, P, size):
    """cam: rotation vector (3), x, y, log distance, log focal length in units of the photo's width."""
    Q = R.from_rotvec(cam[:3]).apply(P); z = np.exp(cam[5]) - Q[:, 2]; f = np.exp(cam[6]) * size[0]
    return np.c_[size[0] * (.5 + cam[7]) + f * (Q[:, 0] / z + cam[3]), size[1] * (.5 + cam[8]) - f * (Q[:, 1] / z + cam[4])]

def fit(surfaces, p0, photos, starts=40, prior=None, seed=0, verbose=True):
    """photos: {name: dict(size, marks=[((s1,s2,s3), x, y)])}. Returns params, cameras, rms per photo."""
    rng = np.random.default_rng(seed); p0 = np.array(p0, float); cams = {}
    pts = lambda p, ph: np.array([meet(S, m[0], m[3] if len(m) > 3 else None) for S in [surfaces(p)] for m in ph['marks']])
    for n, ph in photos.items():
        P = pts(p0, ph); T = np.array([m[1:3] for m in ph['marks']], float); w = ph['size'][0]; best = None
        c = T.mean(0); spread = np.linalg.norm(T - c, axis=1).mean() / np.linalg.norm(P - P.mean(0), axis=1).mean()
        for i in range(starts):
            q = np.r_[R.random(random_state=rng.integers(1 << 31)).as_rotvec(), 0, 0, np.log(9.), np.log(9 * spread / w), 0, 0]
            q[3:5] = [(c[0] - ph['size'][0] / 2) / (np.exp(q[6]) * w), -(c[1] - ph['size'][1] / 2) / (np.exp(q[6]) * w)]
            res = lambda c: np.r_[((project(c, P, ph['size']) - T)).ravel(), 5 * (c[5] - np.log(9.)), *(1000 * c[7:9])]
            r = least_squares(res, q, loss='soft_l1', f_scale=10, max_nfev=60)
            if best is None or r.cost < best.cost: best = r
        cams[n] = best.x
        if verbose: print(n, 'start rms', np.sqrt(np.mean((project(best.x, P, ph['size']) - T) ** 2) * 2).round(1))
    names = list(photos); k = len(p0)
    def res(v):
        out = []
        for i, n in enumerate(names):
            ph = photos[n]; c = v[k + 9 * i:k + 9 * i + 9]; T = np.array([m[1:3] for m in ph['marks']], float)
            out += [((project(c, pts(v[:k], ph), ph['size']) - T) / ph.get('noise', 1)).ravel(), [.5 * (c[5] - np.log(9.)), *(1000 * c[7:9])]]
        if prior is not None: out.append(prior(v[:k]))
        return np.concatenate(out)
    r = least_squares(res, np.r_[p0, *[cams[n] for n in names]], loss='soft_l1', f_scale=2, x_scale='jac', max_nfev=200)
    J = r.jac; 
    try: sd = np.sqrt(np.diag(np.linalg.pinv(J.T @ J)))[:k]
    except Exception: sd = np.zeros(k)
    p = r.x[:k]; out = {}
    for i, n in enumerate(names):
        ph = photos[n]; c = r.x[k + 9 * i:k + 9 * i + 9]; e = project(c, pts(p, ph), ph['size']) - np.array([m[1:3] for m in ph['marks']], float)
        out[n] = dict(cam=c.tolist(), rms=float(np.sqrt((e ** 2).sum(1).mean())))
        if verbose:
            print(n, 'rms', round(out[n]['rms'], 2), 'px; distance', np.exp(c[5]).round(1)); worst = np.argsort(-np.linalg.norm(e, axis=1))[:4]
            print('   worst', [(ph['marks'][j][0], np.round(e[j], 1).tolist()) for j in worst])
    if verbose: print('params', np.round(p, 4).tolist(), '+-', np.round(sd, 4).tolist())
    return p, out, sd
