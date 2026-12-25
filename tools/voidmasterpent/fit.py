"""
Fit a perspective camera and the cut depth c to one photo.
  python fit.py photo picks.json out.png [--fix c]
picks.json: {"face_vertices": [[x,y] x5 of one face, clockwise on screen], "dark": threshold or "blackhat"}
"""
import sys, json, numpy as np, cv2
from scipy.optimize import least_squares
sys.path.insert(0, __file__.rsplit('\\',1)[0].rsplit('/',1)[0])
from dodeca import *

def rodr(r): return cv2.Rodrigues(np.asarray(r, float))[0]

def project(p, X, size):
    rv, tv, f = p[:3], p[3:6], p[6]
    Y = X @ rodr(rv).T + tv
    stretch = p[7] if len(p) > 7 else 1.0
    return f*np.array([1.0, stretch])*Y[:, :2]/Y[:, 2:] + np.array(size)/2

def camera_centre(p): return -rodr(p[:3]).T @ p[3:6]

def visible_faces(p, min_cos=0.22):
    C = camera_centre(p)
    out = []
    for f in range(12):
        v = C - N[f]
        if v @ N[f] / np.linalg.norm(v) > min_cos: out.append(f)
    return out

def model_points(p, c, faces, per_unit=60, edges=True, trim=0.02):
    pts = []
    for f in faces:
        poly = face_polygon(f)
        segs = cut_segments(f, c)
        if edges: segs += [(poly[i], poly[(i+1)%5]) for i in range(5)]
        for a, b in segs:
            L = np.linalg.norm(b-a)
            if L < 1e-3: continue
            n = max(2, int(L*per_unit))
            for t in np.linspace(trim, 1-trim, n): pts.append(a+(b-a)*t)
    return np.array(pts)

def groove_map(img, mode):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    k = max(9, int(img.shape[1]/45) | 1)
    bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    if mode == 'blackhat':
        mask = (bh > 22).astype(np.uint8)
    else:
        mask = (img.max(axis=2) < float(mode)).astype(np.uint8)
    # centre lines of the dark gaps
    return thin(mask), mask

def thin(mask):
    """Zhang-Suen thinning (no scikit-image here)."""
    a = np.pad(mask.astype(np.uint8), 1)
    while True:
        changed = False
        for step in (0, 1):
            P = [np.roll(np.roll(a, dy, 0), dx, 1) for dy, dx in ((1,0),(1,-1),(0,-1),(-1,-1),(-1,0),(-1,1),(0,1),(1,1))]
            B = sum(P)
            A = sum(((P[i] == 0) & (P[(i+1) % 8] == 1)).astype(np.uint8) for i in range(8))
            N_, _, E_, _, S_, _, W_, _ = P
            c1 = (N_*E_*S_) == 0 if step == 0 else (N_*E_*W_) == 0
            c2 = (E_*S_*W_) == 0 if step == 0 else (N_*S_*W_) == 0
            kill = (a == 1) & (B >= 2) & (B <= 6) & (A == 1) & c1 & c2
            if kill.any():
                a[kill] = 0
                changed = True
        if not changed:
            return a[1:-1, 1:-1]

