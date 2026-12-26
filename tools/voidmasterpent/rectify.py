"""
Fit a homography (photo of one face -> the face's own plane) and c to that face alone, then save the face
rectified with the model's lines over it.  python rectify.py photo face.json out.png [--fix c]
face.json: the "central_vertices" or "face_vertices" picks (see fit.py) and "dark".
"""
import sys, json, numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, __file__.rsplit('\\',1)[0].rsplit('/',1)[0])
from fit import groove_map

R = 0.7639320
V = np.array([[R*np.sin(2*np.pi*k/5), R*np.cos(2*np.pi*k/5)] for k in range(5)])  # vertex up, y up

def lines2d(c):
    a = c*1.1180340
    out = []
    mids = [(V[i]+V[(i+1)%5])/2 for i in range(5)]
    for i in range(5):
        u = mids[i]/np.linalg.norm(mids[i]); t = np.array([u[1], -u[0]])
        for d in (-0.5+a, -0.5-a):
            p = u*d
            lo, hi = -2.0, 2.0
            for m in mids:
                n = m/np.linalg.norm(m); h = np.linalg.norm(m)
                s0, ds = n@p - h, n@t
                if abs(ds) < 1e-12: continue
                if ds > 0: hi = min(hi, -s0/ds)
                else: lo = max(lo, -s0/ds)
            out.append((p+t*lo, p+t*hi))
    return out

def samples(c, n=80):
    segs = lines2d(c) + [(V[i], V[(i+1)%5]) for i in range(5)]
    return np.array([a+(b-a)*t for a, b in segs for t in np.linspace(0.01, 0.99, n)])

def apply(h, P):
    H = np.r_[h, 1].reshape(3, 3)
    q = P @ H[:, :2].T + H[:, 2]
    return q[:, :2]/q[:, 2:]

def numjac(f, v, step=0.003):
    cols = []
    for i in range(len(v)):
        e = np.zeros(len(v)); e[i] = step
        cols.append((f(v+e)-f(v-e))/(2*step))
    return np.array(cols).T

def fit_face(img, picks, fix=None, verbose=True):
    skel, mask = groove_map(img, picks['dark'])
    dist = cv2.distanceTransform(1-skel, cv2.DIST_L2, 5)
    def sample(q):
        m = np.float32(q).reshape(-1, 1, 2)
        return cv2.remap(dist, m[:, :, 0], m[:, :, 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=50).ravel()
    if 'central_vertices' in picks:
        mid = (V + np.roll(V, -1, axis=0))/2
        # picks are clockwise from the top of the photo's central pentagon (vertex down on the model face)
        d1 = 0.5-1.1180340*0.11
        X = mid/np.linalg.norm(mid, axis=1)[:, None]*d1/np.cos(np.pi/5)
        x = np.float64(picks['central_vertices'])
    else:
        X, x = V, np.float64(picks['face_vertices'])
    best = None
    for shift in range(5):
        H, _ = cv2.findHomography(np.roll(X, shift, 0), x)
        h0 = (H/H[2, 2]).ravel()[:8]
        # keep the face the right way up: its top vertex above its centre
        top = apply(h0, V[:1])[0][1] < apply(h0, np.zeros((1, 2)))[0][1]
        err = np.linalg.norm(apply(h0, np.roll(X, shift, 0))-x, axis=1).mean()
        score = err + (0 if top else 1e3)
        if best is None or score < best[0]: best = (score, h0, shift)
    _, h0, shift = best
    Xs = np.roll(X, shift, 0)
    w = img.shape[1]
    H0 = np.r_[h0, 1].reshape(3, 3)
    def compose(d):
        # a small correction in the face's own plane, so every parameter has the same scale
        H = H0 @ (np.eye(3) + np.r_[d, 0].reshape(3, 3))
        return (H/H[2, 2]).ravel()[:8]
    results = []
    for c0 in ([fix] if fix is not None else [0.09, 0.12, 0.16]):
        d8, c = np.zeros(8), c0
        for clipd, weight in ((w/80, 0.3), (w/120, 0.05), (w/170, 0.0), (w/250, 0.0)):
            def res(v):
                hh = compose(v[:8]); cc = v[8] if fix is None else c0
                r = np.minimum(sample(apply(hh, samples(cc))), clipd)
                return np.r_[r, (apply(hh, Xs)-x).ravel()*weight]
            v0 = np.r_[d8, c] if fix is None else d8
            r = least_squares(res, v0, loss='soft_l1', f_scale=1.5, x_scale=0.01, jac=lambda v: numjac(res, v))
            d8, c = r.x[:8], (r.x[8] if fix is None else c0)
        h = compose(d8)
        dd = sample(apply(h, samples(c)))
        results.append((float(np.minimum(dd, w/80).mean()), c, h))
        if verbose: print(' start', c0, '-> c', round(float(c), 4), 'mean distance', round(results[-1][0], 2), 'within', round(float((dd < w/300+1).mean()), 3))
    s, c, h = min(results, key=lambda t: t[0])
    return h, float(c), s, skel

def rectified(img, h, size=600):
    """The face rectified: model unit square [-0.82, 0.82] to size pixels, y up."""
    k = size/1.64
    A = np.array([[1/k, 0, -0.82], [0, -1/k, 0.82], [0, 0, 1.0]])  # pixel -> model
    H = np.r_[h, 1].reshape(3, 3) @ A
    return cv2.warpPerspective(img, H, (size, size), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderValue=(255, 255, 255))

if __name__ == '__main__':
    img = cv2.imread(sys.argv[1]); picks = json.load(open(sys.argv[2]))
    fix = float(sys.argv[sys.argv.index('--fix')+1]) if '--fix' in sys.argv else None
    h, c, s, skel = fit_face(img, picks, fix)
    print('c', c, 'mean distance', s)
    r = rectified(img, h)
    o = r.copy(); k = 600/1.64
    P = lambda p: tuple(np.round([(p[0]+0.82)*k, (0.82-p[1])*k]).astype(int))
    for a, b in lines2d(c) + [(V[i], V[(i+1)%5]) for i in range(5)]:
        cv2.line(o, P(a), P(b), (0, 255, 255), 1, cv2.LINE_AA)
    cv2.imwrite(sys.argv[3], np.hstack([r, o]))
    json.dump(dict(c=c, h=list(map(float, h)), score=s), open(sys.argv[3].replace('.png', '.json'), 'w'))
