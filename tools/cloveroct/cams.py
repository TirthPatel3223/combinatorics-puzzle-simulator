"""Cameras of the solved photos, from the six octahedron vertices (pixel picks), and rectified faces.

Model units: vertices at (+-1,0,0) etc. Picks are named by model vertex; every photo gets its own labelling.
"""
import cv2, numpy as np
from scipy.optimize import least_squares
P = 'dev-assets/cloveroct/photos/'
V = {'+x': (1,0,0), '-x': (-1,0,0), '+y': (0,1,0), '-y': (0,-1,0), '+z': (0,0,1), '-z': (0,0,-1)}
# A front face is always (+x,+y,+z), counter-clockwise from outside.
PICKS = {
    'zii_02': {'+x': (418,716), '+y': (708,245), '+z': (133,233), '-x': (418,34)},
    'zii_01': {'+x': (290,383), '+y': (650,812), '+z': (797,226), '-x': None, '-y': (252,108), '-z': (95,672)},
    'zii_03': {'+x': (421,304), '+y': (125,655), '+z': (720,688), '-y': (747,97), '-z': (163,68)},
    'zii_05': {'+x': (255,635), '+y': (633,380), '+z': (262,228), '-x': (397,36), '-y': (28,274)},
}
# Not used for the constants: another shop's photo, and one with discs turned.
HOLD = {
    'cub_black': {'+x': (633,237), '+y': (533,447), '+z': (805,470), '-y': (843,205), '-z': (578,195)},
    'zii_11': {'+y': (130,663), '+z': (740,683), '-y': (765,82), '-z': (163,68)},
}
HOLD_FACES = {'cub_black': [(1,1,1), (1,-1,1)], 'zii_11': [(1,1,1), (1,1,-1), (1,-1,1), (1,-1,-1)]}
TURNED_SEEN = {'zii_11': {(1,1,1):'green',(1,1,-1):'silver',(1,-1,1):'yellow',(1,-1,-1):'purple'}}
def pose(p):
    return p[:3], p[3:6], p[6]
def project(p, X):
    rv, t, f = pose(p)
    R, _ = cv2.Rodrigues(np.asarray(rv, float).reshape(3, 1))
    q = X @ R.T + t
    return np.stack([f*q[:, 0]/q[:, 2] + p[7], f*q[:, 1]/q[:, 2] + p[8]], 1)
def fit(name, verbose=True):
    im = cv2.imread(P + name + '.jpg'); h, w = im.shape[:2]
    pk = {k: v for k, v in PICKS[name].items() if v}
    X = np.array([V[k] for k in pk], float); U = np.array(list(pk.values()), float)
    best = None
    rng = np.random.default_rng(0)
    for i in range(60):
        p0 = np.r_[rng.normal(size=3)*1.8, 0, 0, 8, 2500, w/2, h/2]
        def res(q):
            p = np.r_[q, w/2, h/2]
            r = (project(p, X) - U).ravel()
            return np.r_[r, .002*(q[6]-2500)/50]
        s = least_squares(res, p0[:7], x_scale=[1,1,1,1,1,4,1000], max_nfev=300)
        if s.x[5] > 0 and (best is None or s.cost < best.cost): best = s
    p = np.r_[best.x, w/2, h/2]
    if verbose: print(name, 'rms', np.sqrt(np.mean((project(p, X)-U)**2)).round(2), 'dist', p[5].round(2), 'f', p[6].round(0))
    return p, im
def handed_ok(p):  # front face must face the camera
    R, _ = cv2.Rodrigues(p[:3].reshape(3,1)); return R
N = 900
def face_grid(s, n=N):
    """3D points of face with sign triple s on an n x n square; +x vertex at the bottom, equilateral."""
    s = np.array(s, float); a, b, c = np.diag(s)
    # screen: apex a at the bottom, b right, c left when s has positive product
    if np.prod(s) < 0: b, c = c, b
    side = n*0.94; H = side*np.sqrt(3)/2; x0 = n/2; yb = n/2 + H*.5
    A = np.array([x0, yb]); B = np.array([x0+side/2, yb-H]); C = np.array([x0-side/2, yb-H])
    yy, xx = np.mgrid[0:n, 0:n]
    M = np.array([[A[0], B[0], C[0]], [A[1], B[1], C[1]], [1, 1, 1]])
    lam = np.linalg.inv(M) @ np.stack([xx.ravel(), yy.ravel(), np.ones(n*n)])
    return lam.T @ np.stack([a, b, c]), lam.min(0).reshape(n, n)
def rectify(p, im, s, n=N):
    X, lam = face_grid(s, n); q = project(p, X).reshape(n, n, 2).astype(np.float32)
    out = cv2.remap(im, q[..., 0], q[..., 1], cv2.INTER_CUBIC, borderValue=(255,255,255)); return out, lam
if __name__ == '__main__':
    tiles = []
    for name in PICKS:
        p, im = fit(name)
        o, _ = rectify(p, im, (1,1,1)); tiles.append(o)
    cv2.imwrite('fit-out/cloveroct/rect.png', np.vstack([np.hstack(tiles[:2]), np.hstack(tiles[2:])]))

def load_cam(name): return np.load(f'fit-out/cloveroct/cam_{name}.npy')