def fit(img, picks, fix=None, verbose=False):
    h, w = img.shape[:2]; size = (w, h)
    X = face_polygon(1)
    if 'central_vertices' in picks:
        # the central pentagon's vertices point at the face's edge midpoints
        mid = (X + np.roll(X, -1, axis=0))/2 - X.mean(0)
        d1 = 0.5 - 1.1180340*0.11
        X = X.mean(0) + mid/np.linalg.norm(mid, axis=1)[:, None]*d1/np.cos(np.pi/5)
        x = np.array(picks['central_vertices'], float)
    else:
        x = np.array(picks['face_vertices'], float)
    best = None
    K0 = lambda f: np.array([[f,0,w/2],[0,f,h/2],[0,0,1.]])
    for shift in range(5):
        for f in (w*1.0, w*1.5, w*2.5, w*4, w*7):
            ok, rv, tv = cv2.solvePnP(np.roll(X, shift, axis=0).astype(np.float64), x, K0(f), None, flags=cv2.SOLVEPNP_ITERATIVE)
            p = np.r_[rv.ravel(), tv.ravel(), f, 1.0]
            err = np.linalg.norm(project(p, np.roll(X, shift, axis=0), size)-x, axis=1).mean()
            if project(p, X, size) is not None and tv[2] > 0 and (best is None or err < best[0]):
                best = (err, p, shift)
    err, p, shift = best
    Xs = np.roll(X, shift, axis=0)
    skel, mask = groove_map(img, picks.get('dark', 'blackhat'))
    dist = cv2.distanceTransform(1-skel, cv2.DIST_L2, 5)
    def sample(q):
        return cv2.remap(dist, q[:,0].astype(np.float32).reshape(-1,1), q[:,1].astype(np.float32).reshape(-1,1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=50).ravel()
    faces = picks.get('faces') 
    def solve(p, c, clipd, free_c, weight=0.0):
        fs = faces or visible_faces(p)
        P = model_points(p, c, fs)
        def res(v):
            cc = v[8] if free_c else c
            Q = model_points(p, cc, fs)
            if len(Q) != len(P):  # keep the residual count fixed
                Q = Q[np.linspace(0, len(Q)-1, len(P)).astype(int)]
            d = np.minimum(sample(project(v[:8], Q, size)), clipd)
            anchor = (project(v[:8], Xs, size)-x).ravel()*weight
            anchor = np.r_[anchor, (v[7]-1)*picks.get('stretch_prior', 300.0)]
            return np.r_[d, anchor]
        v0 = np.r_[p, c] if free_c else p
        r = least_squares(res, v0, loss='soft_l1', f_scale=2.0, x_scale=np.r_[[0.02]*3, [0.05]*2, 0.3, w*0.1, 0.03, [0.01]*free_c], diff_step=1e-6)
        return r.x[:8], (r.x[8] if free_c else c), fs
    def score(p, c, fs):
        d = sample(project(p, model_points(p, c, fs), size))
        return float(np.minimum(d, w/80).mean()), float((d < w/250+1).mean())
    results = []
    starts = [fix] if fix is not None else [0.08, 0.12, 0.16, 0.2]
    for c0 in starts:
        q, c = p.copy(), c0
        for clipd, weight in ((w/35, 0.6), (w/60, 0.15), (w/110, 0.0), (w/150, 0.0)):
            q, c, fs = solve(q, c, clipd, False, weight)
            if fix is None: q, c, fs = solve(q, c, clipd, True, weight)
        results.append((score(q, c, fs)[0], c, q, fs))
        if verbose: print(' start', c0, '-> c', round(float(c),4), 'score', score(q,c,fs))
    s, c, q, fs = min(results, key=lambda t: t[0])
    return dict(c=float(c), pose=q, faces=fs, score=score(q, c, fs), pick_error=float(err), skel=skel, mask=mask, sample=sample, size=size)

def overlay(img, p, c, faces):
    out = img.copy()
    size = (img.shape[1], img.shape[0])
    for f in faces:
        poly = face_polygon(f)
        for a, b in cut_segments(f, c) + [(poly[i], poly[(i+1)%5]) for i in range(5)]:
            q = project(p, np.array([a, b]), size)
            cv2.line(out, tuple(np.round(q[0]*4).astype(int)), tuple(np.round(q[1]*4).astype(int)), (0,255,255), 1, cv2.LINE_AA, 2)
    return out

if __name__ == '__main__':
    img = cv2.imread(sys.argv[1]); picks = json.load(open(sys.argv[2]))
    fix = float(sys.argv[sys.argv.index('--fix')+1]) if '--fix' in sys.argv else None
    r = fit(img, picks, fix, verbose=True)
    print('c', r['c'], 'score', r['score'], 'pick err', r['pick_error'], 'faces', r['faces'], 'f/w', r['pose'][6]/r['size'][0], 'stretch', r['pose'][7])
    o = overlay(img, r['pose'], r['c'], r['faces'])
    sk = cv2.cvtColor(r['skel']*255, cv2.COLOR_GRAY2BGR)
    cv2.imwrite(sys.argv[3], np.hstack([o, overlay(sk, r['pose'], r['c'], r['faces'])]))
    json.dump(dict(c=r['c'], pose=list(map(float, r['pose'])), faces=r['faces'], score=r['score']), open(sys.argv[3].replace('.png', '.json'), 'w'))
